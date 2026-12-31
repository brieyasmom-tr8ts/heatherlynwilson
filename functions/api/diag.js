// Read-only diagnostic surface. The cron worker writes short status rows
// into diag_log (API reachability, config presence, marker history) and this
// endpoint exposes them so problems can be diagnosed without depending on
// email delivery. Contains no secrets: statuses and short response excerpts
// only.

export async function onRequestGet(context) {
  try {
    const { results } = await context.env.DB.prepare(
      "SELECT k, v, at FROM diag_log ORDER BY at DESC, k LIMIT 50"
    ).all();
    // Which Pages settings are present. Yes/no only, never a value, so the
    // signup protection can be checked from read-diag.yml.
    const env = context.env || {};
    const present = (k) => (env[k] ? "set" : "missing");
    const pagesEnv = {
      k: "pages env",
      v: "turnstile secret " + present("TURNSTILE_SECRET") +
        " | notify secret " + present("NOTIFY_SECRET") +
        " | brevo key " + present("BREVO_API_KEY"),
      at: new Date().toISOString().replace("T", " ").slice(0, 19),
    };
    // Signup attempts in the last 24 hours by form and outcome. Counts only,
    // never an address or a hash (signup_log, December 2026).
    const extra = [pagesEnv];
    try {
      const sl = await context.env.DB.prepare(
        "SELECT endpoint, outcome, COUNT(*) AS n FROM signup_log WHERE created_at >= datetime('now', '-1 day') GROUP BY endpoint, outcome ORDER BY endpoint, outcome"
      ).all();
      extra.push({
        k: "signups 24h",
        v: (sl.results || []).map((r) => r.endpoint + " " + r.outcome + " " + r.n).join(" | ") || "none",
        at: pagesEnv.at,
      });
    } catch (e) {}
    return new Response(JSON.stringify({ rows: extra.concat(results || []) }, null, 1), {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ rows: [], note: String((e && e.message) || e).slice(0, 100) }), {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
}
