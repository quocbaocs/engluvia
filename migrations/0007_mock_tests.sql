-- Times are seconds since 1970 (UTC). The server keeps every clock.
CREATE TABLE mock_tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam TEXT NOT NULL CHECK (exam IN ('IELTS','TOEFL')),
  title TEXT NOT NULL,
  description TEXT,
  published INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE test_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES mock_tests(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('LISTENING','READING','WRITING','SPEAKING')),
  title TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 30,
  sort_order INTEGER NOT NULL DEFAULT 0,
  instructions TEXT,
  passage_md TEXT,
  passage_html TEXT,
  audio_url TEXT
);
CREATE INDEX test_sections_test ON test_sections(test_id, sort_order);

CREATE TABLE test_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL REFERENCES test_sections(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL CHECK (type IN ('CHOICE','TEXT','ESSAY','SPEAK')),
  prompt TEXT NOT NULL,
  choices TEXT,
  answer TEXT,
  prep_seconds INTEGER NOT NULL DEFAULT 0,
  speak_seconds INTEGER NOT NULL DEFAULT 60,
  min_words INTEGER NOT NULL DEFAULT 0,
  audio_url TEXT,
  image_url TEXT
);
CREATE INDEX test_items_section ON test_items(section_id, sort_order);

-- A visitor has no account: owner_token is a random code kept in a cookie.
CREATE TABLE test_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES mock_tests(id) ON DELETE CASCADE,
  owner_token TEXT NOT NULL,
  section_index INTEGER NOT NULL DEFAULT 0,
  section_started_at INTEGER,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  reviewed_at INTEGER
);
CREATE INDEX test_attempts_owner ON test_attempts(owner_token);
CREATE INDEX test_attempts_test ON test_attempts(test_id);

CREATE TABLE test_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_id INTEGER NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL,
  answer_text TEXT,
  recording TEXT,
  mark TEXT,
  feedback TEXT,
  UNIQUE (attempt_id, item_id)
);
