// Group invite links that landed on the wrong page (December 28, 2026).
// Until today, group-create.js and challenge-signup.js built every Beginnings,
// 1 Peter and ABC group invite as /challenge-bible?group=CODE. Those links went
// out in group emails and dashboards, so a friend who tapped one saw the Bible
// in 31 Days page (and a link preview of it) instead of the challenge the group
// is for. Signing up there put them in the wrong challenge and not in the group.
//
// This sends any /challenge-bible?group=CODE whose group belongs to another
// challenge to that challenge's page, keeping the query. It runs on the server,
// so link previews (iMessage, Facebook) follow it too. Bible groups, links with
// no group, unknown codes, and any error are served the page exactly as before.

const PAGE_FOR = {
  "august-james-2026": "challenge-james",
  "september-beatitudes-2026": "challenge-beatitudes",
  "october-proverbs-2026": "challenge-proverbs",
  "november-thanks-2026": "challenge-thanks",
  "december-gospels-2026": "challenge-gospels",
  "obd-first-peter": "challenge-first-peter",
  "abc-memory-2027": "challenge-abc",
  "beginnings-genesis": "challenge-beginnings"
};

export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const code = (url.searchParams.get("group") || "").trim().toLowerCase();
    if (code && context.env.DB) {
      const row = await context.env.DB.prepare(
        "SELECT challenge FROM challenge_groups WHERE id = ?"
      ).bind(code).first();
      const page = row && PAGE_FOR[row.challenge];
      if (page) {
        return Response.redirect(url.origin + "/" + page + url.search, 302);
      }
    }
  } catch (e) {}
  return context.next();
}
