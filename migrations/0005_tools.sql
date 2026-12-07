CREATE TABLE sentences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'A1'
);
CREATE INDEX sentences_level ON sentences(level);

INSERT INTO sentences (text, level) VALUES
 ('My name is David.', 'A1'),
 ('I like to drink tea in the morning.', 'A1'),
 ('She goes to school by bus.', 'A1'),
 ('What are your plans for the weekend?', 'A2'),
 ('I am hiking with some friends on Saturday.', 'A2'),
 ('We have lived in this town for five years.', 'A2'),
 ('If it rains tomorrow, we will stay at home.', 'B1'),
 ('I have never seen such a beautiful sunset.', 'B1'),
 ('She suggested going to the museum after lunch.', 'B2'),
 ('Had I known about the delay, I would have left earlier.', 'C1');

INSERT INTO menu_items (label, url, position) VALUES ('Tools', '/tools', 3);
