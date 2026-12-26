CREATE TABLE users (
  id            uuid PRIMARY KEY,
  role          text NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
  display_name  text NOT NULL,
  email         text UNIQUE,
  secret_hash   text NOT NULL,
  avatar        text,
  teacher_id    uuid REFERENCES users (id),
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (role = 'student' OR email IS NOT NULL)
);
CREATE INDEX users_teacher_idx ON users (teacher_id);

CREATE TABLE sensory_profiles (
  student_id      uuid PRIMARY KEY REFERENCES users (id),
  high_contrast   boolean NOT NULL,
  reduced_motion  boolean NOT NULL,
  volume_cap      real NOT NULL CHECK (volume_cap BETWEEN 0 AND 1),
  speak_prompts   boolean NOT NULL
);

CREATE TABLE plugins (
  id           text PRIMARY KEY,
  title        text NOT NULL,
  description  text NOT NULL,
  domain       text NOT NULL,
  version      text NOT NULL,
  enabled      boolean NOT NULL DEFAULT true
);

CREATE TABLE assignments (
  student_id  uuid NOT NULL REFERENCES users (id),
  plugin_id   text NOT NULL REFERENCES plugins (id),
  level       integer NOT NULL CHECK (level BETWEEN 1 AND 3),
  position    integer NOT NULL,
  PRIMARY KEY (student_id, plugin_id)
);

-- log_id is created on the device. It is the key that makes a repeated sync harmless.
CREATE TABLE activity_logs (
  log_id             uuid PRIMARY KEY,
  student_id         uuid NOT NULL REFERENCES users (id),
  device_id          uuid NOT NULL,
  plugin_id          text NOT NULL,
  plugin_version     text NOT NULL,
  domain             text NOT NULL,
  level              integer NOT NULL,
  rounds_total       integer NOT NULL,
  correct_first_try  integer NOT NULL,
  attempts           integer NOT NULL,
  hints_used         integer NOT NULL,
  duration_ms        integer NOT NULL,
  completed_at       timestamptz NOT NULL,
  received_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_student_idx ON activity_logs (student_id, completed_at);

CREATE TABLE rewards (
  log_id      uuid PRIMARY KEY REFERENCES activity_logs (log_id),
  student_id  uuid NOT NULL REFERENCES users (id),
  stars       integer NOT NULL CHECK (stars BETWEEN 1 AND 3),
  badges      jsonb NOT NULL
);
CREATE INDEX rewards_student_idx ON rewards (student_id);
