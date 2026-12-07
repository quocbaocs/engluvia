# Engluvia (Astro + React + Cloudflare)

Round 1 of the move from Spring Boot: public lessons and vocabulary, an admin area (posts with a Markdown editor, words,
menu, image upload, password, two-step sign-in), SEO (sitemap, robots, JSON-LD) and security headers.

**Round 2 (games):** Word Games (/games): Memory Match, Word Scramble, Balloon Pop, True or False, Word Rain, Crossword,
Grammar Detective, and Turtle Race (/game) on the question bank. They use words from the Vocabulary admin first, then a
built-in list; questions live in the `questions` table (120 sample questions, A1-C2). The game scripts are plain files in
`public/js`, so they need no build step. Run `npm run db:local` / `db:remote` again to add the new tables.

**Round 3 (tools):** /tools with Vocabulary Trainer, Grammar Checker, English Quiz (/quiz), Sentence Builder and
Pronunciation Practice. Sentences are managed in Admin > Sentences. The Grammar Checker calls the public LanguageTool API
(30 checks per visitor and 250 for the site per 15 minutes); set `GRAMMAR_URL` to your own LanguageTool server, or to an
empty value to turn the tool off. Run `npm run db:local` / `db:remote` again for the new table.

**Round 4 (dialogues):** /dialogues with male/female voices chosen from the speaker's name (or "Alex (f):"), a
"words to remember" table (English word | meaning; pasted two-column tables work) and optional audio files kept in R2.
Admin > Dialogues adds and edits them. Run `npm run db:local` / `db:remote` again for the new table.

**Round 5 (mock tests):** /mock lists published IELTS/TOEFL tests. Each section has its own clock kept by the server
(30 s grace), answers autosave every 10 s, Listening audio plays once, Speaking has a preparation countdown and a timed
recorder (recordings go to private R2 storage, only the owner and admins can play them). Visitors are recognised by a
random `mock_id` cookie (14 days); limits: 50 attempts per visitor, 20 new attempts and 60 recordings per address per 15 min.
Listening/Reading are marked automatically; Writing/Speaking are marked in Admin > Marking. Admin > Mock tests creates a
test with its 4 standard sections, then you add passages (Markdown), audio and questions. Run `npm run db:local` / `db:remote`
again (migrations 0007 and 0008). Old attempts and recordings are not deleted automatically.

**Round 6 (resources):** /resources with five kinds (PDF worksheets, study guides, books, vocabulary lists, roadmaps),
each entry with level, description, Markdown content and a document link or an uploaded PDF (checked by its first bytes,
10 MB, kept in R2). Vocabulary lists also offer a CSV download per level (spreadsheet formulas are neutralised).
Admin > Resources manages them. Run the migrations again (0009).

**Round 7 (donate, counter, search, Google Form):**
- **Donate:** set `DONATE_PAYPAL` (a paypal.me or paypal.com link) and/or `DONATE_QR` (picture path or https link) in `wrangler.toml` `[vars]`, then deploy. They are not in the admin area on purpose: a stolen admin password cannot redirect donations. Anything that is not a PayPal address is ignored. Empty = no button and /donate is 404.
- **Visitors online / total:** shown in the footer. Only a salted hash (salt changes daily) of address + browser is kept, never the address; bots are skipped; one address counts at most 30 browsers a day; "online" = opened a page in the last 5 minutes. Pages served from a CDN cache are not counted.
- **Search:** /search and the box in the header look in published lessons, pages, words, resources, dialogues, mock tests and tool pages. Quiz questions, dictation sentences and test sections are left out on purpose. 60 searches per address per 15 min.
- **Google Form:** in the post editor, the "Google Form" button adds the form to the text (paste the embed address from Google Forms > Send > < >; it must end with `viewform?embedded=true`). Edit the Contact page and add it there.
Run the migrations again (0010).

**Round 8 (the last parts):**
- **Admin > Log shows the full activity log with search (and removes entries older than 90 days on request).
- **Admin > Questions:**** add, edit and delete quiz questions, and import many from CSV (comma, semicolon or tab; UTF-8 or Excel's CSV; up to 1 MB / 5000 rows). Questions already in the bank (same text and level) are skipped, and the first 20 problem lines are listed. A sample file can be downloaded on the page.
- **/practice:** English Level Test (3 questions per level, estimate = highest level with two thirds right, counted from A1), Daily Exercises (the same 5 questions and 5 words for everyone each day, by Vietnam time), IELTS and TOEFL practice (questions of that group plus the published mock tests).
- **/review:** word review with spaced repetition. The list and schedule stay in the learner's own browser, no account. Words are added from the Vocabulary page or 10 at a time.
Run the migrations again (0011).

**Everything from the Spring version is now ported.** What was never tested: `npm install`, `npm run build`, real D1/R2 and the Workers runtime.

Stack: Astro (server rendering) on Cloudflare Pages, API routes run as Workers, D1 (SQLite) for data, R2 for images.
React is used only for the post editor and the status select in the admin.

## 1. Install and try locally
```bash
npm install
npx wrangler d1 create engluvia            # copy the database_id into wrangler.toml
npx wrangler r2 bucket create engluvia-uploads
npm run db:local                           # creates the tables and sample content in a local D1
echo 'SETUP_TOKEN=any-long-random-text' > .dev.vars
npm run dev
```
Open http://localhost:4321/admin/setup, enter the token, choose a username and a password (10+ characters).

Tests for the logic (codes, passwords, slugs, image types): `npm test`. Type check: `npm run check`.

## 2. Put it online
1. Push the project to GitHub.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > connect the repository.
   Build command `npm run build`, output folder `dist`.
3. Project > Settings > Bindings: **D1 database** `DB` = engluvia, **R2 bucket** `UPLOADS` = engluvia-uploads.
4. Settings > Variables and secrets: add secret `SETUP_TOKEN` (long, random).
5. `npm run db:remote` to create the tables in the real D1.
6. Open `https://your-domain/admin/setup`, create the admin, then turn on two-step sign-in (Admin > Security).
7. After the admin exists, remove the `SETUP_TOKEN` secret.

## Security built in
- Passwords: PBKDF2-SHA256 (100,000 rounds, the Workers maximum) with a random salt. Sessions: random cookie, only its
  hash is stored; HttpOnly, Secure, SameSite=Lax; 8 hours; ending on password change for other devices.
- Two-step sign-in (RFC 6238); a code works once; 5 wrong codes lock the check for 15 minutes.
- Sign-in limits per IP and name (counted in D1). Every change by an admin is checked for a same-site Origin header.
- Posts are Markdown turned into HTML and cleaned with an allow-list (no scripts; iframes only for YouTube, Vimeo, Google Forms).
- Uploads: type read from the file's first bytes, random names, 3 MB limit, stored in R2.
- Headers: Content-Security-Policy (public pages allow only own scripts; admin pages also allow the small inline
  script React islands need), nosniff, HSTS, Referrer-Policy, frame-ancestors none.
- No visitor accounts and no cookies on public pages.

## Recovery
- Lost phone: `npx wrangler d1 execute engluvia --remote --command "UPDATE admins SET totp_enabled=0, totp_secret=NULL"`
- Lost password: `npx wrangler d1 execute engluvia --remote --command "DELETE FROM admins"`, set the `SETUP_TOKEN` secret again,
  and open `/admin/setup`.
- Backup: `npx wrangler d1 export engluvia --remote --output backup.sql`; R2 images can be copied with `rclone`.

## Things to check on the first deploy
Versions in package.json were written without internet access, so run `npm install` and `npm run build` and read any
errors. The first checks: saving a post (uses `sanitize-html`, which needs the `nodejs_compat` flag already set in
wrangler.toml), signing in, uploading an image.
