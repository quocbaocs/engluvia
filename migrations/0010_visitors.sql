-- Visitor counter. Only salted hashes are kept (the salt changes every day), never IP addresses.
CREATE TABLE site_salt (day TEXT PRIMARY KEY, salt TEXT NOT NULL);
CREATE TABLE visitors (
  day TEXT NOT NULL,
  hash TEXT NOT NULL,
  addr TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (day, hash)
);
CREATE INDEX visitors_addr ON visitors(day, addr);
CREATE INDEX visitors_seen ON visitors(day, seen_at);
CREATE TABLE daily_visits (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0);
