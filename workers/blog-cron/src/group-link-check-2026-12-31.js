// Group invite link check, December 31, 2026 (Heather: "Check it").
// One-time task: runs once on the next cron tick after deploy (marker row in apology_log).
//
// Until December 28, Beginnings, 1 Peter and ABC group invites were built as
// /challenge-bible?group=CODE. A friend who signed up from that page went into
// the Bible in 31 Days challenge and was NOT added to the group (signup only
// joins a group of the same challenge). The site keeps no record of the code a
// friend arrived with, so this can only count around it:
//   - how many of those groups exist, when they were made, how many members
//   - Bible in 31 Days signups made after the first such group, by day
//   - of those, how many picked January 1 2027 as their start (a friend
//     invited to a Beginnings group would likely pick the group's date)
//   - of those, how many have no other challenge signup
// It changes nothing. Results go to /api/diag as "group links *" (counts and
// dates only, no names, codes or email addresses).

const MARKER = "__group_link_check_2026_12_31__";
const AFFECTED = ["beginnings-genesis", "obd-first-peter", "abc-memory-2027"];
const FIX_AT = "2026-12-28 01:40:00"; // deploy of commit 69fb9ac (UTC)

export async function groupLinkCheckOnce(env, diagPut) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  try {
    const cols = await env.DB.prepare("PRAGMA table_info(challenge_groups)").all();
    const hasCreated = (cols.results || []).some(c => c.name === "created_at");
    await diagPut(env, "group links columns", (cols.results || []).map(c => c.name).join(", "));

    const marks = AFFECTED.map(() => "?").join(",");
    const groups = await env.DB.prepare(
      "SELECT g.challenge AS ch, " + (hasCreated ? "g.created_at" : "NULL") + " AS c, " +
      "(SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members " +
      "FROM challenge_groups g WHERE g.challenge IN (" + marks + ") ORDER BY c"
    ).bind(...AFFECTED).all();
    const rows = groups.results || [];
    await diagPut(env, "group links groups",
      `${rows.length} groups: ` + (rows.map(r => `${r.ch} made ${r.c || "unknown"}, ${r.members} member(s)`).join("; ") || "none"));

    const firstMade = rows.map(r => r.c).filter(Boolean).sort()[0] || "2026-10-01 00:00:00";
    await diagPut(env, "group links window", `from ${firstMade} to ${FIX_AT}`);

    const byDay = await env.DB.prepare(
      "SELECT date(created_at) AS d, COUNT(*) AS n, " +
      "SUM(CASE WHEN personal_start_date = '2027-01-01' THEN 1 ELSE 0 END) AS jan1 " +
      "FROM challenge_signups WHERE challenge = 'july-2026' AND created_at >= ? AND created_at <= ? " +
      "GROUP BY d ORDER BY d"
    ).bind(firstMade, FIX_AT).all();
    await diagPut(env, "group links bible signups by day",
      (byDay.results || []).map(r => `${r.d}: ${r.n} (${r.jan1} start Jan 1)`).join(", ") || "none");

    const jan1 = await env.DB.prepare(
      "SELECT COUNT(*) AS n, " +
      "SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM challenge_signups o WHERE o.email = s.email AND o.challenge != 'july-2026') THEN 1 ELSE 0 END) AS only_bible, " +
      "SUM(CASE WHEN EXISTS (SELECT 1 FROM challenge_signups o WHERE o.email = s.email AND o.challenge = 'beginnings-genesis') THEN 1 ELSE 0 END) AS also_beginnings " +
      "FROM challenge_signups s WHERE s.challenge = 'july-2026' AND s.personal_start_date = '2027-01-01' AND s.created_at >= ? AND s.created_at <= ?"
    ).bind(firstMade, FIX_AT).first();
    await diagPut(env, "group links jan1 bible signups",
      `${jan1.n} Bible in 31 Days signups starting Jan 1 in the window; ${jan1.only_bible || 0} have no other challenge; ${jan1.also_beginnings || 0} are also on Beginnings`);

    const tracks = await env.DB.prepare(
      "SELECT COALESCE(track, 'none') AS t, COUNT(*) AS n FROM challenge_signups WHERE challenge = 'july-2026' AND personal_start_date = '2027-01-01' AND created_at >= ? AND created_at <= ? GROUP BY t"
    ).bind(firstMade, FIX_AT).all();
    await diagPut(env, "group links jan1 tracks", (tracks.results || []).map(r => `${r.t}: ${r.n}`).join(", ") || "none");
  } catch (e) {
    await diagPut(env, "group links error", String(e.message || e).slice(0, 200));
  }
}

// Second pass (same day): the first pass's group list and day list were cut at
// 300 characters, so this gives a short summary per challenge and the Jan 1
// Bible signups made after the first Beginnings group. Read only.
const MARKER_B = "__group_link_check_2026_12_31_b__";

export async function groupLinkCheckSummaryOnce(env, diagPut) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(MARKER_B).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  try {
    const marks = AFFECTED.map(() => "?").join(",");
    const sum = await env.DB.prepare(
      "SELECT g.challenge AS ch, COUNT(*) AS n, MIN(g.created_at) AS first, MAX(g.created_at) AS last, " +
      "SUM((SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id)) AS members, " +
      "SUM(CASE WHEN (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) > 1 THEN 1 ELSE 0 END) AS withfriends " +
      "FROM challenge_groups g WHERE g.challenge IN (" + marks + ") GROUP BY g.challenge"
    ).bind(...AFFECTED).all();
    await diagPut(env, "group links summary",
      (sum.results || []).map(r => `${r.ch}: ${r.n} groups, ${r.members} members, ${r.withfriends} with friends, ${String(r.first).slice(0, 10)} to ${String(r.last).slice(0, 10)}`).join("; ") || "none");

    const firstB = await env.DB.prepare(
      "SELECT MIN(created_at) AS c FROM challenge_groups WHERE challenge = 'beginnings-genesis'"
    ).first();
    const from = (firstB && firstB.c) || FIX_AT;
    const days = await env.DB.prepare(
      "SELECT date(s.created_at) AS d, COUNT(*) AS n, " +
      "SUM(CASE WHEN NOT EXISTS (SELECT 1 FROM challenge_signups o WHERE o.email = s.email AND o.challenge != 'july-2026') THEN 1 ELSE 0 END) AS only_bible " +
      "FROM challenge_signups s WHERE s.challenge = 'july-2026' AND s.personal_start_date = '2027-01-01' AND s.created_at >= ? AND s.created_at <= ? " +
      "GROUP BY d ORDER BY d"
    ).bind(from, FIX_AT).all();
    await diagPut(env, "group links jan1 since beginnings groups",
      `from ${from}: ` + ((days.results || []).map(r => `${r.d}: ${r.n} (${r.only_bible} Bible only)`).join(", ") || "none"));

    const after = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM challenge_signups WHERE challenge = 'july-2026' AND personal_start_date = '2027-01-01' AND created_at > ?"
    ).bind(FIX_AT).first();
    await diagPut(env, "group links jan1 after fix", `${after.n} Bible signups starting Jan 1 made after the fix`);
  } catch (e) {
    await diagPut(env, "group links error b", String(e.message || e).slice(0, 200));
  }
}
