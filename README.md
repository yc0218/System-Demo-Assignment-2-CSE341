# PPDK Learning

A learning app for children with special needs at PPDK USM. Children play short picture and sound activities on a tablet or smartboard. Teachers choose the activities, set each child's sensory settings and follow their progress.

CSE341 / CKS221 Assignment 2, Group 21. The design is in our Assignment 1 architecture report, and the names in this code match its diagrams.

## Run it on a laptop

You need Node.js 20.19 or newer. You do not need Docker or a database.

```
npm install
npm run demo
```

Open http://localhost:3000 for the children's screen and http://localhost:3000/#staff for staff.

The first start loads invented children, staff and six weeks of invented results. `npm run demo:reset` puts everything back to that state (stop the server first).

| Who | Login |
|---|---|
| Aina (normal settings) | cat, star, ball |
| Danish (high contrast, less movement, quiet) | sun, sun, fish |
| Mei Xin (less movement) | tree, house, car |
| Sofia (new, no results yet) | fish, star, star |
| Kavin (another teacher's class) | apple, car, cat |
| Teacher, Cikgu Farah | farah@ppdk.demo / teacher-demo-1 |
| Teacher, Cikgu Lim | lim@ppdk.demo / teacher-demo-2 |
| Administrator, Puan Rohani | admin@ppdk.demo / admin-demo-1 |

`npm run demo:security`, in a second terminal, asks the running server for protected pages with each account and prints the answers.

Press Shift+E on any screen to see live measurements: touch to picture, touch to sound, and how many results are waiting on the device.

## Run it at the centre

This is the deployment in Figure 5.1: Nginx, the API and PostgreSQL in three containers on one PC.

1. Copy `.env.example` to `.env` and fill it in. Set `SEED_DEMO=false` for real use.
2. Make a certificate the tablets will trust, using [mkcert](https://github.com/FiloSottile/mkcert) and the PC's own address:
   `mkcert -cert-file nginx/certs/cert.pem -key-file nginx/certs/key.pem ppdk.local 192.168.1.10`
   Install the mkcert root certificate on each tablet once. Without HTTPS a tablet will not keep the offline copy.
3. `docker compose up -d --build`, then open `https://192.168.1.10` on a tablet and choose "Add to home screen".

A backup is written to `backups/` every night at 01:00 and kept for 14 days.

## Where each part of the design is

| Assignment 1 | Code |
|---|---|
| LearningActivityEngine (microkernel) | `client-pwa/src/core/engine/` |
| PluginRegistry | `client-pwa/src/core/plugin-registry/` |
| IActivityPlugin | `shared-contracts/IActivityPlugin.ts` |
| Five plug-ins | `client-pwa/src/activity-plugins/` |
| AuthAndSensoryModule | `client-pwa/src/modules/auth-sensory/` |
| RewardSystemModule | `client-pwa/src/modules/reward-system/` |
| OfflineSyncManager, service worker | `client-pwa/src/modules/offline-sync/` |
| TeacherDashboardModule | `client-pwa/src/modules/teacher-dashboard/` |
| AdminModule | `client-pwa/src/modules/admin/` |
| AuthService, TelemetrySyncService, ProgressTrackerService | `server-api/src/services/` |
| DataRepository | `server-api/src/models/` |

| Use case | Who | Where to see it |
|---|---|---|
| UC1 Picture passcode | Child | Tap a face, then three pictures |
| UC2 Play an activity | Child | The "Now" card or any card on the strip |
| UC3 Feedback and rewards | Child | After every answer and at the end |
| UC4 Trophy board | Child | The star button |
| UC5 Learn offline | Child | Turn off the network and keep playing |
| UC6 Staff login | Staff | `/#staff` |
| UC7 Sensory settings | Teacher | Sensory settings tab |
| UC8 Assign activities | Teacher | Activities tab |
| UC9 Track progress | Teacher | Progress and reports tab |
| UC10 Export PDF and CSV | Teacher | Buttons under the charts |
| UC11 Accounts and roles | Administrator | People and roles tab |
| UC12 Register a plug-in | Administrator | Activities tab |

## Quality attributes

[docs/QUALITY.md](docs/QUALITY.md) gives the scenario, the design decision, the code and the measured result for each one. The raw results are in `docs/evidence/`.

## Add a learning activity

1. Make a folder in `client-pwa/src/activity-plugins/`.
2. Add an `index.ts` whose default export implements `IActivityPlugin`. Extending `RoundBasedPlugin` leaves three methods to write: `createRounds`, `viewRound` and `markAnswer`.
3. Put its pictures in `assets/` and a test in `plugin.test.ts`.

Nothing else changes. The registry finds the folder. An administrator then registers the activity and teachers can assign it. `npm run demo:add-plugin` does this with a finished example and shows what changed in Git. `npm run demo:remove-plugin` takes it out again.

## Tests

```
npm test             unit, API, plug-in and architecture tests
npm run test:e2e     all use cases and quality scenarios in Google Chrome (about 7 minutes)
npm run lint
npm run typecheck
```

`tests/architecture.test.ts` reads every import and fails if the dependency rules in Figure 4.1 are broken.

To measure again and update `docs/evidence/`, run the end-to-end tests with `EVIDENCE=1` set.

## What differs from Assignment 1

- `renderExercise()` returns a description of the exercise, and the engine draws it. This is how the 64 px targets, contrast, motion and volume are enforced for every plug-in: a plug-in has no way to draw anything itself.
- `RoundBasedPlugin` is new. It is an optional base class in `shared-contracts` that keeps score, so the five plug-ins do not repeat that code.
- On a laptop the API can run without the PostgreSQL container. It then uses PGlite, which is PostgreSQL compiled to run inside Node. The SQL is the same.
- Prompts use the browser's voice. Recorded clips are supported, but none are recorded yet (see `client-pwa/src/shared-ui/voice-clips/`).

## Known limits

- A child has to log in once while the server is reachable. After that the tablet works offline, but a different child cannot log in until the network is back.
- The login screen shows first names and animal pictures to anyone on the classroom network.
- The app is in English only.

## Credits

Pictures are from [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT licence). The pattern shapes, badges, icons and sounds were made for this project. Fonts: Lexend and Atkinson Hyperlegible (SIL Open Font License).
