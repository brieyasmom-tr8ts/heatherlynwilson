// God With Us: Beginnings block on the last two daily emails, Heather, December 15, 2026.
// One-time task: runs once on the next cron tick after deploy (marker row in apology_log).
//
// Adds the block to Day 30 and Day 31 of both tracks (plan "gospels" = four Gospels,
// plan "luke" = Luke): four emails. Only the body is touched, and only by appending.
// The live text is read first; a row that already carries the block, or is missing, is
// skipped and reported in /api/diag as "gospels beginnings block". The UPDATE requires the
// body to still be what was just read, so an edit Heather makes in the Email Editor at the
// same moment is never overwritten. Every row is copied to gospels_beginnings_backup first.

const MARKER = "__gospels_beginnings_block_2026_12_15__";
const LINK = "https://heatherlynwilson.com/challenge-beginnings";

const BLOCK =
  "January starts Friday\n\n" +
  "You have read the Gospels with me all month. Come start the year at the beginning with me: Beginnings, all of Genesis in 31 days, starting January 1.\n\n" +
  "Join Beginnings:\n" + LINK;

const TARGETS = [["gospels", 30], ["gospels", 31], ["luke", 30], ["luke", 31]];

export function withBlock(body) {
  return String(body || "").replace(/\s+$/, "") + "\n\n" + BLOCK;
}

export async function gospelsBeginningsBlockOnce(env, diagPut) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const out = [];
  try {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS gospels_beginnings_backup (plan TEXT, day INTEGER, body TEXT, saved_at TEXT)"
    ).run();
    for (const [plan, day] of TARGETS) {
      const label = plan + " d" + day;
      const r = await env.DB.prepare("SELECT body FROM challenge_emails WHERE plan = ? AND day = ?").bind(plan, day).first();
      if (!r) { out.push(label + " no row"); continue; }
      const cur = r.body || "";
      if (cur.indexOf("January starts Friday") !== -1) { out.push(label + " already has it"); continue; }
      await env.DB.prepare(
        "INSERT INTO gospels_beginnings_backup (plan, day, body, saved_at) VALUES (?, ?, ?, datetime('now'))"
      ).bind(plan, day, cur).run();
      const u = await env.DB.prepare(
        "UPDATE challenge_emails SET body = ?, updated_at = datetime('now') WHERE plan = ? AND day = ? AND body = ?"
      ).bind(withBlock(cur), plan, day, cur).run();
      out.push(label + (u.meta && u.meta.changes > 0 ? " ok" : " SKIP changed"));
    }
  } catch (e) {
    out.push("exception: " + String(e.message || e).slice(0, 120));
  }
  await diagPut(env, "gospels beginnings block", out.join(" | "));
}
