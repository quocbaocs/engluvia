INSERT INTO menu_items (label, url, position) VALUES
 ('Learn', '/learn/grammar', 1), ('Vocabulary', '/vocabulary', 2), ('About', '/page/about', 3), ('Contact', '/page/contact', 4);

INSERT INTO posts (slug, title, type, level, summary, body_md, body_html, status) VALUES
 ('about', 'About', 'PAGE', NULL, 'About Engluvia', 'Engluvia is an English-learning website with lessons and practice tools.', '<p>Engluvia is an English-learning website with lessons and practice tools.</p>', 'PUBLISHED'),
 ('contact', 'Contact', 'PAGE', NULL, 'Get in touch', 'Questions or ideas? Write to us.', '<p>Questions or ideas? Write to us.</p>', 'PUBLISHED'),
 ('privacy-policy', 'Privacy Policy', 'PAGE', NULL, 'The data we store', 'You do not need an account to use this website. We keep short-lived technical logs to protect the site from abuse.', '<p>You do not need an account to use this website. We keep short-lived technical logs to protect the site from abuse.</p>', 'PUBLISHED'),
 ('terms-of-use', 'Terms of Use', 'PAGE', NULL, 'Rules for using this website', 'Content is provided for learning. Do not attempt to damage the website or access it without permission.', '<p>Content is provided for learning. Do not attempt to damage the website or access it without permission.</p>', 'PUBLISHED'),
 ('present-simple', 'Present Simple', 'GRAMMAR', 'A1', 'Habits, routines and facts.', 'We use the **present simple** for habits and facts.\n\n- I work every day.\n- She likes tea.', '<p>We use the <strong>present simple</strong> for habits and facts.</p><ul><li>I work every day.</li><li>She likes tea.</li></ul>', 'PUBLISHED'),
 ('introducing-yourself', 'Introducing yourself', 'SPEAKING', 'A1', 'Model sentences and speaking questions.', 'Say aloud: *Hello, my name is ... I am from ...*', '<p>Say aloud: <em>Hello, my name is ... I am from ...</em></p>', 'PUBLISHED');

INSERT INTO words (term, phonetic, pos, meaning, example, level, topic) VALUES
 ('book', '/bʊk/', 'noun', 'a set of pages with writing, bound together', 'I read a book every week.', 'A1', 'Daily life'),
 ('friend', '/frɛnd/', 'noun', 'a person you know well and like', 'She is my best friend.', 'A1', 'People'),
 ('improve', '/ɪmˈpruːv/', 'verb', 'to become or make better', 'Reading helps you improve your English.', 'A2', 'Learning'),
 ('achieve', '/əˈtʃiːv/', 'verb', 'to succeed in doing something', 'He worked hard to achieve his goal.', 'B1', 'Work'),
 ('reluctant', '/rɪˈlʌktənt/', 'adjective', 'not willing to do something', 'She was reluctant to speak in public.', 'B2', 'Feelings');
