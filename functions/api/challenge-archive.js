// /api/challenge-archive
//
// Lets a reader set a challenge aside without losing anything, and start it
// again later on a date they pick (Heather, December 13, 2026).
//
// GET  ?email&token                  every archived challenge and past attempt,
//                                    with the notes written in each
// POST {action: "archive", challenge}
//      Marks the challenge archived. Nothing is deleted or moved: check-ins,
//      notes and the signup stay exactly where they are. The cron worker reads
//      challenge_archives and sends no emails for an archived challenge.
// POST {action: "pickup", challenge, start_date}
//      Picks up where they left off. The day after the last day they checked
//      off falls on the date they picked, by moving personal_start_date back.
//      Their check-ins and notes stay in place and count.
// POST {action: "fresh", challenge, start_date}
//      Starts again on Day 1 on the date they picked. The old check-ins and
//      notes are copied into the challenge_archive_* tables under this
//      archive's id, so they stay readable as a past attempt, then cleared
//      from the live tables so the new round starts clean.
//
// Table challenge_archives, one row per time a challenge was set aside:
//   state 'archived'  set aside now; live data still in the normal tables
//   state 'resumed'   picked back up where they left off. Until resume_on
//                     arrives (when it is a later day than Day 1) it is still
//                     treated as archived: no emails, archive screen.
//   state 'past'      started fresh; the old round is in challenge_archive_*
//   state 'left'      they left the challenge or rejoined it from scratch

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function verifyToken(email, token, secret) {
  const expected = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
  const legacyExpected = await hmacHex(secret, email + ":challenge:2026-10-01");
  return token === expected || token === legacyExpected;
}

// Fallback lengths if the registry cannot be read. The registry is the source
// of truth; these only matter if fetching it fails.
const FALLBACK_TOTALS = {
  "july-2026": 31, "august-james-2026": 31, "obd-first-peter": 28,
  "september-beatitudes-2026": 30, "october-proverbs-2026": 31,
  "november-thanks-2026": 30, "december-gospels-2026": 31,
  "abc-memory-2027": 56, "beginnings-genesis": 31,
};
const FALLBACK_OFFICIAL = {
  "july-2026": "2026-07-01", "august-james-2026": "2026-08-01", "obd-first-peter": "2027-02-01",
  "september-beatitudes-2026": "2026-09-01", "october-proverbs-2026": "2026-10-01",
  "november-thanks-2026": "2026-11-01", "december-gospels-2026": "2026-12-01",
  "beginnings-genesis": "2027-01-01",
};

async function loadRegistry(context) {
  try {
    const url = new URL("/challenge/registry.json", context.request.url);
    const r = context.env.ASSETS ? await context.env.ASSETS.fetch(url) : await fetch(url);
    if (r.ok) return await r.json();
  } catch (e) {}
  return null;
}

function planTotal(registry, challenge, track) {
  try {
    const entry = (registry.challenges || []).find(c => c.id === challenge);
    if (entry) {
      const t = (entry.tracks || []).find(x => x.id === track) ||
                (entry.tracks || []).find(x => x.default) || (entry.tracks || [])[0];
      if (t && t.total) return t.total;
    }
  } catch (e) {}
  if (String(track || "").endsWith("-90")) return 90;
  return FALLBACK_TOTALS[challenge] || 31;
}

function officialStart(registry, challenge) {
  try {
    const entry = (registry.challenges || []).find(c => c.id === challenge);
    if (entry && entry.official) return entry.official;
  } catch (e) {}
  return FALLBACK_OFFICIAL[challenge] || null;
}

function easternToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function addDays(iso, n) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayOf(startIso, todayIso) {
  if (!startIso) return 0;
  const diff = Math.round((new Date(todayIso + "T12:00:00Z") - new Date(startIso + "T12:00:00Z")) / 86400000);
  return diff < 0 ? 0 : diff + 1;
}

async function ensureTables(db) {
  const stmts = [
    `CREATE TABLE IF NOT EXISTS challenge_archives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      challenge TEXT NOT NULL,
      track TEXT DEFAULT '',
      start_date TEXT,
      archived_on TEXT,
      day_reached INTEGER DEFAULT 0,
      last_day INTEGER DEFAULT 0,
      days_done INTEGER DEFAULT 0,
      total INTEGER DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'archived',
      restarted_at TEXT,
      resume_on TEXT,
      resume_day INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_ch_archives_email ON challenge_archives(email, challenge, state)`,
    `CREATE TABLE IF NOT EXISTS challenge_archive_journal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      archive_id INTEGER NOT NULL,
      day INTEGER NOT NULL,
      stood_out TEXT DEFAULT '',
      god_speaking TEXT DEFAULT '',
      prayer TEXT DEFAULT '',
      yesterday_reflection TEXT DEFAULT '',
      read_confirmed INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS challenge_archive_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      archive_id INTEGER NOT NULL,
      day INTEGER NOT NULL,
      checked_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS challenge_archive_subcheckins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      archive_id INTEGER NOT NULL,
      day INTEGER NOT NULL,
      item_index INTEGER NOT NULL,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS challenge_archive_abc (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      archive_id INTEGER NOT NULL,
      letter TEXT,
      status INTEGER,
      flagged INTEGER,
      last_practiced_at TEXT
    )`,
  ];
  for (const s of stmts) await db.prepare(s).run();
}

async function first(db, sql, ...args) {
  try { return await db.prepare(sql).bind(...args).first(); } catch (e) { return null; }
}
async function all(db, sql, ...args) {
  try { const r = await db.prepare(sql).bind(...args).all(); return r.results || []; } catch (e) { return []; }
}

// Where a reader stands in one challenge right now.
async function progressFor(db, email, challenge) {
  if (challenge === "abc-memory-2027") {
    const r = await first(db, "SELECT COUNT(*) AS n FROM abc_progress WHERE email = ? AND status >= 2", email);
    return { daysDone: (r && r.n) || 0, lastDay: 0 };
  }
  const r = await first(db,
    "SELECT COUNT(DISTINCT day) AS n, MAX(day) AS last FROM challenge_checkins WHERE email = ? AND challenge = ?",
    email, challenge);
  return { daysDone: (r && r.n) || 0, lastDay: (r && r.last) || 0 };
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  const token = url.searchParams.get("token") || "";
  const secret = context.env.NOTIFY_SECRET || "challenge-secret";
  if (!email || !token || !await verifyToken(email, token, secret)) {
    return json({ error: "Unauthorized" }, 403);
  }
  const db = context.env.DB;
  await ensureTables(db);

  const rows = await all(db,
    "SELECT id, challenge, track, start_date, archived_on, day_reached, last_day, days_done, total, state, restarted_at, resume_on " +
    "FROM challenge_archives WHERE email = ? AND (state IN ('archived', 'past') OR (state = 'resumed' AND resume_day > 1 AND resume_on > ?)) ORDER BY id DESC", email, easternToday());

  const out = [];
  for (const r of rows) {
    let notes;
    if (r.state !== "past") {
      // Still in the live tables: nothing was moved when it was archived.
      notes = await all(db,
        "SELECT day, stood_out, god_speaking, prayer, yesterday_reflection, updated_at FROM challenge_journal WHERE email = ? AND challenge = ? ORDER BY day",
        email, r.challenge);
    } else {
      notes = await all(db,
        "SELECT day, stood_out, god_speaking, prayer, yesterday_reflection, updated_at FROM challenge_archive_journal WHERE archive_id = ? ORDER BY day",
        r.id);
    }
    notes = notes.filter(n => (n.stood_out || n.god_speaking || n.prayer || n.yesterday_reflection));
    out.push(Object.assign({}, r, { notes }));
  }
  return json({ success: true, archives: out });
}

export async function onRequestPost(context) {
  let body = {};
  try { body = await context.request.json(); } catch (e) {}
  const email = (body.email || "").trim().toLowerCase();
  const token = body.token || "";
  const challenge = String(body.challenge || "");
  const action = String(body.action || "");

  const secret = context.env.NOTIFY_SECRET || "challenge-secret";
  if (!email || !token || !await verifyToken(email, token, secret)) {
    return json({ error: "Unauthorized" }, 403);
  }
  if (!challenge) return json({ error: "challenge required" }, 400);

  const db = context.env.DB;
  await ensureTables(db);

  const signup = await first(db,
    "SELECT track, personal_start_date FROM challenge_signups WHERE email = ? AND challenge = ?", email, challenge);
  if (!signup) return json({ error: "You are not signed up for this challenge." }, 404);

  const registry = await loadRegistry(context);
  const track = signup.track || "";
  const today = easternToday();
  const startNow = signup.personal_start_date || officialStart(registry, challenge) || today;
  // 1 Peter runs 28 days for a February start and 31 for any other month
  // (Heather, December 15, 2026), so its length comes from the start date.
  const total = challenge === "obd-first-peter"
    ? (String(startNow).slice(5, 7) === "02" ? 28 : 31)
    : planTotal(registry, challenge, track);

  // The archive this reader can act on: one set aside now, or one they have
  // already picked back up from a later day, on a date still to come. Until
  // that date it still counts as archived (no emails, archive screen on the
  // dashboard), so they can change the date or start fresh instead.
  const open = await first(db,
    "SELECT * FROM challenge_archives WHERE email = ? AND challenge = ? AND (state = 'archived' OR (state = 'resumed' AND resume_day > 1 AND resume_on > ?)) ORDER BY id DESC LIMIT 1",
    email, challenge, today);

  if (action === "archive") {
    if (open && open.state === "archived") return json({ success: true, already: true, archive_id: open.id });
    if (open) {
      // A pick-up still waiting for its date: set it back to archived.
      await db.prepare("UPDATE challenge_archives SET state = 'archived', restarted_at = NULL, resume_on = NULL, resume_day = NULL WHERE id = ?").bind(open.id).run();
      return json({ success: true, archive_id: open.id });
    }
    const p = await progressFor(db, email, challenge);
    const reached = Math.min(dayOf(startNow, today), total);
    const res = await db.prepare(
      "INSERT INTO challenge_archives (email, challenge, track, start_date, archived_on, day_reached, last_day, days_done, total, state) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'archived')"
    ).bind(email, challenge, track, startNow || null, today, reached, p.lastDay, p.daysDone, total).run();
    return json({ success: true, archive_id: (res.meta && res.meta.last_row_id) || null });
  }

  if (action !== "pickup" && action !== "fresh") {
    return json({ error: "Unknown action" }, 400);
  }
  if (!open) return json({ error: "This challenge is not archived." }, 400);

  // The date they want to start again. Today or later only.
  let startOn = String(body.start_date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startOn)) return json({ error: "Pick a start date." }, 400);
  if (startOn < today) startOn = today;

  if (action === "pickup") {
    const p = await progressFor(db, email, challenge);
    let resumeDay;
    if (challenge === "abc-memory-2027") {
      // ABC moves by the calendar (a new letter every two or three days) and
      // keeps its progress per letter, so it picks up on the day it had reached.
      resumeDay = Math.max(1, open.day_reached || 1);
    } else {
      resumeDay = (p.lastDay || 0) + 1;
    }
    if (resumeDay > total) resumeDay = total;
    if (resumeDay < 1) resumeDay = 1;
    // The 3-month plans email once a week, on days 1, 8, 15 and so on. Begin
    // at the start of that week so the first email lands on the picked date.
    if (String(track).endsWith("-90")) resumeDay = Math.floor((resumeDay - 1) / 7) * 7 + 1;

    const newStart = addDays(startOn, -(resumeDay - 1));
    await db.prepare("UPDATE challenge_signups SET personal_start_date = ? WHERE email = ? AND challenge = ?")
      .bind(newStart, email, challenge).run();
    await db.prepare(
      "UPDATE challenge_archives SET state = 'resumed', restarted_at = datetime('now'), resume_on = ?, resume_day = ? WHERE id = ?"
    ).bind(startOn, resumeDay, open.id).run();
    return json({ success: true, resume_on: startOn, resume_day: resumeDay, personal_start_date: newStart });
  }

  // Start fresh: copy the old round into the archive tables first, and only
  // clear the live rows once every copy has gone in.
  const aid = open.id;
  const p = await progressFor(db, email, challenge);
  const copies = [
    db.prepare(
      "INSERT INTO challenge_archive_journal (archive_id, day, stood_out, god_speaking, prayer, yesterday_reflection, read_confirmed, created_at, updated_at) " +
      "SELECT ?, day, stood_out, god_speaking, prayer, yesterday_reflection, read_confirmed, created_at, updated_at FROM challenge_journal WHERE email = ? AND challenge = ?"
    ).bind(aid, email, challenge),
    db.prepare(
      "INSERT INTO challenge_archive_checkins (archive_id, day, checked_at) " +
      "SELECT ?, day, checked_at FROM challenge_checkins WHERE email = ? AND challenge = ?"
    ).bind(aid, email, challenge),
  ];
  try {
    await db.batch(copies);
  } catch (e) {
    return json({ error: "Could not save your old notes, so nothing was changed. Please try again." }, 500);
  }
  // Tables that may not exist for every reader
  try {
    await db.prepare(
      "INSERT INTO challenge_archive_subcheckins (archive_id, day, item_index, created_at) " +
      "SELECT ?, day, item_index, created_at FROM challenge_subcheckins WHERE email = ? AND challenge = ?"
    ).bind(aid, email, challenge).run();
  } catch (e) {}
  let abcCopied = false;
  if (challenge === "abc-memory-2027") {
    try {
      await db.prepare(
        "INSERT INTO challenge_archive_abc (archive_id, letter, status, flagged, last_practiced_at) " +
        "SELECT ?, letter, status, flagged, last_practiced_at FROM abc_progress WHERE email = ?"
      ).bind(aid, email).run();
      abcCopied = true;
    } catch (e) {}
  }

  // Check the copies landed before clearing anything.
  const jLive = await first(db, "SELECT COUNT(*) AS n FROM challenge_journal WHERE email = ? AND challenge = ?", email, challenge);
  const jCopy = await first(db, "SELECT COUNT(*) AS n FROM challenge_archive_journal WHERE archive_id = ?", aid);
  if (((jLive && jLive.n) || 0) > ((jCopy && jCopy.n) || 0)) {
    return json({ error: "Could not save your old notes, so nothing was changed. Please try again." }, 500);
  }

  for (const sql of [
    "DELETE FROM challenge_checkins WHERE email = ? AND challenge = ?",
    "DELETE FROM challenge_subcheckins WHERE email = ? AND challenge = ?",
    "DELETE FROM challenge_journal WHERE email = ? AND challenge = ?",
  ]) {
    try { await db.prepare(sql).bind(email, challenge).run(); } catch (e) {}
  }
  if (abcCopied) {
    try { await db.prepare("DELETE FROM abc_progress WHERE email = ?").bind(email).run(); } catch (e) {}
  }

  await db.prepare("UPDATE challenge_signups SET personal_start_date = ? WHERE email = ? AND challenge = ?")
    .bind(startOn, email, challenge).run();
  await db.prepare(
    "UPDATE challenge_archives SET state = 'past', days_done = ?, last_day = ?, restarted_at = datetime('now'), resume_on = ?, resume_day = 1 WHERE id = ?"
  ).bind(p.daysDone, p.lastDay, startOn, aid).run();

  return json({ success: true, resume_on: startOn, resume_day: 1, personal_start_date: startOn });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
