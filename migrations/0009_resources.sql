CREATE TABLE resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('WORKSHEET','GUIDE','BOOK','VOCAB_LIST','ROADMAP')),
  title TEXT NOT NULL,
  description TEXT,
  content_md TEXT,
  content_html TEXT,
  file_url TEXT,
  level TEXT NOT NULL DEFAULT 'A1'
);
CREATE INDEX resources_kind ON resources(kind, level, title);

INSERT INTO resources (kind, title, description, content_md, content_html, level) VALUES
('ROADMAP', 'From A1 to A2', 'Daily vocabulary and the present tenses.',
 '- Weeks 1-2: greetings and introductions'||char(10)||'- Weeks 3-4: present simple'||char(10)||'- Weeks 5-6: present continuous'||char(10)||'- Weeks 7-8: review and take the A1 quiz',
 '<ul><li>Weeks 1-2: greetings and introductions</li><li>Weeks 3-4: present simple</li><li>Weeks 5-6: present continuous</li><li>Weeks 7-8: review and take the A1 quiz</li></ul>', 'A1'),
('GUIDE', 'Study English in 20 minutes a day', 'A simple way to split your time.',
 '', '<ul><li>5 minutes: review old words</li><li>5 minutes: learn new words</li><li>5 minutes: dictation</li><li>5 minutes: speak aloud</li></ul>', 'A1');

INSERT INTO menu_items (label, url, position) VALUES ('Resources', '/resources', 6);
