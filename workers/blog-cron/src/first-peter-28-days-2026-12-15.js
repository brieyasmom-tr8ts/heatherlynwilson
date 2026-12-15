// 1 Peter (Living Hope) is 28 days, Heather, December 15, 2026 ("Feb is 28 days").
// One-time task: runs once on the next cron tick after deploy (marker row in apology_log).
// Changes only the words "31" / "thirty-one" in three editor emails, each only if the
// old wording is still there, so any edit Heather made since is left alone:
//   - Living Hope pre-launch, 7 days before: subject "One week until 31 Days of Living Hope"
//   - Living Hope pre-launch, day before: "thirty-one times" and "By day 31"
//   - Living Hope Day 1: "for the next 31 days"
// The daily plan still holds 31 emails; only the first 28 send. That is left for Heather.
// Results go to /api/diag as "first peter 28" (counts only).

const MARKER = "__first_peter_28_days_2026_12_15__";

export async function firstPeter28DaysOnce(env, diagPut) {
  if (!env.DB) return;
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
  await run("day1 body",
    "UPDATE challenge_emails SET body = REPLACE(body, 'for the next 31 days', 'for the next 28 days'), updated_at = datetime('now') WHERE plan = 'first-peter' AND day = 1 AND body LIKE '%for the next 31 days%'");
  await diagPut(env, "first peter 28", out.join(", "));
}
