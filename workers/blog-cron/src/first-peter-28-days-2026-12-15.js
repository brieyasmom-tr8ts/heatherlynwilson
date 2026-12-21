// 1 Peter (Living Hope): 28 days for a February start, 31 for any other month
// (Heather, December 15, 2026). One-time task: runs once on the next cron tick
// after deploy (marker row in apology_log).
//  1. Adds plan "first-peter-28" to the Email Editor from the packaged
//     challenge/emails-first-peter.json (the 31-day plan without Days 12, 16
//     and 25). INSERT OR IGNORE, so nothing already there is touched.
//  2. The pre-launch emails go out before the February 1 launch, so their
//     "31" / "thirty-one" becomes 28, each only if the old wording is still there.
// Plan "first-peter" (31 days) is not touched.
// Results go to /api/diag as "first peter 28" (counts only).

const MARKER = "__first_peter_28_days_2026_12_15__";

export async function firstPeter28DaysOnce(env, diagPut) {
  if (!env.DB) return;
  // Fetch first, so a failed fetch leaves the task to try again next tick.
  let days = null;
  try {
    const res = await fetch("https://heatherlynwilson.com/challenge/emails-first-peter.json", { cf: { cacheTtl: 0 } });
    if (res.ok) days = await res.json();
  } catch (e) {}
  if (!Array.isArray(days) || days.length !== 28) {
    await diagPut(env, "first peter 28", "waiting: 28-day file not readable");
    return;
  }
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  const out = [];
  const run = async (label, sql, ...args) => {
    try {
      const r = await env.DB.prepare(sql).bind(...args).run();
      out.push(label + " " + ((r.meta && r.meta.changes) || 0));
    } catch (e) { out.push(label + " error " + e.message); }
  };
  await run("drip7 subject",
    "UPDATE challenge_emails SET subject = REPLACE(subject, '31 Days of Living Hope', '28 Days of Living Hope'), updated_at = datetime('now') WHERE plan = 'first-peter-drip' AND day = 7 AND subject LIKE '%31 Days of Living Hope%'");
  await run("drip7 body",
    "UPDATE challenge_emails SET body = REPLACE(body, '31 Days of Living Hope', '28 Days of Living Hope'), updated_at = datetime('now') WHERE plan = 'first-peter-drip' AND day = 7 AND body LIKE '%31 Days of Living Hope%'");
  await run("drip2 body",
    "UPDATE challenge_emails SET body = REPLACE(REPLACE(body, 'The same book, thirty-one times.', 'The same book, twenty-eight times.'), 'By day 31 I want', 'By day 28 I want'), updated_at = datetime('now') WHERE plan = 'first-peter-drip' AND day = 2 AND (body LIKE '%thirty-one times%' OR body LIKE '%By day 31 I want%')");
  let added = 0, failed = 0;
  for (const d of days) {
    try {
      const r = await env.DB.prepare(
        "INSERT OR IGNORE INTO challenge_emails (plan, day, subject, reading, title, prayer_focus, prayer_verse, body, updated_at) VALUES ('first-peter-28', ?, ?, ?, ?, ?, ?, ?, datetime('now'))"
      ).bind(Number(d.day), d.subject || "", d.reading || "", d.title || "", d.prayer_focus || "", d.prayer_verse || "", d.body || "").run();
      added += (r.meta && r.meta.changes) || 0;
    } catch (e) { failed++; }
  }
  out.push("first-peter-28 added " + added + (failed ? " failed " + failed : ""));
  try {
    const c = await env.DB.prepare("SELECT plan, COUNT(*) AS n FROM challenge_emails WHERE plan IN ('first-peter', 'first-peter-28') GROUP BY plan").all();
    for (const row of (c.results || [])) out.push(row.plan + " rows " + row.n);
  } catch (e) {}
  await diagPut(env, "first peter 28", out.join(", "));
}
