// Admin-only endpoint that returns site traffic statistics aggregated from
// the page_views table. Pass ?key=<ADMIN_KEY>.
//
// Returns visit counts, dwell-time averages, bounce rate (% of visits where
// dwell_seconds < 10), top pages with engagement (likes + comments), top
// referrers, top countries, and a 30-day daily series.

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
};

const BOUNCE_THRESHOLD_SECONDS = 10;

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const key = url.searchParams.get("key");
  if (key !== context.env.ADMIN_KEY) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }

  const db = context.env.DB;

  // Speed (Dec 24, 2026): this used to run about 15 queries one after
  // another, and every date filter was written as date(created_at) = ...,
  // which makes D1 read every row of page_views for every query (the index
  // on created_at can't be used through date()). Now each filter compares
  // created_at itself to a "YYYY-MM-DD" bound worked out here, so the index
  // does the work, the count and dwell queries are one query per bucket,
  // and everything independent runs at the same time. Same numbers as before:
  // created_at is stored as UTC "YYYY-MM-DD HH:MM:SS", and date('now') is UTC.
  const DAY = 24 * 60 * 60 * 1000;
  const utcDay = (offsetDays) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
  const nextDay = (ymd) => new Date(Date.parse(ymd + "T00:00:00Z") + DAY).toISOString().slice(0, 10);
  const today0 = utcDay(0);
  const tomorrow0 = utcDay(1);
  const yesterday0 = utcDay(-1);
  const week0 = utcDay(-6);
  const month0 = utcDay(-29);
  const year0 = utcDay(-364);

  function bucket(whereSql, binds) {
    return db.prepare(
      "SELECT COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors, " +
      "AVG(dwell_seconds) as avg_seconds, " +
      "SUM(CASE WHEN dwell_seconds IS NOT NULL AND dwell_seconds < ? THEN 1 ELSE 0 END) as bounced, " +
      "SUM(CASE WHEN dwell_seconds IS NOT NULL THEN 1 ELSE 0 END) as with_dwell " +
      "FROM page_views WHERE " + whereSql
    ).bind(BOUNCE_THRESHOLD_SECONDS, ...binds).first().then((row) => ({
      views: row ? row.views : 0,
      visitors: row ? row.visitors : 0,
      avg_seconds: row && row.avg_seconds != null ? Math.round(row.avg_seconds) : null,
      bounce_pct: row && row.with_dwell ? Math.round((row.bounced / row.with_dwell) * 100) : null,
    }));
  }

  // Top pages (views + visitors) — optional date range via ?from=&to=
  const pagesFrom = url.searchParams.get("from");
  const pagesTo = url.searchParams.get("to");
  const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
  let pagesWhere = "created_at >= ?";
  let pageBinds = [year0];
  if (isYmd(pagesFrom) && isYmd(pagesTo)) {
    pagesWhere = "created_at >= ? AND created_at < ?";
    pageBinds = [pagesFrom, nextDay(pagesTo)];
  } else if (isYmd(pagesFrom)) {
    pagesWhere = "created_at >= ?";
    pageBinds = [pagesFrom];
  }

  const [today, yesterday, week, month, all_time, pagesRows, top_referrers, top_countries, daily] = await Promise.all([
    bucket("created_at >= ? AND created_at < ?", [today0, tomorrow0]),
    bucket("created_at >= ? AND created_at < ?", [yesterday0, today0]),
    bucket("created_at >= ?", [week0]),
    bucket("created_at >= ?", [month0]),
    bucket("1=1", []),
    db.prepare(
      "SELECT path, COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors, " +
      "AVG(dwell_seconds) as avg_seconds " +
      "FROM page_views WHERE " + pagesWhere + " " +
      "GROUP BY path ORDER BY views DESC LIMIT 30"
    ).bind(...pageBinds).all(),
    db.prepare(
      "SELECT referrer, COUNT(*) as views FROM page_views " +
      "WHERE created_at >= ? AND referrer != '' " +
      "GROUP BY referrer ORDER BY views DESC LIMIT 10"
    ).bind(month0).all(),
    db.prepare(
      "SELECT country, COUNT(*) as views FROM page_views " +
      "WHERE created_at >= ? AND country != '' " +
      "GROUP BY country ORDER BY views DESC LIMIT 10"
    ).bind(month0).all(),
    db.prepare(
      "SELECT date(created_at) as day, COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors " +
      "FROM page_views WHERE created_at >= ? " +
      "GROUP BY date(created_at) ORDER BY day"
    ).bind(year0).all(),
  ]);
  const top_pages = pagesRows.results || [];

  // Enrich blog-post rows with like + comment counts (two queries in all,
  // instead of two per post)
  const blogPages = top_pages.filter((p) => (p.path || "").indexOf("/blog/") === 0);
  const slugOf = (p) => p.path.replace(/^\/blog\//, "").replace(/\.html$/, "");
  const slugs = [...new Set(blogPages.map(slugOf))];
  const likes = {};
  const comments = {};
  let likesOk = true;
  let commentsOk = true;
  if (slugs.length) {
    const marks = slugs.map(() => "?").join(",");
    const [lr, cr] = await Promise.all([
      db.prepare("SELECT slug, count FROM post_likes WHERE slug IN (" + marks + ")").bind(...slugs).all().catch(() => { likesOk = false; return null; }),
      db.prepare("SELECT slug, COUNT(*) as c FROM post_comments WHERE slug IN (" + marks + ") GROUP BY slug").bind(...slugs).all().catch(() => { commentsOk = false; return null; }),
    ]);
    for (const r of ((lr && lr.results) || [])) if (likes[r.slug] == null) likes[r.slug] = r.count;
    for (const r of ((cr && cr.results) || [])) comments[r.slug] = r.c;
  }
  for (const p of blogPages) {
    const slug = slugOf(p);
    p.likes = likesOk ? (likes[slug] || 0) : 0;
    p.comments = commentsOk ? (comments[slug] || 0) : 0;
  }
  // Round avg_seconds for every page
  for (const p of top_pages) {
    if (p.likes == null) p.likes = null;
    if (p.comments == null) p.comments = null;
    if (p.avg_seconds != null) p.avg_seconds = Math.round(p.avg_seconds);
  }

  return new Response(JSON.stringify({
    today, yesterday, week, month, all_time,
    top_pages,
    top_referrers: top_referrers.results || [],
    top_countries: top_countries.results || [],
    daily: daily.results || [],
  }), { headers: JSON_HEADERS });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
