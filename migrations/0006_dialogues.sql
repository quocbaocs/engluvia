CREATE TABLE dialogues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  vocabulary TEXT,
  audio_url TEXT,
  level TEXT NOT NULL DEFAULT 'A1'
);
CREATE INDEX dialogues_level ON dialogues(level);

INSERT INTO dialogues (title, content, vocabulary, level) VALUES
 ('Weekend plans',
  'Anna: What are your plans for the weekend?
David: I am hiking with some friends on Saturday.
Anna: That sounds fun. Where are you going?
David: To the hills near the lake.',
  'weekend = Saturday and Sunday
hiking | /ˈhaɪkɪŋ/ | taking long walks in the countryside
hill | /hɪl/ | a high area of land, smaller than a mountain
lake | /leɪk/ | a large area of water with land around it',
  'A2');

INSERT INTO menu_items (label, url, position) VALUES ('Dialogues', '/dialogues', 4);
