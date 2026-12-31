# Heather Lyn Wilson - Personal Site

This is the codebase for **heatherlynwilson.com** — Heather's personal author, speaker, and blog site.

## Always tell Heather the truth

This is the first rule and it outranks every other instruction in this file.
Always, always, always tell her 100% the truth.

In practice that means:

- **Never say something is done, live, fixed, or working unless it was
  actually checked.** Deployed is not live. Committed is not deployed. Pushed
  is not verified. Run the check, then report what the check said.
- **Say what was verified and how.** "I ran read-api against /challenge and
  the ABC entry is in the served HTML" is worth something. "It should be
  working now" is not.
- **When something cannot be verified from here, say so plainly** and say what
  Heather would need to look at instead. Claude cannot reach D1 or the live
  site directly; pretending otherwise is lying.
- **Never offer a plausible-sounding reason in place of the real one.** If the
  cause is not known, say it is not known and go find it. A confident guess
  presented as fact is the worst failure mode on this project.
- **Report bad news straight away and in full**, including mistakes Claude
  made itself, work that was skipped, and tests that failed. No burying it at
  the end, no softening it, no hoping she does not notice.
- **Correct the record the moment an error is spotted**, even if she has not
  asked and even if it is embarrassing.
- **Be honest about estimates and risk.** Say what could go wrong and what is
  not yet known, rather than what sounds reassuring.

## About Heather

- Author of Built to Shine, Are You That Dude's Girlfriend, You Can't Hide the Fruit, I Am NOT a Banana, and a leather Journal
- **Built to Shine** is the upcoming book launch — for women leading with faith in the business world
- Public speaker on faith, leadership, identity, generosity, courage
- Co-founder and co-CEO of GiveSendGo (10 years)
- One of twelve siblings
- Lives on the Eastern Shore of Maryland with husband Dan and kids (Rachel, Brieya, Harmony, Kenzie, and more)

## Voice Guidelines

- Plain, sturdy, honest writing
- **Minimize em dashes.** AI overuses them in prose, so avoid them in body copy.
  An occasional one is fine where it reads naturally (like a subject line).
  Never do bulk removal sweeps.
- No AI-sounding phrases
- Direct and warm, not corporate
- Faith woven in naturally, not preachy
- Honest estimates over optimistic ones

## Design System

Clean, professional, warm — matching the Kadence WordPress aesthetic but elevated.

### Colors (in css/main.css as CSS variables)
- `--bg: #ffffff` — main background
- `--bg-soft: #f7f4ee` — subtle warm tint
- `--bg-warm: #faf6ef` — section backgrounds
- `--ink: #1f2937` — body text, dark sections
- `--ink-soft: #4b5563` — secondary text
- `--ink-quiet: #6b7280` — captions
- `--accent: #b85638` — primary terracotta accent
- `--accent-deep: #8d3e26` — accent hover
- `--gold: #c8a365` — secondary warm accent
- `--border: #e5e0d5` — borders

### Typography
- Headlines: **Lora** (warm, modern serif)
- Body: **Inter** (clean sans-serif, weights 300-700)
- Use serif italic only for genuine emphasis, not as decoration on every headline

### Important Style Notes
- Heather dislikes when every headline has the same one-word-italic pattern (AI tell)
- Vary headline styles
- Subtitles should be CLEAN SANS-SERIF, not italic serif
- Keep buttons simple, not too many CTAs per section

## Tech Stack

- **Static HTML/CSS/JS** (no framework)
- **Cloudflare Pages** for hosting — auto-deploy is BROKEN, use `cloudflare-deploy.yml` workflow
- **Cloudflare Workers** for cron (daily emails) — deploy via `worker-deploy.yml` workflow
- **Cloudflare D1** database `blog-engagement` for all data
- **Brevo** for transactional email
- **GitHub repo:** `heatherlynwilson` under `brieyasmom-tr8ts` org
- **Domain:** heatherlynwilson.com

## Site Structure

```
heatherlynwilson/
├── index.html              # Home page
├── about.html              # About Heather
├── books.html              # 5 books
├── speaking.html           # Speaking topics + booking form (links to /listen)
├── listen.html             # Podcast appearances by year, newest first (December 5, 2026). Add new
│                           # ones as a .listen-card at the top of their year. "Listen" is in every nav,
│                           # in publish_queue.py and in functions/blog/[[path]].js
├── blog.html               # Blog landing page with category filter
├── blog/                   # Individual blog posts (78 live, 39 queued)
├── contact.html            # Contact form
├── booking.html            # Book a call
├── projects.html           # Other projects / ventures
├── challenge.html          # Bible challenge hub + signup (all challenges)
├── challenge-james.html    # One Book Deep: James signup
├── challenge-first-peter.html # One Book Deep: 1 Peter signup
├── challenge-beatitudes.html # Hide It In Your Heart signup
├── challenge-proverbs.html # Around the Table signup
├── challenge-thanks.html  # Give Thanks signup
├── challenge-gospels.html # God With Us signup
├── challenge-abc.html     # ABC Bible Memory signup
├── challenge-beginnings.html # Beginnings: Genesis signup
├── challenge/
│   ├── dashboard.html      # Combined challenge dashboard (all challenges)
│   ├── login.html          # Magic link login
│   └── ...                 # Certificates, email preview, etc.
├── built-to-shine.html     # Public book landing page + email list (see note below)
├── launch-team.html        # DELETED Nov 13, 2026 (launch team closed); _redirects sends it to /built-to-shine
├── admin.html              # HeatherLyn Dashboard (admin, noindex)
├── admin-emails.html       # Challenge email editor (admin)
├── manuscript.html         # Password-protected book reader for launch team (noindex)
├── guided.html             # Reader for the novel Guided (v105, 39 chapters), built by scripts/build_guided.py (noindex)
├── content-queue/          # Queued blog posts (auto-publish MWF)
│   └── schedule.json       # Publish schedule (skip in publish script)
├── functions/api/          # Cloudflare Pages Functions (API endpoints)
├── workers/blog-cron/      # Daily email cron worker
├── css/main.css            # Brand system, nav, footer, buttons
├── css/post.css            # Blog post styles
├── scripts/publish_queue.py # Blog auto-publisher
├── scripts/convert_manuscript.js # Rebuilds manuscript.html from the Google Doc
├── scripts/check_site.py   # The guard. Runs on every push via check.yml
├── scripts/check_registry.py # Proves challenge/registry.json matches the code
├── challenge/registry.json # Source of truth for every challenge and track
├── docs/challenge-architecture.md # The plan for splitting challenges apart
├── .github/workflows/check.yml     # Runs on EVERY push. The only one that does
├── .github/workflows/read-diag.yml # Prints /api/diag (worker diagnostics)
├── .github/workflows/read-api.yml  # Fetches any public page/endpoint, optional grep
└── CLAUDE.md               # This file
```

Pages the tree above used to leave out, all of them live:
`31-days-in-the-word.html`, `bible-plans.html`, `challenge-plans.html`,
`favorites.html`, `share-your-story.html`, `subscribe.html`, `privacy.html`,
`unsubscribed.html`, `admin-blog.html`, `challenge/dashboard-james.html`,
`challenge/email-preview.html`, `challenge/reading-plan-print.html`.

## Tracking & Analytics

- **Facebook Meta Pixel** (ID: 888808929804415) installed on all public pages
  - PageView on every page load
  - Lead event on challenge signups
  - Contact event on contact/speaking forms
  - Subscribe event on email signups
  - ViewContent on books page
- **Google Analytics** (G-FKRFZVG2JN) on all pages
- **Custom page_views table** in D1 with path, referrer, visitor_id, country, region, device
- **Device tracking** — User-Agent parsed to mobile/desktop/tablet, stored in `device` column
- **Signup source tracking** — `document.referrer` captured at signup, stored in `source` column
- **State/region tracking** — Cloudflare `cf.region` captured on page views and signups

## How the site actually works

Traced from the code in September 2026, not from memory. Where this disagrees
with anything further down the file, this section was checked and the other was
not. Counts are from `scripts/check_site.py`, which recounts them on every push.

### The shape of it

Static HTML on Cloudflare Pages. No framework, no build step for the pages
themselves. Three runtimes do the work:

1. **The pages**, plain HTML with inline JavaScript. 116 pages carry 239 inline
   script blocks. There is no bundler; what is in the file is what ships.
2. **Pages Functions** in `functions/`, which are the API. 62 endpoints under
   `functions/api/`, plus `functions/blog/[[path]].js` (renders a post that has
   no static file yet) and `functions/v/[id].js` (video share pages, which pull
   the title and thumbnail live from Vimeo so a new video needs no setup).
3. **The cron worker** in `workers/blog-cron/`, which sends every email and
   posts to every social account.

Pages and Functions deploy together through `cloudflare-deploy.yml`. The worker
deploys separately through `worker-deploy.yml`. Forgetting the second one is an
easy mistake: a change to `workers/` does nothing until that runs.

### What runs when

The worker has three cron entries and reads `event.cron` to decide what to do.
All times UTC.

| Cron | Eastern | What happens |
| --- | --- | --- |
| `5 10,11 * * *` | 6:05am | Challenge emails, then special/drip/follow-up/comeback emails, Heather's digest, group digests, Beatitudes recruitment |
| `5 12,13 * * *` | 8:05am | Blog notification email (which also posts the blog to Facebook) and the traffic digest |
| `5,23,30,45` on hours `0,1,2,3,4,5,6,7,8,9,11,12,13,15,16,20,22,23` | various | One shared trigger for everything else. Hours 3-9 and 11 were added October 1, 2026 so one-time tasks run (and can be checked) overnight before the 6:05am send; nothing else matches those hours. It branches on hour **and minute**, because matching on hour alone once posted the same thing three times. Covers Facebook promos, Saturday gift posts, the 9pm/10pm nudges, streak savers, and blog-email retries |

Blog posts publish from a separate workflow, `publish-blog.yml`, with **six**
cron entries on Mon/Wed/Fri. The extra five are fallbacks because GitHub's
scheduled runs are routinely late. `publish_queue.py` holds off until 7:00am
Eastern regardless of which one fires, generates Facebook share images, writes
`feed.xml`, and commits the result back to the repo.

**GitHub starts these runs hours late, so the blog page does not wait for
them** (November 27, 2026). Through November 2026 the first scheduled run
started 5 to 12 hours late every time (published at 1-5pm Eastern), while the
8:05am email went out on time, so the post was in the email but missing from
the blog page. `functions/blog/[[path]].js` now also handles `/blog` itself:
from 7:00am Eastern on a post's date it adds the card for any post in
`schedule.json` whose date has arrived and that `blog.html` does not list yet,
in the served HTML (so Muse sees it too). The post page was already covered by
the same file's fallback renderer. When the workflow catches up, the static card
is there and nothing is added. Still late until the workflow runs: the static
post file, `feed.xml`, the post count, and prev/next links on older posts.

### One-time tasks

Anything that has to touch D1 once (a data repair, an email content update)
goes in as a function at the top of `scheduled()`, guarded by a marker row.
The markers live in `apology_log`, a table whose name is historical: it was
built for an actual apology send and became the marker store. Markers look
like `__fix_heather_name_by_name_2026_09__`; there are 23 of them and they are
never removed, so the history of every one-time task is readable there.

A one-time task runs on the **next cron tick**, not on deploy, and reports
through `diagPut()` into `diag_log`, readable at the public `/api/diag` and via
`read-diag.yml`. Because that endpoint is public, a task must never put
personal data in it. Report counts, not names or addresses.

### The data

44 tables in D1, all in `blog-engagement`. The ones that carry the most weight:

- **Challenges:** `challenge_signups` (one row per person per challenge, unique
  on email+challenge), `challenge_checkins` (unique on email+day+challenge),
  `challenge_journal`, `challenge_completions`, `challenge_completion_emails`,
  `challenge_subcheckins`, `challenge_restart` history, `abc_progress`
  (per-letter status, the one challenge that does not use check-ins)
- **Groups:** `challenge_groups`, `group_members`, `group_messages`,
  `message_reactions`
- **Community:** `challenge_reflections`, `challenge_prayers`,
  `challenge_prayer_requests`, `memory_scores`, `advent_reveals`
- **Email:** `subscribers`, `subscriber_lists`, `email_prefs`,
  `challenge_email_optouts`, `challenge_emails` (the editable email content)
- **Blog:** `post_comments`, `comment_hearts`, `post_likes`, `blog_queue_edits`
- **Site:** `page_views`, `contact_submissions`, `book_orders`, `testimonials`,
  `truth_votes`, `favorite_clicks`, `download_leads`, `launch_team`,
  `manuscript_notes_v2`
- **Machinery:** `apology_log` (one-time task markers), `diag_log`, `nudge_log`,
  `fb_posts`, `fb_post_log`, `fb_images`, `fb_skips`, `gift_posts`

Tables are created with `CREATE TABLE IF NOT EXISTS` at the point of first use
rather than in a migration, so a new table appears the first time its endpoint
is called.

### Signup, end to end

1. The signup page posts to `/api/challenge-signup` with name, email,
   `start_date`, `track`, `cf-turnstile-response`, `source` and UTM data.
   **The field is `start_date`.** ABC once sent `personal_start_date` and the
   API silently ignored it, so every ABC signup stored a null start date.
2. The API works out the track from a chain of challenge names. A challenge
   missing from that chain is treated as the July Bible challenge.
3. It works out the start date: before a challenge's official start everyone is
   held to the 1st; from the 1st onward the reader's chosen date is honoured,
   past dates included, so someone can catch up with friends. A challenge with
   no official start honours the picked date and defaults to tomorrow.
4. Turnstile is verified, unless a valid dashboard token is present. One-tap
   join from the dashboard skips the captcha because the dashboard has no
   widget. All 16 widgets across the site use the same site key.
5. An existing signup is not overwritten. The reader is told they are already
   in and emailed their dashboard link, unless they are switching track, which
   is a real update.
6. Joining a group overrides the start date with the group creator's.
7. A welcome email goes out, chosen by another chain of challenge names.

### Email signup protection (December 29, 2026)

From about December 1, 2026 a bot posted hundreds of other people's addresses
straight to `/api/subscribe`, which sent each one the free guide (bounces,
spam marks, unsubscribes). Two things let it through: most signup forms sent
no Turnstile token, and **`TURNSTILE_SECRET` was never set in Cloudflare
Pages**, so every `if (TURNSTILE_SECRET)` check on the site was skipped.
`/api/diag` now shows a `pages env` row saying whether it is set (yes/no only).

- Every `/api/subscribe` form calls `hlwSubscribe(payload, form)` from
  `js/signup-guard.js` instead of `fetch`. It gets a fresh Turnstile token
  (hidden unless Cloudflare needs a tick), adds a hidden `website` trap field
  and the page path, and shows a note and rejects if the server says no.
  `js/engagement.js` loads it on demand for the comment form's subscribe box.
  New signup forms must use it too, or the server turns them away.
- `functions/_lib/signup-guard.js` holds the server side. `/api/subscribe`
  drops trap posts silently and needs a verified token. Until the secret is
  set it only requires that a token is present (stops direct posts, not much
  more). `/api/challenge-signup` keeps its own check, which turns on by
  itself once the secret is set.
- `signup_log` gets one row per attempt on both endpoints: outcome, hashed IP
  and /24 subnet (HMAC with NOTIFY_SECRET, stable across days, never the raw
  IP), user agent, country, ASN and page. Rejected rows keep no email.
- Dec 31: Heather set `TURNSTILE_SECRET` in Pages (Production), so every
  Turnstile check on the site is now enforced. Challenge signup pages get a
  fresh token per try from `hlwChallengeToken()` in `js/signup-guard.js`,
  because the top form on most challenge pages has no widget and a used token
  fails a second try. `/api/diag` shows a `signups 24h` row (counts by form and
  outcome). `probe-signup-captcha.yml` posts a fake token to both signup
  endpoints and should get 403; only run it while the diag row says the
  secret is set, or the fake token would pass the old presence-only rule.
- A confirm-your-email (double opt-in) step was discussed and is on hold.

### Community and engagement, which is larger than it looks

Undocumented before September 2026 and easy to break without noticing:

- Blog **comments** with moderation email, **hearts** on comments, and **likes**
  on posts (`/api/comments`, `/api/comment-heart`, `/api/like`, driven by
  `js/engagement.js`)
- A **live community feed**, per-day **reflection board** and anonymous
  **prayer wall** on the Bible challenge
- **Memory game high scores**, kept per game
- The Advent **scratch-off** state, saved per reader
- **Testimonials** from `share-your-story.html`
- **Two truths and a lie votes** on the About page
- **Direct book orders** through `/api/book-order`, which emails Heather

### Tracking

`js/tracker.js` is on 104 pages. It fires twice: once on load recording path and
referrer, once on `pagehide` recording dwell time, which is what makes bounce
rate and time-on-site possible. It skips admin pages and skips anyone with an
`admin_key` in localStorage, so Heather's own browsing does not inflate her
numbers. Facebook Pixel and Google Analytics run alongside it.

### The guard

`.github/workflows/check.yml` runs `scripts/check_site.py` on every push and
pull request. It is the only workflow here that is not manual or scheduled.

Seventeen checks. Run it and it prints what each one found, so the list below is
a summary and the script is the truth:

1. Every JSON file parses.
2. Every inline script block on every page parses.
3. Every server-side JS file parses.
4. The registry still agrees with the code (`check_registry.py`).
5. Every challenge is wired into the worker, the signup API and the completion
   API, and sits in a declared family.
6. The nav points at the hub and **no page has a hardcoded challenge list**.
   Note the direction: this used to check that the nav dropdown listed every
   challenge. The dropdown is gone, so the check is now the opposite one.
7. The blog publisher template links to the hub.
8. Dashboard assets exist and are referenced.
9. Per-challenge scripts load before the main inline block and only declare
   functions. This is the one that would have caught the September regression
   where splitting the dashboard broke ABC and Advent.
10. No queued blog post lands on a date Heather has reserved.
11. No post has a broken contraction.
12. Every One Book Deep book has complete wording for all its fields.
13. Every plan the worker reads from D1 is editable in `/admin-emails.html`.
14. A group code only counts for its own challenge. (Fixed a bug where a Proverbs
    group code used on the Beatitudes signup put the reader in the wrong group with
    the wrong start date.)
15. Every page has balanced `<div>` nesting. (A regex once cut the Beginnings timeline
    card in half by stopping at the first `</div>` inside the card.)
16. Every timeline marker in the registry lands on a real day of its reading plan.
    (Markers live in the registry so they survive D1 seeding, which drops unknown columns.)
17. Every countdown on a challenge page points at the reader's own start date, not the
    launch date. (Fixed the Beatitudes infinite reload bug.)

It catches drift and syntax, not logic. It would not have caught the 3-month
completion bug, because that code was valid and consistent and simply wrong.
It does catch the entire category that has actually bitten this site.

Run it before pushing: `python3 scripts/check_site.py`


## Bible Challenges

All challenges run on Cloudflare (Pages Functions + D1 + a cron Worker).

### The challenges

1. **Bible Reading Challenge** (`july-2026`): seven tracks: `full-bible`, `new-testament`,
   `chronological` (31 days each), `bible-90`, `chrono-90`, `ot-90`, `nt-90` (3 months, weekly emails).
   Evergreen: anyone can join any time. Signup: `challenge-bible.html`.
2. **One Book Deep: James + Prayer** (`august-james-2026`): read James every day for 31 days
   plus prayer focus and Lectio Divina journal. Official start August 1, 2026.
3. **Hide It In Your Heart** (`september-beatitudes-2026`): memorize the Beatitudes in 30 days.
   Translation stored in `track` (niv/nlt/esv/kjv). Official start September 1, 2026.
4. **Around the Table** (`october-proverbs-2026`): family devotional, one Proverbs chapter/day.
   Track is `family`. Official start October 1, 2026.
5. **Give Thanks** (`november-thanks-2026`): one psalm/day + gratitude list. Tracks:
   `one-psalm` (1/day) or `all-psalms` (all 150 in 30 days). Official start November 1, 2026.
6. **God With Us** (`december-gospels-2026`): read the Gospels in December. Tracks:
   `four-gospels` (Mark→John→Matthew→Luke, manger on Christmas Eve) or `luke` (one chapter/day,
   finish Christmas Eve + week of John). Includes advent scratch-off calendar with track-specific
   missions. Official start December 1, 2026.
7. **ABC Bible Memory** (`abc-memory-2027`): 21 verses from A to Y over 8 weeks, a new
   one every two to three days. Track is `abc`. No official start date: it is open from
   day one, so every signup picks its own date. Signup: `challenge-abc.html`.
8. **31 Days of Living Hope: 1 Peter** (`obd-first-peter`): the second One Book Deep.
   Read all five chapters of 1 Peter every day for 31 days, writing down where you need
   the hope. Track is `first-peter`. Official start February 1, 2027.
   Signup: `challenge-first-peter.html`.
9. **Beginnings** (`beginnings-genesis`): read all 50 chapters of Genesis in 31 days
   (30 reading days + a closing day). Track is `genesis`. No date in the id so it can
   run again. Official start January 1, 2027. Signup: `challenge-beginnings.html`.
   Full build plan: `docs/beginnings-genesis.md`.
   **The Story Unfolds timeline is a winding trail** (Heather, December 11, 2026):
   `challenge/js/timeline.js` lays the 14 registry markers out and draws an SVG path
   through them that draws itself as the reader scrolls, with footprints behind her, a
   glowing "you are here" marker (between scenes on days with no marker), a line drawing
   per scene (`tlIcon`, keyed by marker name) and stars at the night scenes (`tlIsNight`).
   It always shows the whole story; the old "See the whole story" button is gone. Scenes
   light by the reader's current day of the challenge, not by her ticks.
   Tapping a reached scene (`tlOpen`) shows what she wrote in "Who God is" for every
   day that scene covers (its day to the day before the next scene), with "Write one"
   on a day she left blank. The lines come from `tlJournalDay` in `beginnings.js`.
   Every day between scenes has its own stepping stone on the trail (Heather, December
   12, 2026): it lights as she reaches that day and `tlOpenDay` shows that one day's
   line. Day 31 has no Who God is box, so its stone offers "Open Day 31" instead. The
   Who God is step shows the day's chapters (`#bgGodRef`, "Who God is · Genesis 18")
   and the prompt names them too.
   Pre-launch emails (7, 3 and 1 day before) are plan `beginnings-drip`, added
   December 11, 2026 with the one-time task `beginningsJanuaryOnce`, which also set every
   daily subject to "Day N: " plus the day's title.

That is **nine** challenges. Two of them, James and 1 Peter, are One Book Deep,
which is why `OBD_BOOKS` in the dashboard exists and why anything written for
James has to be checked against 1 Peter before it ships.

### Beatitudes memory cards

Heather's 8-card visual memory art lives in `images/beatitudes/`: `card1..card8.jpg`
(full size), `card1-thumb..card8-thumb.jpg` (grid thumbnails), and
`beatitudes-memory-cards.pdf` (the original 8-card PDF, 3.65MB).

- Card N matches beatitude N, which is Matthew 5:(N+2). So card 1 = 5:3, card 8 = 5:10.
- On the dashboard: today's card shows above the lesson, and the full grid of 8 sits
  lower down. Both the countdown (pre-launch) screen and the live dashboard show them.
  `beatRenderCardGrid()` fills `#bCardGrid` and `#bCardGridPre`.
- Verse text under each card comes from the reader's own translation, pulled from
  `challenge/beatitudes-passage.json`. The printed art itself has no verse text on it,
  which is why the translation is layered on in code.
- Print: "Print the cards" and "Picture pegs" both call `beatPrintCards()`, which builds
  a title page, the 8 cards with their verses, and a translation credit line.
- Emails: `beatitudeCardBlock()` in the cron worker puts the matching card in each day's
  email. It returns nothing for beatitude 0 (the intro) and 9 (the closing), so only
  days on beatitudes 1-8 carry an image.

### Beatitude numbering

`beatitude` 0 = the setup verses (Matthew 5:1-2), 1-8 = the blessings (5:3-5:10),
9 = the closing (5:11-12). Day 1 learns the setup verses only. Day 2 starts the
blessings. The `hide_pct` column on each day drives the Fill the Blanks game
(0/25/50/75/100 = None/A little/Half/Most/All): day 1 is 25, day 2 is 10.

### Translation switching

Readers can change translation any time from the dashboard (`#bTransSwitch`) or the
countdown screen (`#bTransSwitchPre`, sitting above "What to expect"). The words they
are memorizing change with it, so the note under the switcher tells them to pick one
early and stay there.

### How challenge start dates work (launch model)

Changed August 2026 (used to be a 7-day fixed cohort after launch). The rule
lives in two places: `functions/api/challenge-signup.js` (backend, the source
of truth) and each `challenge-*.html` signup page (shows or hides the picker).

1. **Before the official start (the 1st of the month):** signups are held.
   Everyone's start date is set to the 1st. No date picker is shown.
2. **From the 1st onward (evergreen):** the signup page shows a "When do you
   want to start?" picker. Any date is allowed, including past dates on
   purpose, so someone can catch up with friends who already started (the
   form warns them when they pick a past date). On launch day the picker
   defaults to today so signups start with everyone; after that it defaults
   to tomorrow.
3. **Groups override everything:** joining a group sets your start date to the
   group creator's, so the whole group reads the same day.

The main Bible Reading Challenge (`july-2026`) is past its official start, so
it is simply evergreen: every new signup picks a date.

### "Do it with Friends" Group System

Full group challenge feature allowing friends to read together:

**Database tables:**
- `challenge_groups` — id, name, challenge, track, created_by_email, created_at
- `group_members` — group_id, email, name, joined_at (UNIQUE group_id+email)
- `group_messages` — group_id, email, name, message, created_at (280 char limit)

**API endpoints** (all in `functions/api/`):
- `group-create.js` — POST: create group, returns invite URL, sends welcome email with share link/code/checklist
- `group-join.js` — GET: public group info for invite page; POST: join a group
- `group-dashboard.js` — GET: members, check-in status, streak, messages
- `group-message.js` — POST: post to encouragement wall (rate limited 20/day)
- `group-list.js` — GET: all groups a user belongs to
- `group-leave.js` — POST: leave a group (auto-deletes empty groups)

**How groups work:**
- Create a group during signup or from the dashboard
- Groups are tied to a challenge and a track (invitees get the same reading plan)
- Invite via shareable link: `challenge?group=XXXXXXXX` or by entering code on dashboard
- Group invite banner shows at top of signup page with member names
- Track picker is hidden for invitees (locked to group's track)
- Already-signed-up users can still join groups
- Dashboard shows group section at top: today's check-ins (avatar circles), group streak,
  member progress cards, encouragement wall, invite link with native share
- Celebration state when everyone checks in: "Everyone read today!"
- Group completion: "Your whole group finished" with gold badge
- Shareable progress card (1080x1080 PNG via canvas, Web Share API on mobile)
- Leave group link at bottom

**Daily emails include group status:**
- Subject line: "Day 18: Genesis 40-43 | Tuesday Bible Study"
- Body: warm card showing "Your group: [name] — 3 of 5 friends read yesterday"
- Group invite URL in welcome emails instead of generic challenge link
- Join notifications emailed to existing members when someone new joins

### Combined dashboard

`challenge/dashboard.html` is a single dashboard for ALL challenges:
- Magic link auth (email + HMAC token)
- Hash routing: `#july-2026`, `#august-james-2026`, `#obd-first-peter`, etc.
- **One Book Deep is one set of code for two books.** `OBD_BOOKS` in
  `challenge/dashboard.html` holds the per-book wording, plan file, invite path,
  YouVersion key and PDF for James and 1 Peter, and the shared `james*` functions
  read whichever book is active. Anything reworded for James has to be checked
  against 1 Peter. `check_obd_books` fails the build if a book is missing a field.
- Group section moves into the active challenge view via insertBefore
- No-group state shows "Start a group" / "Join by code" options
- Group refreshes after any check-in (July, James, Beatitudes, Proverbs)
- **My Journal** on the 31-day Bible reading challenge (`#julyJournalSection`): every entry
  the reader has written, newest first, each one openable and editable in place. It sits
  inside the main column, not as a sibling of the sidebar, so it stays in the right order
  on a phone.
- **"Coming next" card and Built to Shine line** (Heather, October 25, 2026). A one-line
  Built to Shine strip (`#btsStrip`, links to `/built-to-shine`) sits above every
  dashboard view; its X hides it for 30 days on that device (`bts_strip_dismissed_at`). In the last 7 days of any challenge the reader is in (by their own start
  date and the registry track total), `renderNextChallengeCard()` shows "Coming next: [name]
  starts [date]. Keep your morning rhythm going." with a Save my spot button. The name is the registry's
  `fullName` ("Give Thanks, 30 Days in the Psalms"); give every new challenge one. The challenge
  comes from `/api/next-challenge` (`functions/api/next-challenge.js`): Automatic by
  default, meaning the next registry challenge whose `official` start is today or later, or
  whatever Heather picks under "Up Next on Reader Dashboards" in the admin Challenges area
  (stored in table `site_settings`, key `next_challenge`; a pick reverts to Automatic once
  its start has passed). Hidden if they already have a signup for that challenge, or after
  they tap the X (localStorage `next_ch_dismissed_<id>`, per next challenge). Previews
  (`?preview=1`) do not show either.
- **Give Thanks thankful clouds** (Heather, October 28, 2026). `challenge/js/thanks.js`
  builds the reader's own word cloud (`tkRenderCloud`, `#tkCloud`) from their saved three
  thanks a day, nothing new stored, and puts it at the top of the printed list ("Print or
  save my list"). In a Give Thanks group, a "Share today's thanks in my group's cloud" box
  sits under the three lines, off unless ticked, remembered per day in table
  `gratitude_shares` and as the next day's default in localStorage `tk_share_pref`.
  `/api/thanks-cloud` (`functions/api/thanks-cloud.js`) returns the group cloud: only
  shared days, only group members, only to a member of that group, as words and counts,
  never sentences or names. The skip-word lists in `tkCloudWords()` and the API's
  `wordCounts()` must stay the same.
  The three boxes take their placeholders from the day's prompt (`tkSetPlaceholders`,
  Heather, November 2, 2026): "A, B, and C" prompts give one part per box; "Three ..."
  prompts, or any prompt that does not split into exactly three, number the boxes instead.
- **Group roster is visible before launch too.** The members list used to be hidden during
  the countdown, so tapping the group arrow dropped people straight onto the encouragement
  wall with no way to see who had joined.
- **Completion celebration requires every day.** `maybeShowCompletionCelebration()` returns
  early unless `daysDone` equals the challenge total, and `functions/api/challenge-complete.js`
  counts `DISTINCT day` in `challenge_checkins` server side before sending the finish email.
  If it cannot read the count, it declines to send rather than guessing. Marking only the
  last square used to fire the whole celebration.

### Splitting the challenges apart (agreed September 2026)

The seven Bible plans are one challenge with seven track labels, and the
database keys progress on `challenge`, not on `challenge + track`. So you
cannot read two plans at once, you can only finish the Bible challenge once,
and switching plans carries your ticks across.

Agreed direction: each plan becomes its own challenge id, grouped for display
by a `family` field, added **additively** so nothing migrates and no existing
reader is touched. Registry first, because a new challenge still has to be
registered by hand in a long list of places. The registry exists and the hub
reads from it; everything else still keeps its own copy. The full list, and
which steps are done, is in `docs/challenge-architecture.md`.

**One Book Deep was done this way and it worked.** The note here used to warn
that One Book Deep would inherit the whole problem the moment it held a second
book. It holds a second book now, and it did not, because 1 Peter went in as
its own challenge id (`obd-first-peter`) in the `one-book-deep` family rather
than as a second track on the James challenge. So someone can read James and
1 Peter at the same time, finish each one separately, and neither set of ticks
touches the other. That is the pattern to copy for the seven Bible plans, which
still have the problem.

Full plan, including why not to do it at night: `docs/challenge-architecture.md`.

### The homepage "This Month's Challenge" button

`#monthChallengeBtn` in `index.html` reads `challenge/registry.json` and picks by each
challenge's `official` date (Eastern time): 1st to 15th, this month's challenge ("This
Month's Challenge: Give Thanks"); 16th onward, next month's ("Next Challenge: Give Thanks,
Starts Nov 1", named since October 28, 2026, which replaced a hand-written "Coming
November 1" line that would have gone stale), falling back to
this month's if next month has none; neither, the hub ("Browse the Challenges"). Since November 4,
2026 `functions/index.js` also fills the same button on the server with HTMLRewriter
(`pickButton`, same rules), because tools that do not run scripts (Muse, link previews)
saw the hub link and reported the Give Thanks link missing. Change both together.
**Anything that matters to Heather should be in the page as served, not added only by a
browser script:** her checks often come through Muse, which does not run scripts. Heather asked
for this on September 30, 2026. A new challenge only needs its `official` date and `signupPage`
in the registry.

### Adding a new challenge: the places it has to be listed

ABC shipped with a signup page that worked and nothing else knowing it existed.
Each of these fails silently and separately. The list below is the one that
stops a challenge working, or stops Heather being able to run it;
`docs/challenge-architecture.md` has every place, and which of them the registry
has already absorbed.

1. `functions/api/challenge-signup.js` — three fall-through chains (track, invite
   slug, welcome email). A challenge not named in them is treated as the July Bible
   reading challenge in all three, so people get the wrong email and the wrong track.
   Also `OFFICIAL_STARTS`: a challenge missing from it used to have its start date
   thrown away. Challenges with no launch month now honor the picked date and default
   to tomorrow, so an evergreen challenge is fine left out on purpose.
2. ~~`challenge.html` — the `HUB_CHALLENGES` list~~ **Gone.** The hub now fetches
   `challenge/registry.json` and builds itself from that, grouped by `family`, so
   a challenge in the registry appears on the hub with nothing else to edit. Set
   `evergreen: true` for one with no launch month and it renders in Always Open
   instead of being sorted by month. `check_registry.py` proves the registry and
   the code still agree.
3. ~~The Challenge nav dropdown~~ **Gone as of September 2026.** The nav now
   carries a single "Challenges" link to the hub, on all 104 pages. The hub is
   the only place challenges are listed. This removed the bug that hit three
   separate times: ABC missing from 96 pages, Give Thanks and God With Us
   missing from 30 blog posts, and the blog publisher regenerating the gap on
   every publish. `check_site.py` fails the build if a hardcoded challenge
   list reappears in any nav dropdown.
4. `workers/blog-cron/src/index.js` — the challenge config the daily emails read.
5. `admin-emails.html` (`PLAN_ORDER` + `PLAN_LABELS`) and
   `challenge/email-seed.json`. Miss these and the emails send perfectly to
   readers while Heather has no way to see or edit them. That is exactly what
   happened to 1 Peter. `check_email_editor` now fails the build on it.

Signup pages post the start date as `start_date`. ABC sent `personal_start_date`
and the API silently ignored it.

### Backend pieces

- **D1 database `blog-engagement`** — all tables
- **APIs** in `functions/api/` — challenge-signup, challenge-login, challenge-checkin,
  challenge-journal, group-*, contact, subscribe, stats, etc.
- **Challenge emails**: `workers/blog-cron/src/index.js` sends at 6:05am ET
- **Blog emails**: same worker, 8:05am ET cron — weekly digest on Mondays (daily opt-in available)
- **Inactive readers** (no check-in 7+ days) get weekly summary on Mondays instead of daily emails
- **Magic link token**: HMAC of `email + ":challenge:" + "2026-10-01"` with NOTIFY_SECRET
- **Signup API returns dashboard token** so frontend can call group-create without
  needing the HMAC secret client-side

### Email content is editable in D1

Challenge emails live in `challenge_emails` table. Edit at `/admin-emails.html`.
The cron worker and dashboards read from DB first, fall back to packaged JSON.

**A new challenge's emails do not show up in that editor on their own.** 1 Peter
shipped with 31 working emails and Heather opened the editor to find no 1 Peter
tab at all. Two hand-kept lists caused it, and either one alone was enough:

- `PLAN_ORDER` and `PLAN_LABELS` in `admin-emails.html` — the tabs. A plan
  missing here gets no tab, so there is nothing to click.
- `challenge/email-seed.json` — what the "Load current emails" button imports
  into `challenge_emails`. A plan missing here has nothing to load even if the
  tab exists. Run `python3 scripts/build_email_seed.py` to add any packaged plan
  the seed is missing; it only adds and never touches a plan already in there.
  Pre-launch (drip) emails are not in any packaged file, they live in the `DRIP`
  object in the worker, so those rows go in by hand.

`check_email_editor` in `check_site.py` now fails the build when a plan the
worker reads from D1 is missing from either list.

Only day-keyed email content belongs in that editor. ABC is per-letter, not
per-day, and none of its fields map onto the `challenge_emails` columns, so it
is deliberately left out. The `beatitudes-recruit` tab was removed in September
2026: that campaign's three emails are hardcoded in the worker as
`BEAT_RECRUIT_EMAILS`, keyed by date, and were never read from the table, so the
tab said "No emails in this plan yet" from the day it shipped and kept the
one-time load bar permanently on screen.

**Around the Table's Your Table content is its own pair of plans.** Since
October 1, 2026 the Your Table (individuals) daily questions and challenge are
plan `proverbs-solo` in `challenge_emails` (questions in `prayer_focus`, one per
line; challenge in `focus`; body left empty because the reading, big idea and
body are shared with the family plan), and the Your Table lead-up emails are
plan `proverbs-solo-drip` (days 7, 3 and 2, same numbering as `proverbs-drip`).
Both have tabs in `/admin-emails.html`. The worker, the dashboard
(`provMergeSolo`) and the same-day Day 1 email read them first and fall back to
`challenge/emails-proverbs.json` and the `DRIP` text for anything blank. They
were put in D1 by the one-time task `seedProverbsSoloOnce`.
History: before September 28, 2026 every signup was saved as family, whatever
they picked; on September 30 the Your Table questions were found missing from
every Your Table email because D1 had no columns for them. Readers can switch
Family Table / Your Table themselves from the dashboard (`provSetTrack`), and
Heather can do it from their dashboard link. The "Verses for little ones" field
(`verse_ref`) only started reaching the family emails on October 1, 2026;
`loadPlanEmailMap` did not select it before.

**Around the Table voice (October 1, 2026).** Heather asked for every daily
email to open "Good morning, [first name]." and close "Your friend, Heather"
(added in code, `composeProverbsEmailBody` and the sign-up day email, both
tracks), for contractions where she would naturally use them (applied to the
content by the one-time task `proverbsVoiceOnce`; Scripture quotes inside the
bodies stay word for word), and for the little-ones verses in every family
email. The "Verses for little ones" box (`verse_ref`) was empty for all 31
days live, cause unknown: the seed file always had them. The task filled
them, and the worker, sign-up email and dashboard now fall back to `littles`
in `emails-proverbs.json` if the box is ever empty again. Your Table readers
never see the little-ones line. When writing new email copy for Heather, use
contractions where she would.

**Every new email must be editable in `/admin-emails.html`.** Heather asked for
this on October 1, 2026. When adding an email the worker or an API sends, put
its words in `challenge_emails` (a plan in `PLAN_ORDER`, `PLAN_LABELS` and
`email-seed.json`, read through `loadPlanEmailMap` with the hardcoded text only
as a fallback), not only in code. `check_email_editor` enforces this for
anything read through `loadPlanEmailMap` or `DRIP_PLAN_MAP`. Older emails that
are still hardcoded and not editable: every welcome email (`challenge-signup.js`),
the finish emails (`challenge-complete.js`), the 1/7/30-day follow-ups, the
comeback note, the 10pm first-days reminder, the streak saver, the weekly
catch-up, the Luke lead-up variant (`1-luke`), and the Your Table welcome email.

Seeding a plan changes which source the dashboards read, so check first that the
dashboard does not need a field the table has no column for. 1 Peter's packaged
file carries a `chapters` key; nothing reads it, so seeding loses nothing.

## Scheduled Blog Publishing

MWF at 7am Eastern. `scripts/publish_queue.py` publishes from `content-queue/`.
**Important:** any file in content-queue without a `publish_date` is skipped by
the publish script. `schedule.json` crashed it before that rule existed.

### Heather writes the blog posts. Claude schedules them.

She sends the post, Claude wraps it in the queue format and dates it. Do not
write blog posts for her. If drafting would genuinely help, ask in plain words
first and do not put anything in the queue unless she says yes.

When she sends one, keep her words. Collapse a double space or straighten a
curly apostrophe, and flag anything else rather than fixing it quietly. She
will ask for a check on AI tells; the ones that actually show up are repeated
sentence-starters across consecutive paragraphs, stacked rule-of-three
rhythms, and stock sayings.

**Report every repeated sentence-opener found. Do not judge which ones are
deliberate and leave those out.** Claude has twice argued a run was doing
rhetorical work and should stay, and Heather cut it both times: the triple
"It came from" in Jeremiah 23:18 and the triple "Hoping" in Lamentations
3:25. Her ear is less tolerant of repeated openers than Claude's. Give her
the full list, say which ones look chosen, and let her decide.

Check **paragraph** openers as well as sentence openers. Two paragraphs
opening "Which" in Lamentations 3:25 got past a sentence-level check because
the repeat was not adjacent. Those unintentional connective repeats matter
more than the deliberate ones.

### Dates Heather has reserved

`content-queue/reserved.json` lists date ranges she is keeping for herself.
`scripts/check_site.py` fails the build if a queued post lands on one.

**Christmas week 2026:** her Christmas posts are queued for 21 December (The
Gifts We Don't Notice) and 23 December (Back to the Sheep). She is skipping
Friday 25 December, so that day stays reserved (Heather, December 20, 2026).
The regular walk through the Bible books resumes on 28 December.

The September 19, 2026 reminder to ask about the Christmas posts first is
done: both are scheduled.

### Blog page sorting

Every card in `blog.html` carries `data-date="YYYY-MM-DD"` (the CARD_TEMPLATE in
`publish_queue.py` writes it on new posts). The "All Posts" tab merges every category
into one `#allPostsSection` sorted newest first. The category tabs still filter to
just that category.

Careful editing `blog.html` with regexes: a named group is worth the extra typing.
A positional group once matched the category slug instead of a closing tag and
shredded the markup across every card.

### The blog fallback renderer

`functions/blog/[[path]].js` renders a post from `published.json` when there is no
static HTML file for it yet. The `verse`, `verse_ref`, and `question` fields are
inserted raw, not escaped, so HTML entities like `&mdash;` render as real characters.
A post can be live through this renderer while no file exists in `blog/` — do not
call it unpublished just because the file is missing.

## Book Launch

### There are TWO Built to Shine lists

Easy to mix up, and they live in different tables:

1. **The book page list** — `built-to-shine.html` at `/built-to-shine`, public. Anyone
   can join to hear when the book comes out. Goes through `/api/subscribe` into the
   ordinary `subscribers` table, tagged `source = 'built-to-shine'`. When Heather asks
   about "my Built to Shine list", this is almost always the one she means.
2. **The launch team** — `launch-team.html`, invite-only and noindex. Separate
   `launch_team` table. Much smaller, and she hands the link out personally.

**Preorder link** (added September 2026): `https://a.co/d/078SQHfT`, Heather's Amazon
short link. It appears as a "Preorder on Amazon" button in the hero and bottom section of
`built-to-shine.html` and in the FAQ, always routed through
`/api/track?item=bts-preorder-<spot>&url=...` so clicks land in `favorite_clicks` and
show in the admin. The launch team social posts use **`heatherlynwilson.com/preorder`**
(`functions/preorder.js`), which counts the click as `bts-preorder-link` and 302s to
Amazon. `heatherlynwilson.com/buy` (`functions/buy.js`) is the same link for launch
day and after, counted as `bts-buy-link`. Posts already shared cannot be edited, so if
the buy link changes, change `BOOK_URL` in `preorder.js` (and the book page buttons)
and every shared post follows. Only the LinkedIn post points at the book page.
The Social Posts panel also draws four share graphics on a canvas from the real cover
(preorder square, story, the reader's favorite line, launch day). They are generated
in the browser, so there are no image files; change them in `ltGfxDraw()`.
Below those, **Quote cards from the book**: Heather's share kit (September 2026), ten
quotes, one per lie, plus an announcement card, each with her caption in `LT_BOOK_QUOTES`
/ `LT_ANNOUNCE_CAPTION`. Every quote was checked word for word against the manuscript
text; recheck any new one the same way before adding it. Quote 9 drops the book's opening "And" at Heather's request. Claude appended one line,
"Preorder: heatherlynwilson.com/preorder", to each of her captions (`LT_PRE`).

**`https://a.co/d/00UtGmn6` is the book's all-formats Amazon page** (Kindle, Kindle
Unlimited, paperback, hardcover all on one page, Heather, October 27, 2026), used by the
"Get Built to Shine on Amazon" button on `chapter-one-free.html`. Do not flag it as print-only.

The preorder was the **Kindle edition only** (print came later), and the page
says so on both buttons, the bottom heading and the FAQ. **What readers are saying**
sits right under the hero: add another endorsement as a new `<figure class="bts-endorse">`
inside `.bts-endorse-list`, keeping the reader's wording exactly. **The 10 lies** section
lists the chapter titles, checked against `manuscript.html`; recheck if chapters are
renamed. Both forms (hero and bottom) render their own invisible Turnstile widget at
submit time, so the old shared-token problem is fixed (verified September 30, 2026).
Goodreads: not yet. When Heather sends the book's Goodreads URL, add a "Want to Read on
Goodreads" link near the preorder buttons.

### Built to Shine Launch Team

**Closed November 13, 2026 (Heather): the signup page `launch-team.html` was deleted, with no
replacement page.** `_redirects` sends `/launch-team` to `/built-to-shine`. The `launch_team`
table, `/api/launch-team` and the admin member list stay, so everyone who joined is still there.
The social post that linked to the page was taken out of `FB_BTS`. What follows describes how
it worked while open.

Invite-only signup page at `launch-team.html` (noindex, nofollow).

- Heather shares the link with specific people she wants on the team
- Signups stored in `launch_team` table with `book` column (default: `built-to-shine`)
- Captures: name, email, social handle, why they want in, 3 commitment checkboxes
- Reusable for future books (just change the `book` value in the form)
- Heather gets email notification for each signup
- Admin dashboard shows Launch Team section with member cards

### Launch Team API

`/api/launch-team` — POST: signup; GET with admin key: list all members.
Duplicate check is per-book (same person can join teams for different books).

## Admin Dashboard (HeatherLyn Dashboard)

`admin.html` — beautiful single-page admin dashboard. Auth via admin key in localStorage.

### Sections (scrollable with sticky nav):
1. **Health Check** — green/yellow status bar
2. **Milestone** — celebration banner at 25/50/75/100/150/200/250/500 signups
3. **Summary Cards** — Visitors, Signups, Subscribers, Groups with trend arrows
4. **Insights for Heather** — plain-language bullets computed from data
5. **Challenge Performance** — per-challenge cards with today/total/source/active
6. **Conversion Funnel** — visitors → signups → active → completed with rate
7. **Best Signup Hours** — bar chart by hour with peak highlighted
8. **Mobile vs Desktop** — donut chart with mobile/desktop/tablet split (last 30 days)
9. **Where People Are** — US state tile grid map + state/country lists
10. **Traffic Sources** — horizontal bar chart (Instagram pink, Facebook blue, etc.)
11. **Email Performance** — Brevo open/click/bounce/unsubscribe stats with Day/Week/Month/All filter, daily opens sparkline
12. **Groups** — group cards with members and invite codes
13. **Signups** — searchable, sortable, paginated table with source/group/state columns
14. **Subscribers** — sortable, paginated with resubscribe/remove
15. **Upcoming Content** — queued blog posts with publish dates
16. **Launch Team** — members with social handles and "why" responses
17. **Contact Inquiries** — booking/contact submissions, speaking inquiries highlighted
18. **Manuscript Notes** — launch team reader notes with highlighted passages

### Date filter: Today / 7 Days / 30 Days
### Tables: 25 per page, sortable columns, CSV export, copy emails

### API endpoints used:
- `/api/challenge-admin` — signups, groups, contacts, content queue, page views,
  signup hours, countries, states, signup states
- `/api/stats` — traffic (visitors, views, daily, pages, referrers, countries)
- `/api/subscribers` — email subscriber management
- `/api/challenge-stats` — analytics (active, completed, checkins, streaks)
- `/api/download-leads` — guide downloads
- `/api/launch-team` — launch team members
- `/api/email-stats` — Brevo open/click/bounce stats (Day/Week/Month/All)
- `/api/manuscript-notes` — launch team reader notes + highlights
- `/api/blog-pref` — one-click daily/weekly blog email toggle

There are **63 endpoints** in `functions/api/`, not the nine above. The rest
cover groups, the community feed, reflections, the prayer wall, comments and
hearts, likes, testimonials, votes, memory scores, advent reveals, book orders,
Facebook post management, attribution and tracking. `ls functions/api/` is the
only list that is guaranteed current.

## Deploy Commands

- **Pages:** `git push origin main` then `gh workflow run cloudflare-deploy.yml --ref main`
- **Worker:** `gh workflow run worker-deploy.yml --ref main`
- **D1 query:** `cd C:\Users\Heather && npx wrangler d1 execute blog-engagement --remote --command "SQL"`

## Deploy Gotchas

- Cloudflare Pages auto-deploy from GitHub is BROKEN. Always trigger manually.
- Worker changes need the separate workflow.
- The Edit tool has corrupted straight quotes into curly quotes in inline JS before.
  After editing dashboard JS, extract the script block and run `node --check` on it.
- `publish_queue.py` skips `schedule.json` in content-queue (was crashing on it).
- D1 crashes on `undefined` in .bind() — always use `|| ""` or `|| null` fallbacks.
- **Challenge email content lives in D1, not the packaged JSON.** `challenge/emails-*.json`
  is only the fallback used when the `challenge_emails` table has no rows for that plan.
  Editing the JSON alone changes nothing live. Check what is really being served with
  `read-api.yml` against `api/plan-emails?plan=<plan>`.
- **Editing email content without the admin key:** `/api/admin-emails` needs `ADMIN_KEY`,
  which Claude does not have. The way in is a one-time task in the cron worker (marker row
  in `apology_log`, same pattern as every other one-time task) that UPDATEs
  `challenge_emails`. Write only the columns you mean to change — never the whole row —
  so hand edits Heather is making at the same time are not clobbered. Runs on the next
  cron tick, not instantly.
- Preview mode (`?preview=1`) and the live dashboard are separate code paths. A bug fixed
  in one is not fixed in the other. Both should read content through `loadPlanContent()`.
- Long-running Playwright runs in this sandbox often time out. Abort non-localhost
  requests, avoid `await` inside `page.evaluate`, and give the script a hard `process.exit`.
- **Use `git merge origin/main`, never `git pull --rebase`.** The working branch carries
  merge commits, so a rebase tries to replay hundreds of commits and buries you in
  add/add conflicts.
- Claude cannot reach heatherlynwilson.com from this sandbox. To see what the live site
  is serving, run the `read-api.yml` workflow (any public path from the site root, with an
  optional grep) or `read-diag.yml` for the `diag_log` rows the worker writes via
  `diagPut()`. Worker one-time tasks report their results there.

## What's Done

- [x] Full website (home, about, books, speaking, blog, contact, projects, booking)
- [x] 78 blog posts live, 39 more queued, MWF auto-publishing
- [x] 9 Bible challenges with signups, dashboards, daily emails, journals (Beginnings: Genesis added September 2026, launches January 2027)
- [x] One Book Deep holds two books (James, and 1 Peter as its own challenge id)
- [x] 1 Peter emails editable in the admin email editor, with a guard so the
      ninth challenge cannot ship invisible the same way
- [x] "Do it with Friends" group system (create, join, invite, wall, streak, share card)
- [x] Group-created welcome email with share link, code, and invite checklist
- [x] Facebook Meta Pixel with conversion events
- [x] HeatherLyn Dashboard (admin) with full analytics
- [x] Launch team signup page for Built to Shine
- [x] Source tracking (Instagram/Facebook/Direct/etc.)
- [x] State/region tracking with tile map
- [x] Mobile vs desktop tracking (donut chart in admin)
- [x] Email performance tracking (Brevo API: opens, clicks, bounces, unsubscribes)
- [x] Contact form submissions tracked in admin
- [x] Content queue visible in admin
- [x] Post-challenge follow-up emails (7 days + 30 days after completion)
- [x] Pre-launch drip emails with track-specific variants (e.g. Luke vs four-gospels)
- [x] Advent scratch-off calendar with track-specific missions (Luke vs four-gospels)
- [x] Manuscript reader at `/manuscript` (password-protected, chapter nav, highlights + notes)
- [x] Weekly blog digest (default) with daily opt-in
- [x] Inactive reader weekly summaries (no check-in 7+ days → Monday recap)
- [x] Heather's digest switched to weekly (Mondays)
- [x] Beatitudes visual memory cards (dashboard, countdown screen, daily email, printable, PDF)
- [x] Translation switcher on both the countdown and live Beatitudes dashboard
- [x] My Journal view/edit on the 31-day Bible reading challenge
- [x] Completion celebration and finish email gated on all days being marked
- [x] Public Built to Shine book page with its own email list
- [x] Blog "All Posts" tab shows every category, newest first
- [x] Read-only diagnostic workflows (`read-diag.yml`, `read-api.yml`) so Claude can see
      what the live site is actually serving

## What's Still To Do (priority order)

### 1. Book Launch Preparation
- [ ] Goodreads "Want to Read" link on `built-to-shine.html` once Heather sends the URL
- [ ] QR code generator for speaking events (trackable per-event URLs)

### 2. Site Polish
- [ ] Confirm which books sell direct vs Amazon
- [ ] YouTube URL for social links
- Old WordPress site (d9b.09a.myftpupload.com) — paid through 3 years, will not renew. Turn off auto-renew.

### 3. Future Features (when ready)
- [ ] Public groups (browse and join open groups for people without a friend circle)
- [ ] Server-side profile photos for group avatars (currently initials only)
- [ ] More than one group per challenge for one reader (asked for by Jan Wishau, October 2026;
  Heather chose to hold off until more group leaders ask). The data already allows it and the
  dashboard has a group switcher; missing are a "Start another group" button and a daily-email
  line per group (the worker picks one group with `LIMIT 1`). Rule if built: every group a
  reader is in for one challenge must share their start date, because joining a group
  currently moves the reader's start date to the group creator's without telling them.
- [ ] The ABC signup counter on `challenge-abc.html` never appears. It fetches
  `/api/challenge-admin`, which needs the admin key, so it 401s and hides itself.
  Other challenge pages read the count off the signup response instead, which means
  a first-time visitor never sees it there either. A small public count endpoint
  would make the social proof work on every challenge page.

## Manuscript Reader

`manuscript.html` — password-protected book reader for the Built to Shine launch team.

- **Password:** `Ilovetoread` (SHA-256 hashed client-side)
- **Features:** chapter sidebar, remembers reading position, font size controls, progress bar
- **Highlights:** select text → tap Highlight → add optional note. Gold marks with pencil icon.
- **Notes:** per-chapter textarea at bottom, saves to server via `/api/manuscript-notes`
- **Admin view:** Manuscript Notes section in admin dashboard shows highlighted passages + reader notes
- **Mark all as complete (December 15, 2026).** Each reader's card in Manuscript Notes has a
  "Mark all as complete (N)" box. After a confirm it marks every open note from that reader, for
  the book being shown, as reviewed in one PUT `{ ids, reviewed: true }` to `/api/manuscript-notes`.
- **Content:** static snapshot from Google Drive. Must manually rebuild if manuscript changes.
- noindex/nofollow, not linked from anywhere
- **Launch Team tab** (added September 2026): two sidebar entries after A Commissioning,
  "Share Your Words" (name, email, credit line, quote, photo, video testimonials with
  prompts, and a required permission checkbox) and "Social Posts & Hashtag" (#BuiltToShine,
  copyable DRAFT posts in `LT_POSTS` for Heather to edit). The panels sit **outside
  `<main>`** so `convert_manuscript.js` never wipes them, and are not `.chapter` elements,
  so chapter numbering and highlights are untouched. APIs: `/api/launch-kit` (details,
  quote, permission, photo stored resized in D1) and `/api/launch-kit-video` (videos,
  uploaded in 10MB pieces via R2 multipart). Admin: "Launch Team Quotes, Photos & Videos"
  in the Book Launch area. The permission wording is saved on each row with its date.
- **Reading progress** (added September 29, 2026): the last script block in
  `manuscript.html` sends heartbeats to `/api/manuscript-progress` (table
  `manuscript_readers`, one row per reader device rid): current and furthest section,
  active reading seconds (counted only while the tab is visible and the reader has
  scrolled or tapped in the last 90 seconds, capped at 180 per heartbeat), seconds per
  chapter, and whether they opened the Launch Team tab. Each heartbeat also lands in
  `manuscript_sittings`: a gap over 30 minutes starts a new sitting, so the admin shows a
  reading log per reader (start, stop, active time, chapters in order). Admin: "Who's Reading the
  Manuscript" in the Book Launch area. Heather chose not to show a note about this on the
  password screen. Nothing before September 29 was recorded.
- **Videos need an R2 bucket bound to the Pages project as `LAUNCH_MEDIA`.** Without it,
  quotes and photos still work and the page says video uploads open soon.
- **Rebuild from Heather's HTML export with `python3 scripts/convert_manuscript_html.py
  <file.html>`** (added September 2026, when she sent the manuscript as a web page file).
  It keeps bold, italics, line breaks and lists, keeps the title, subtitle, editor credit
  and the NLT/NIV Scripture permission notices as a small front page after the dedication
  (`.r-front`, Heather wanted the notices in the reader, October 1 2026), drops print-only
  pieces (table of contents, the BUILT TO SHINE header repeated before chapters), rewrites only `<main>`, and refuses to write if the chapters do not come out
  as front, ch1-ch10, commissioning. After running it: word-diff the new `<main>` against
  the source (only print furniture and the repeated "The Lie of..." under each contributor
  heading should differ) and recheck every quote card in `LT_BOOK_QUOTES` against the new
  text. Formatting fixes belong in the script, not the generated HTML.
  `scripts/convert_manuscript.js` is the older converter for a Google Drive JSON export; it
  loses bold and italics.
- Paragraph numbers were removed, so the notes hint at the bottom of each chapter asks for
  an overall thought on the chapter rather than a paragraph reference.
- **More than one book (October 16, 2026).** Heather's next book, **Guided**, gets its own
  reader at its own URL, same password (`Ilovetoread`), shared only with individual readers.
  `manuscript_notes_v2` and `manuscript_readers` carry a `book` column (`built-to-shine` or
  `guided`; missing or unknown means `built-to-shine`, so the existing page needed no change
  and every old row is Built to Shine). `BOOKS` in `manuscript-notes.js` and
  `manuscript-progress.js` lists the books. The admin has a "Showing book:" switch
  (`MS_BOOKS`, `setMsBook`) at the top of the Book Launch area. It filters Who's
  Reading and Manuscript Notes, and hides the Built to Shine-only sections (Launch
  Team, Book Orders, Launch Team Quotes/Photos/Videos, each marked
  `data-only-book="built-to-shine"`) when Guided is picked (Heather, October 18, 2026). A second
  book's page must send `book` on every notes/progress call and use its own localStorage
  prefix (not `bts_`), so reader ids, highlights and positions never cross between books.
  The launch kit (`launch-kit.js`) stays Built to Shine only.
- **Guided reader: `guided.html`, live at `/guided` (October 16, 2026).** Heather's novel
  (28 chapters: she merged 8 and 9 on October 16, split 22 and later 25 in two on October 17; about 65,000 words; Google Doc "Guided Gem", id
  `1mngFhLaBLG9mKgw0YPlLSyDgqEObljnMFVMTQ6M0IiE`). **Never edit guided.html by hand.** It
  is generated by `scripts/build_guided.py` from `manuscript.html` (the reader shell) plus
  the doc's HTML export (Drive export as `text/html`). To update the book:
  `python3 -I scripts/build_guided.py <export.html>`; after any fix to the Built to Shine
  reader: `python3 -I scripts/build_guided.py --keep-book`, so both readers stay the same.
  The script drops the Launch Team tab, moves every localStorage key to `gd_`, labels every
  notes/progress call `book:'guided'`, keeps the doc's italics, bold, red countdown
  markers (`.g-red`), turns her dash-line scene breaks ("—--------") into the ✦✦✦ divider
  (Heather, October 16), and the two handwriting fonts for journal entries (Caveat ->
  `.g-hand-a`, Indie Flower -> `.g-hand-b`), and refuses to write if a single word differs
  from the doc. Code in `manuscript.html` that touches the Launch Team must check it exists
  first (`typeof showLaunch==='function'`), because guided.html has none.
- **Guided: do not flag these again (Heather's standing decisions).** The journal entry
  starting "Dad called three times while I was driving" appears in both Chapter 4 and
  Chapter 5 on purpose: Mara reads the start of it in Chapter 4, is interrupted, and
  re-reads it from the beginning in Chapter 5, where it continues (Heather, October 17,
  2026). Leave both copies exactly as they are in the doc.
  Also on purpose: "The Guide forgot to wake people up today." and "The Guide failed to
  wake people up today." both stay in Chapter 16 (Heather, October 17, 2026).
- **Guided chapter renumbering (October 20, 2026).** Heather split the book into 42
  chapters. Notes are saved against a chapter id (`ch12`), so every merge or split
  shifts them. The one-time task `remapGuidedNotesOnce`
  (`workers/blog-cron/src/guided-notes-remap-2026-10-20.js`) moved every Guided note saved
  before 11:49 UTC that day: by its highlighted text found in the live page, or else by the
  chapter layout live when it was written. Old values are in `guided_notes_remap_backup`.
  The reader also runs `hlRelocateAll()` on load, which moves a reader's own saved
  highlights to whichever chapter now holds the words. If Heather re-splits chapters
  again, the same thing has to be done again with a new layout map. Reading-time per
  chapter in `manuscript_readers` was not remapped. A second pass (`rematchGuidedHighlightsOnce`) re-matched highlights after six
  breaks moved, and a third (`rematchGuidedLooseOnce`) places highlights on passages Heather
  has since rewritten by matching most of their words (four-word pieces, at least half).
- **Guided v12 and v13 from an EPUB (December 13, 2026).** v13 (`Guided_v13.epub`, same day, about 63,100 words) kept the same 41 chapters, so no reading spots moved again. v14 (`Guided_v14.epub`, same day) kept them too. v16 (`Guided_v16.epub`, same day, about 63,000 words) kept them too; it opens most chapters with a countdown line ("GUIDE30: N DAYS UNTIL CONNECTION DAY."), which `build_guided.py` styles as an `h3.r-sub` subheading when it is a chapter's first paragraph, like the old day markers it replaced. v17 (`Guided_v17.epub`, same day) kept the same 41 chapters with one small wording change in Chapter 7. v19 (`Guided_v19.epub`, same day) kept them too, with edits in chapters 6, 8, 12, 21 and 37 to 41. v23 (`Guided_v23.epub`, December 14) kept them too, with small edits through the book. v24 (`Guided_v24.epub`, same day) kept them too, with small edits in chapters 8, 21 and 39. v28 (`Guided_v28.epub`, same day) kept them too, with tightening in chapters 18 to 27. v30 (`Guided_v30.epub`, same day) kept 41 chapters but moved the 27/28 break: the rehearsal-room talk with Lila now opens Chapter 28 after a new "GUIDE30: 2 DAYS" line. v33 (`Guided_v33.epub`, December 15) has 39 chapters: old 37+38 became 37, old 39+40 became 38, old 41 became 39 (new ending set up for book 2). `build_guided.py` now keeps a LAYOUTS list and moves a browser's saved spot (gd_chapter) through every layout after the one it was saved under (gd_layout, now `v33-39ch`). v36 (December 15) kept the same 39 chapters and breaks, with edits in chapters 8, 12, 13, 19, 20, 22, 24 and 26 to 39. Heather sent it as a Markdown text export (`Guided-v36.epub.txt`: `# Chapter N` headings, `*em*`, `**strong**`), not an EPUB, so it was turned into a stand-in EPUB first: paragraphs whose words matched v33 kept v33's HTML (handwriting spans, italics), changed ones were converted from the Markdown, then `build_guided.py` ran as usual. No LAYOUTS entry was needed. v40 (`Guided_v40.epub`, December 15, 58,379 words, a real EPUB again) kept the same 39 chapters and breaks, with edits through the book; no LAYOUTS entry needed. v42 (`Guided_v42.epub`, same day, 58,333 words) kept them too, with small edits in chapters 1 to 3, 9, 21, 29, 32, 34, 35, 37 and 39. v43 (`Guided_v43.epub`, same day, 58,369 words) kept them too, with edits in 19 chapters (Lila's fall lines, matched quote marks in chapters 1 to 9, plainer words). v44 (`Guided_v44.epub`, December 16, 58,306 words) kept them too, with edits in chapters 4, 5, 7, 9 and 10. v48 (`Guided_v48_EPUB.epub`, same day, 58,103 words, the proofreader version) kept them too, with edits in 30 chapters. v49 (`Guided_v49_EPUB.epub`, same day, 58,104 words) kept them too, with fixes in chapters 3, 20, 21, 24 and 39. v51 (`Guided_v51.epub`, same day, 57,993 words, the proofreader send version) kept them too, with edits in 13 chapters. v53 (`Guided_v53.epub`, same day, 57,979 words, the final proofreader send version) kept them too, with edits in chapters 4, 13, 17, 19, 21, 22, 24 and 39. v59 (`Guided_v59.epub`, same day, 58,078 words) kept them too, with edits in chapters 2, 4, 10, 13, 22, 24, 36 and 38. v60 (`Guided_v60.epub`, same day, 58,075 words, the proofreader send version) kept them too, with edits in chapters 36 and 38. v62 (`Guided v62 EPUB.epub`, same day, 56,840 words) kept them too, with chapters 18 to 27 trimmed. v70 (`Guided_v70.epub`, same day, 54,965 words) kept them too: chapters 18 to 27 are Heather's own hand cut, plus small fixes elsewhere. v71 (`Guided_v71.epub`, same day, 54,973 words) kept them too, with small edits in chapters 15, 16, 22, 32 and 38. v73 (`Guided_v73_EPUB.epub`, Dec 17, 55,102 words; v72 never went in) kept them too, with clearer Guide wording in chapters 1 to 3, a rewritten blackout in chapter 16 and small edits in 11 to 13. v75 (`Guided_v75_EPUB.epub`, same day, 55,097 words; v74 never went in) kept them too, with small fixes in chapters 11 and 16. v78 (`Guided_v78_EPUB.epub`, Dec 17, 55,175 words) kept the same chapter starts; the Guide30 pep rally moved from the start of chapter 29 to the end of chapter 2, with small edits in 10 and 30. v80 (`Guided_v80_EPUB.epub`, same night, 55,187 words) replaced it minutes later with small fixes in chapters 2 and 29 and two new Dr. Voss lines in 39. v82 (Dec 18, 55,018 words) came as Muse's markdown text export, not an EPUB: it was turned into an EPUB by matching each paragraph to v80's EPUB, so the journal handwriting carried over, then built as usual. It cut most "immediately", "for a second" and "stared at" beats, named Grandma Vale in chapter 5 and fixed small slips across the book; chapter starts are unchanged. v83 (`Guided_v83.epub`, same day, 54,918 words, a real EPUB again) kept the same chapter starts, with small cuts in chapters 9 to 14, 21, 22 and 29 and one paragraph split in 37. v84 (same day, 54,850 words) came as a markdown text export again and was converted against v83's EPUB the same way; it kept the same chapter starts, with small trims in chapters 8, 13 to 15, 27 and 28 and a new "omw" text in 27. v100 (`Guided_v100.epub`, same day, 54,703 words; v85 to v99 never went in) kept the same chapter starts, with trims in chapters 30 to 39 and a new ending to the shop scene in 38 and 39. Since v100 the reader also tells test readers how to leave notes (`build_guided.py` step 4c, Dec 18): a line under the Read button on the password screen (`GATE_HINT`), and a "How to leave Heather a note" card at the top of the reader that shows on each device until they tap Got it (`NOTES_TIP_JS`, saved as `gd_notes_tip`). `--keep-book` no longer works because the cover is already inside Chapter 1, so rebuild from the last EPUB instead. The password screen also has an optional email field (step 4d, Dec 18): "Want to hear when Guided comes out? Leave your email (optional)." with "Under 13? Use a parent's email." under it. Sign-in works with it blank. It is kept on the device as `gd_email`, sent with the reading heartbeat to `/api/manuscript-progress` (new `email` column on `manuscript_readers`, only overwritten by a non-empty value), and shown under the reader's name in admin, Who's Reading the Manuscript. The reader shows the book cover (`images/guided-cover.jpg` and `guided-cover-small.jpg`, from Heather's `guided-cover.png`, Dec 16) above the title on the password screen and at the top of Chapter 1; `build_guided.py` adds both (step 4b), inside Chapter 1 rather than as its own page so chapter numbers, saved spots and notes stay put. Server notes and progress (manuscript_notes_v2, manuscript_readers) were NOT moved for v12 or v33; Heather said not yet on Dec 14, so notes saved in old chapters 38 to 41 point at the wrong chapter or one that no longer exists. Heather sent v12 as `Guided_v12.epub`
  (41 chapters, about 63,600 words; old Chapters 24 and 25 are now Chapter 24, so old 25-42
  are now 24-41; the 11/12, 28/29 and 30/31 breaks also moved a few paragraphs). Build from
  an EPUB with `python3 -I scripts/build_guided.py <file>.epub`. The EPUB has only `<p>`
  lines (no subheadings, colors, centering or scene-break rules) and marks journal entries
  with span classes `mara` (Caveat, `.g-hand-a`) and `mom` (Indie Flower, `.g-hand-b`). The
  script keeps the old look (subheading, red, centered) for any line whose words are
  unchanged, reading it from the guided.html being replaced, and checks every word against
  the EPUB. v12 has no scene breaks at all (the four ✦✦✦ dividers and two "* * *" lines are
  gone in her file). Reading spots: `LAYOUT`/`LAYOUT_MOVE_FROM` in the script move a saved
  `gd_chapter` at old Chapter 25 or later back one, once per browser (`gd_layout`). Server
  notes (`manuscript_notes_v2`) and reader progress (`manuscript_readers`) saved before v12
  went live (2026-12-13 14:11:20 UTC) have NOT been moved yet: a note left on old Chapter 25
  or later shows one chapter late until a one-time remap runs (waiting on Heather's OK).

## Social Auto-Posting

All social posts run in the cron worker. Blog, promo, and gift posts cross-post to all three platforms.

**Add to Cart Saturday posts (fixed December 5, 2026).** Rows in `gift_posts` post when
`scheduled_date` equals today's Eastern date and the slot matches, at 8:23am and 7:45pm
Eastern; the worker checks Eastern time, and hours 0 and 13 UTC were added to the shared
cron for the winter times. Before this they were fixed UTC times, so from November 1 they
went out an hour early. The admin used to build each Saturday from the clock time through
`toISOString()`, which turned every Saturday into Sunday after 7pm Eastern; it now uses
plain date arithmetic (`giftAddDays`), labels show the real weekday, and `/api/gift-posts`
refuses a non-Saturday date. `/api/diag` key `gift posts` lists the stored dates and
whether each posted.

**Every scheduled send keeps its Eastern time all year (December 5, 2026).** The Eastern
column in the table above is the truth now; the cron hours are UTC. Each slot fires at its
summer and its winter UTC hour, and the worker checks Eastern time with `etParts()` so only
one of the two does anything. Before this, every send ran an hour early from November to
March (challenge emails 5:05am, blog email 7:05am). Changing a cron string means changing
the matching `event.cron` check in `src/index.js` too.

**The Thursday/Sunday 6:05pm promo did not post from August to December 5, 2026**:
the Beatitudes recruitment branch (`beatEveningEmail`) caught that minute first. The diag
confirmed it (promo dates since October 3 were only Tuesdays and Saturdays). Heather asked
for it back on December 5; it now runs inside that branch. `/api/diag` key `promo dates`
lists the days the promo actually posted.

### Facebook
- Page ID: 1522539041374773, via Graph API
- Token: `FB_PAGE_TOKEN` worker secret
- **TOKEN EXPIRES ~November 27, 2026** — renew every 60 days
- To renew: Graph API Explorer (developers.facebook.com/tools/explorer/) → HeatherLynWilson app
  → select HeatherlynWilson page → add `pages_manage_posts` + `pages_read_engagement` permissions
  → Generate Access Token → exchange for long-lived token via the `/oauth/access_token` endpoint
  → store with `npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron`
- Meta App ID: 4394729444102718 (keep in Development mode, no need for Live)

### X (Twitter)
- Uses OAuth 1.0a request signing (built into the worker, no library)
- Secrets: `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`
- Keys do NOT expire (set-it-and-forget-it)
- Posts trimmed to 280 chars automatically (links count as 23 chars)
- Developer portal: developer.x.com → HeatherLynWilson app
- If posting fails with permissions error: confirm app is set to Read and write,
  then regenerate Access Token and Secret

### LinkedIn
- Uses Community Management API (REST Posts endpoint)
- **LinkedIn-Version header must be an active YYYYMM version (LinkedIn sunsets
  versions after ~1 year).** Currently 202606 in the worker. A 426
  NONEXISTENT_VERSION error means bump it to a recent month.
- Secrets: `LINKEDIN_ACCESS_TOKEN`, `LINKEDIN_PERSON_ID`
- Person ID secret is only a FALLBACK: the worker asks /v2/userinfo who the
  token belongs to and posts as that member (the hand-copied profile ID
  `ACoAAAzHQt4B...` was the wrong kind of ID and caused bare 403s)
- **TOKEN EXPIRES ~October 13, 2026** — renew every 60 days
- To renew: LinkedIn Developer Portal → HeatherLynWilson app → Auth tab
  → generate new token with `w_member_social` scope
  → store with `npx wrangler secret put LINKEDIN_ACCESS_TOKEN --name blog-publish-cron`
- LinkedIn Developer app also has "Sign In with LinkedIn using OpenID Connect" product enabled

## Email Volume Management

Brevo plan: 10K emails/month. Key volume controls:

- **Blog:** weekly digest on Mondays (default). Daily opt-in via `/api/blog-pref?mode=daily`.
- **Inactive challenge readers:** no check-in for 7+ days → weekly Monday summary instead of daily.
  Daily emails resume automatically when they check in again. First 7 days always daily.
- **Heather's digest:** weekly on Mondays (was daily).
- **Preference page:** `/api/unsubscribe` shows blog (daily/weekly toggle), per-challenge toggles,
  group notification toggle. All in one page.
- **email_prefs table columns:** challenge_optout, group_optout, blog_daily

## Brevo list sync (October 13, 2026)

`workers/blog-cron/src/brevo-sync.js` keeps the Brevo list **"Website Subscribers -
Challenges and Blog"** in step with the site, at most every 20 minutes, from the
end of `scheduled()`. Heather first filled the list by hand (Muse imported 880 from
the admin export on October 13); this replaced that monthly chore.

- On the list: everyone in `challenge_signups` or `subscribers`. Off the list: turned off
  **Announcements and news** on the email settings page (`email_prefs.announce_optout`,
  added October 13, 2026), turned off **every** email they were getting (no blog and every
  challenge they are in muted), or on Brevo's block list. Turning off **one** kind (the
  blog, or one challenge) keeps them on the list and takes only that label off (Heather,
  October 13: that is not opting out of everything). Note the settings page marks a
  challenge-only reader as blog-unsubscribed whenever they save it, so blog-unsubscribed
  alone must never mean "off".
- `PREFS_URL` on each contact is their own settings link, same token as every email's
  unsubscribe link, for the footer of Brevo emails (`{{ contact.PREFS_URL }}`).
- Labels on each contact: `FIRSTNAME`, `PREFS_URL`, `BLOG_SUBSCRIBER`, `BOOK_LIST` (Built to Shine
  list), `CHALLENGES` (readable names) and one yes/no per challenge (`CH_...`). A new
  challenge must go in `BREVO_CHALLENGES`; `check_site.py` fails the build otherwise.
- Never sends `emailBlacklisted`, so it cannot un-block anyone. Only removes people
  the site database says opted out, so contacts Heather adds by hand are left alone.
- Finds the list by its exact name. **If Heather renames the list in Brevo, the sync
  stops** and `/api/diag` says "list not found".
- Progress in `/api/diag` as `brevo sync` and `brevo sync reasons` (counts only).
  State in tables `brevo_sync` (one row per address) and `brevo_sync_state`.
- One way only: someone who unsubscribes from a Brevo campaign is unsubscribed in
  Brevo, but the site does not learn of it.

## Site Overview for ChatGPT

`SITE-OVERVIEW.md` in the repo root is a plain-language inventory of everything
built on the site. Heather pastes it into ChatGPT for branding and content
work. **Update it whenever a notable feature ships** so her ChatGPT context
stays accurate. No secrets or credentials in that file, ever - it is public.

## Heather's Preferences (always follow)

- **Tell her 100% the truth, always.** See the rule at the top of this file. It
  outranks everything below.
- **Always deploy to main** after working on code
- **Separate code blocks per command** (don't combine multiple deploy commands in one box)
- **Call her Heather**
- **Plain sturdy writing**, no AI-sounding prose
- **Minimize em dashes** (avoid in prose, occasional use like subject lines is fine)
- **Honest estimates** over optimistic ones
- Heather is not a developer — explain things clearly, not in jargon
- **Prefer robust/scalable architecture** over simple/fast options
- **Auto-commit and push** changes to main without asking
- **Sense-check anything Heather hands over from Muse** (her ChatGPT assistant) before
  building it (Heather, October 27, 2026). Make sure it fits who she is and what the site
  actually does: real URLs, real links, the right edition of the book, how the page is
  built. Build what she asked for, and flag anything that does not fit, plainly, so she
  can decide.
- **She writes the blog posts, Claude schedules them.** Never write one for
  her unless she asks. Christmas 2026 posts are already
  scheduled (see Scheduled Blog Publishing)
