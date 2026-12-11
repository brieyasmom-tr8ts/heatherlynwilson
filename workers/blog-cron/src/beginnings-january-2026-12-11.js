// Beginnings (Genesis) January launch fixes, Heather, December 11, 2026.
// One-time task: runs once on the next cron tick after deploy (marker row in apology_log).
//
// 1. Puts the three Beginnings pre-launch emails into challenge_emails as plan
//    "beginnings-drip" (days 7, 3 and 2, where 2 is the 1-day-before email, same
//    numbering as every other drip plan) so they show in /admin-emails.html. A day
//    that already has a row is left alone. The worker's DRIP text is the same
//    words and is the fallback if these rows are ever missing.
// 2. Fills the subject of every Beginnings daily email with "Day N: " plus that
//    day's title as it stands in the live plan. Each UPDATE requires the subject to
//    still hold the value just read, so an edit Heather makes in the Email Editor at
//    the same moment is never overwritten.
//
// Results go to /api/diag as "beginnings january" (counts only). The subjects
// themselves can be read back at /api/plan-emails?plan=beginnings.

const MARKER = "__beginnings_january_2026_12_11__";

export const BEGINNINGS_DRIP_EMAILS = {
  7: {
    subject: "One week to the beginning",
    body: "Merry Christmas.\n\nOne week from today we start at the very beginning. On January 1 we open Genesis 1, and by January 31 we will have read all fifty chapters, one or two each morning.\n\nEach day there is one small assignment: read the chapters, then write one line about who God is. What did this show you about Him? That is all.\n\nYour dashboard link is in your welcome email. Bookmark it today so January 1 is easy.\n\nHeather"
  },
  3: {
    subject: "Three days out: Genesis 1",
    body: "We start Friday.\n\nTwo small things to get ready: find your dashboard link in your welcome email and bookmark it, and decide where your Bible will live this month, somewhere you can reach it with your coffee.\n\nThat is the whole list. One or two chapters a morning, one line about who God is. Nothing else to prepare.\n\nHeather"
  },
  1: {
    subject: "Tomorrow we start",
    body: "Tomorrow morning we open Genesis 1: in the beginning God created the heavens and the earth.\n\nRead the chapter, then write your first line. What did this show you about Him?\n\nDay 1's email will be in your inbox in the morning.\n\nI am glad you are doing this.\n\nHeather"
  }
};

export async function beginningsJanuaryOnce(env, diagPut) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const out = [];
  try {
    // 1. Pre-launch emails. Editor day 2 is the 1-day-before email.
    let added = 0, kept = 0;
    for (const [before, editorDay] of [[7, 7], [3, 3], [1, 2]]) {
      const e = BEGINNINGS_DRIP_EMAILS[before];
      const r = await env.DB.prepare(
        "INSERT OR IGNORE INTO challenge_emails (plan, day, subject, body, updated_at) VALUES ('beginnings-drip', ?, ?, ?, datetime('now'))"
      ).bind(editorDay, e.subject, e.body).run();
      if (r.meta && r.meta.changes > 0) added++; else kept++;
    }
    out.push("drip added " + added + ", already there " + kept);

    // 2. Daily subjects.
    const q = await env.DB.prepare(
      "SELECT day, subject, title FROM challenge_emails WHERE plan = 'beginnings' ORDER BY day"
    ).all();
    const rows = q.results || [];
    let set = 0, same = 0, noTitle = 0, changed = 0;
    for (const row of rows) {
      const title = String(row.title || "").trim();
      if (!title) { noTitle++; continue; }
      const want = "Day " + row.day + ": " + title;
      const cur = row.subject == null ? "" : String(row.subject);
      if (cur === want) { same++; continue; }
      const u = await env.DB.prepare(
        "UPDATE challenge_emails SET subject = ?, updated_at = datetime('now') WHERE plan = 'beginnings' AND day = ? AND COALESCE(subject, '') = ?"
      ).bind(want, row.day, cur).run();
      if (u.meta && u.meta.changes > 0) set++; else changed++;
    }
    out.push("subjects rows " + rows.length + ", set " + set + ", already right " + same + ", no title " + noTitle + ", skipped (edited meanwhile) " + changed);
  } catch (e) {
    out.push("failed: " + String(e.message || e).slice(0, 120));
  }
  const note = out.join("; ");
  await diagPut(env, "beginnings january", note);
  console.log("Beginnings January: " + note);
}
