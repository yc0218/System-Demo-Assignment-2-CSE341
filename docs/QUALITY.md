# Quality attributes: design, code and evidence

Each section follows Table 7.1 of Assignment 1: scenario, design decision, where it is in the code, and what we measured. The measurements come from `e2e/quality.spec.ts` and `server-api/src/api.test.ts`, run on 26 December 2026 in Chrome 159 on a two-core Linux machine. Raw results are in `docs/evidence/`.

## 1. Usability and accessibility

**Scenario.** A child with low reading ability logs in and starts an activity without adult help, using touch only.

**Design.** The sensory profile is applied in one place. A plug-in returns a description of its exercise and the engine draws it, so every activity gets the same target size, contrast, motion, volume and speech.

**Code.** `core/engine/ExerciseCanvas.tsx`, `modules/auth-sensory/`, `shared-ui/styles/tokens.css`.

**Evidence** (`usability.json`, `lighthouse.json`)

| Check | Target | Result |
|---|---|---|
| Smallest button on 16 child screens | 64 px | 72 px |
| WCAG 2.2 A and AA problems found by axe on 20 screens | 0 | 0 |
| Lighthouse accessibility score, login screen | none set | 100 |
| Animations running with "less movement" on | 0 | 0 |

Automatic checks find only some accessibility problems. We have not tested with children or teachers at PPDK.

## 2. Modularity and extensibility

**Scenario.** A developer adds an exercise without editing any existing file.

**Design.** Microkernel. The registry finds every folder in `activity-plugins/` when the app is built, checks it against `IActivityPlugin`, and refuses one that breaks the contract without affecting the others.

**Code.** `shared-contracts/IActivityPlugin.ts`, `core/plugin-registry/`, `tests/architecture.test.ts`.

**Evidence** (`extensibility.txt`)

| Check | Target | Result |
|---|---|---|
| Existing source files changed to add "What do I need?" | 0 | 0 |
| Existing tests that still pass | all | all 60 |
| Files outside a plug-in folder that name a plug-in | 0 | 0 |

## 3. Fault tolerance and offline use

**Scenario.** The Wi-Fi drops in the middle of a session. The app keeps working and no finished activity is lost.

**Design.** Store and forward. A result is written to IndexedDB before anything is sent. Each has a UUID made on the tablet, and the server inserts with `ON CONFLICT DO NOTHING`, so sending twice is harmless. Retries wait 2, 4, 8 seconds and so on, up to one minute.

**Code.** `modules/offline-sync/`, `services/TelemetrySyncService.ts`.

**Evidence** (`fault-tolerance-offline.json`, `fault-tolerance-lost-reply.json`)

| Check | Target | Result |
|---|---|---|
| Activities finished offline, with a page reload in the middle | 4 kept | 4 kept |
| Results lost after reconnecting | 0 | 0 |
| Duplicates after reconnecting | 0 | 0 |
| Time to empty the queue after reconnecting | none set | 0.11 s |
| Rows stored when the server's reply is lost and the batch is sent twice | 1 | 1 |

## 4. Performance

**Scenario.** Picture and sound feedback appear within 100 ms of a touch.

**Design.** Marking and rewards run on the tablet. Sounds are decoded before they are needed. The save starts after the feedback and is never waited for.

**Code.** `core/engine/LearningActivityEngine.ts` (`respond`), `core/engine/feedbackTimer.ts`, `shared-ui/audio.ts`.

**Evidence** (`performance-cpu-1x.json`, `performance-cpu-4x.json`), 105 answers in each run

| Touch to | Processor | Median | 95th percentile | Slowest | Under 100 ms |
|---|---|---|---|---|---|
| Picture | normal | 31 ms | 32 ms | 34 ms | 105 of 105 |
| Picture | slowed 4 times | 34 ms | 42 ms | 54 ms | 105 of 105 |
| Sound | normal | 26 ms | 27 ms | 29 ms | 105 of 105 |
| Sound | slowed 4 times | 30 ms | 35 ms | 44 ms | 105 of 105 |

The clock starts at the browser's touch event and stops after the next painted frame. For sound it stops when playback starts, plus the delay the browser reports. The delay of a real touchscreen or a Bluetooth speaker is not included. The slowed processor stands in for a cheap tablet. Shift+E shows the same measurement on any device.

## 5. Security

**Scenario.** A child or teacher cannot reach administrator functions or another class's data.

**Design.** Every route names the role that may use it. The token carries the role, and the server also checks that the account is still active. Passwords and picture passcodes are stored as bcrypt hashes. Five wrong tries lock that one account for a minute.

**Code.** `routes/index.ts`, `middleware/auth.ts`, `middleware/rateLimit.ts`, `services/ProgressTrackerService.ts` (`requireOwnStudent`).

**Evidence** (`security.json`, and the API tests, which try all 16 protected routes with every role)

| Request | Result |
|---|---|
| Nobody logged in opens the user list | 401 |
| Child opens the user list | 403 |
| Teacher opens the user list | 403 |
| Administrator opens the user list | 200 |
| Teacher opens a child in their own class | 200 |
| Teacher opens a child in another class | 403 |
| Sixth wrong picture passcode in a minute | 429 |
