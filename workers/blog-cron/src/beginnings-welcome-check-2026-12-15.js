// Beginnings welcome email check, December 15, 2026.
// One-time task: runs once on the next cron tick after deploy (marker row in apology_log).
//
// Until today every Beginnings signup got the July Bible in 31 Days welcome email,
// because challenge-signup.js had no Beginnings branch. This counts how many
// Beginnings signups got that email (every signup row did) and checks the record
// of the reader who wrote back, by first name only. It changes nothing.
// Results go to /api/diag as "beginnings welcome *" (counts and dates only, no
// names or email addresses).

const MARKER = "__beginnings_welcome_check_2026_12_15__";

export async function beginningsWelcomeCheckOnce(env, diagPut) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  try {
    const t = await env.DB.prepare(
      "SELECT COUNT(*) AS n, MIN(created_at) AS first, MAX(created_at) AS last FROM challenge_signups WHERE challenge = 'beginnings-genesis'"
    ).first();
    await diagPut(env, "beginnings welcome total", `${t.n} signups, first ${t.first}, last ${t.last}`);

    const byDay = await env.DB.prepare(
      "SELECT date(created_at) AS d, COUNT(*) AS n FROM challenge_signups WHERE challenge = 'beginnings-genesis' GROUP BY d ORDER BY d"
    ).all();
    await diagPut(env, "beginnings welcome by day", (byDay.results || []).map(r => `${r.d}: ${r.n}`).join(", ") || "none");

    const starts = await env.DB.prepare(
      "SELECT COALESCE(personal_start_date, 'none') AS s, COUNT(*) AS n FROM challenge_signups WHERE challenge = 'beginnings-genesis' GROUP BY s ORDER BY s"
    ).all();
    await diagPut(env, "beginnings welcome start dates", (starts.results || []).map(r => `${r.s}: ${r.n}`).join(", ") || "none");

    const both = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM challenge_signups b WHERE b.challenge = 'beginnings-genesis' AND EXISTS (SELECT 1 FROM challenge_signups j WHERE j.email = b.email AND j.challenge = 'july-2026')"
    ).first();
    await diagPut(env, "beginnings welcome also on july", `${both.n} Beginnings signups also have a Bible in 31 Days signup`);

    // The reader who replied, by first name only. Lists each matching row's
    // challenge, start date and signup date, plus every other challenge on that address.
    const r = await env.DB.prepare(
      "SELECT email, challenge, personal_start_date AS s, created_at AS c FROM challenge_signups WHERE challenge = 'beginnings-genesis' AND lower(trim(name)) LIKE 'linda%'"
    ).all();
    const rows = r.results || [];
    const parts = [];
    for (const row of rows) {
      const others = await env.DB.prepare(
        "SELECT challenge, personal_start_date AS s FROM challenge_signups WHERE email = ? AND challenge != 'beginnings-genesis'"
      ).bind(row.email).all();
      const o = (others.results || []).map(x => `${x.challenge} (${x.s || "no date"})`).join(" + ") || "no other challenges";
      parts.push(`start ${row.s || "none"}, signed up ${row.c}, ${o}`);
    }
    await diagPut(env, "beginnings welcome reader", `${rows.length} match: ` + (parts.join("; ") || "none"));
  } catch (e) {
    await diagPut(env, "beginnings welcome error", e.message);
  }
}
