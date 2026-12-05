// Fallback handler for blog posts that haven't been published as static HTML yet.
// Cloudflare Pages serves static files first. This function only runs when no
// static blog/slug.html exists, so it checks the content-queue JSON and renders
// the post on the fly. This lets the worker send notification emails on time
// without waiting for the GitHub Actions workflow to generate the static HTML.

export async function onRequest(context) {
  const url = new URL(context.request.url);
  // The blog listing page itself (/blog, which blog.html is served as).
  if (/^\/blog\/?$/.test(url.pathname) && context.request.method === "GET") {
    return addDuePostsToListing(context, url);
  }
  const match = url.pathname.match(/^\/blog\/([a-z0-9-]+)\.html$/);
  if (!match) return context.next();

  const slug = match[1];

  // Try fetching the queued post JSON from the same deployment
  const queueUrl = new URL(`/content-queue/${slug}.json`, url.origin);
  let data;
  try {
    const res = await fetch(queueUrl, { headers: { "User-Agent": "hlw-fallback" } });
    if (!res.ok) return context.next();
    data = await res.json();
  } catch (e) {
    return context.next();
  }

  const category = data.category || "Highlighted";
  // Same rendering as the published static page: the series label and intro
  // carry the "Highlighted" context, so the title itself drops any prefix
  // (older queue files baked it into card_title).
  const displayTitle = String(data.card_title || "").replace(/^Highlighted:\s*/, "");
  const isHighlighted = category === "Highlighted";
  const catClass = isHighlighted ? " series-title" : "";
  const introBlock = isHighlighted
    ? `<p style="font-size:12px;color:var(--ink-soft);font-weight:300;font-style:italic;line-height:1.5;margin:8px auto 16px;max-width:520px;">I read the entire Bible in January. Now I'm revisiting my highlights and blogging about why each verse stood out.</p>`
    : "";

  // Inserted raw, exactly like the static publisher does. These fields carry
  // real HTML entities (&mdash;, &amp;), so escaping them here printed the
  // entity text on the page until the static file caught up.
  let verseBlock = "";
  if (data.verse) {
    verseBlock = `<div class="verse">${data.verse}`;
    if (data.verse_ref) verseBlock += `<span class="ref">${data.verse_ref}</span>`;
    verseBlock += `</div>`;
  }

  let questionBlock = "";
  if (data.question) {
    questionBlock = `<div class="question">${data.question}</div>`;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(displayTitle)} — Heather Lyn Wilson</title>
<meta name="description" content="${esc(data.description || "")}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../css/main.css">
<link rel="stylesheet" href="../css/post.css">
</head>
<body>

<div class="topbar">
<div class="wrap-wide">
<div class="topbar-row">
<div class="social-row">
<a href="https://www.facebook.com/HLWWilson" target="_blank">Facebook</a>
<a href="https://instagram.com/heatherlynwilson" target="_blank">Instagram</a>
<a href="https://www.amazon.com/stores/Heather-L-Wilson/author/B0FDBQVGR5" target="_blank">Amazon</a>
</div>
<a href="../blog.html" class="blog-btn">Read My Blog</a>
</div>
</div>
</div>

<header class="masthead">
<div class="wrap-wide">
<div class="masthead-row">
<a href="../index.html" class="wordmark">HeatherLynWilson<span class="com">.com</span></a>
<nav class="main-nav">
<a href="../about.html">About</a>
<a href="../books.html">Books</a>
<a href="../speaking.html">Speaking</a>
<a href="/listen">Listen</a>
<a href="../blog.html">Blog</a>
<a href="../challenge.html">Challenge</a>
<a href="../contact.html">Contact</a>
</nav>
</div>
</div>
</header>

<main>
<section class="post-hero">
<div class="wrap">
<a href="../blog.html" class="cat-link${catClass}">${esc(category)}</a>
${introBlock}
<h1>${esc(displayTitle)}</h1>
<div class="post-date">${esc(data.date_display || "")}</div>
</div>
</section>

<article class="post-body">
<div class="post-body-inner">
${verseBlock}
${data.body_html || ""}
${questionBlock}
</div>
</article>

<div class="back-to-blog">
<a href="../blog.html">&larr; Back to all posts</a>
</div>
</main>

<footer class="site-foot">
<div class="wrap">
<div class="foot-bottom">
<span>&copy; 2026 HeatherLynWilson.com</span>
<span>Eastern Shore, Maryland</span>
</div>
</div>
</footer>

<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<script src="../js/engagement.js?v=6"></script>
<script src="/js/xmas-2026.js?v=1" defer></script><!-- XMAS-2026 -->
</body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html;charset=utf-8" },
  });
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Blog listing (Heather, November 27 2026). The static blog.html only gets a
// new post's card when the GitHub publish workflow runs, and GitHub has been
// starting that workflow 5 to 12 hours late, so the 8:05am email went out
// while the post was missing from the blog page until afternoon. This adds
// every post whose publish date has arrived (from 7:00am Eastern, the same
// hold publish_queue.py uses) and that blog.html does not list yet, on the
// server, so the page is right as served, including for tools that do not run
// scripts. Once the workflow catches up, the card is in the static file and
// nothing is added. If anything here fails, the page is served unchanged.
const PUBLISH_HOUR_ET = 7;

function easternNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(new Date()).map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

function displayDate(iso) {
  const months = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];
  const [y, m, d] = iso.split("-").map(Number);
  return `${months[m - 1]} ${d}, ${y}`;
}

// Same markup as CARD_TEMPLATE in scripts/publish_queue.py. Title and excerpt
// go in raw there too, because they carry real HTML entities.
function listingCard(slug, data) {
  const category = data.category || "Highlighted";
  const cat = category.trim().toLowerCase().replace(/\s+/g, "-");
  const title = String(data.card_title || data.title || "").replace(/^Highlighted:\s*/, "");
  return `<a href="blog/${slug}.html" class="post-card" data-cat="${cat}" data-date="${data.publish_date}">
<div class="post-meta">
<span class="category-tag ${cat}">${category}</span>
<span class="divider"></span>
<span class="date">${data.date_display || displayDate(data.publish_date)}</span>
</div>
<h2>${title}</h2>
<p class="excerpt">${data.excerpt || ""}</p>
<span class="read-more">Read post &rarr;</span>
</a>
`;
}

async function addDuePostsToListing(context, url) {
  const res = await context.next();
  let original = null;
  try {
    if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;
    const now = easternNow();
    const schedRes = await context.env.ASSETS.fetch(new URL("/content-queue/schedule.json", url.origin));
    if (!schedRes.ok) return res;
    const posts = ((await schedRes.json()) || {}).posts || [];
    const due = posts.filter((p) => p && p.slug && /^[a-z0-9-]+$/.test(p.slug) && p.publish_date &&
      (p.publish_date < now.date || (p.publish_date === now.date && now.hour >= PUBLISH_HOUR_ET)));
    if (!due.length) return res;

    original = await res.text();
    let html = original;
    // Oldest first, each inserted at the top of its grid, so the newest ends up first.
    due.sort((a, b) => a.publish_date.localeCompare(b.publish_date));
    for (const p of due) {
      if (html.includes(`href="blog/${p.slug}.html"`)) continue; // already published
      const q = await context.env.ASSETS.fetch(new URL(`/content-queue/${p.slug}.json`, url.origin));
      if (!q.ok) continue;
      const data = await q.json();
      if (!data.publish_date) data.publish_date = p.publish_date;
      const cat = (data.category || "Highlighted").trim().toLowerCase().replace(/\s+/g, "-");
      const section = html.indexOf(`<div class="category-section" data-category="${cat}">`);
      if (section === -1) continue;
      const gridTag = '<div class="posts-grid">';
      const grid = html.indexOf(gridTag, section);
      if (grid === -1) continue;
      const at = grid + gridTag.length;
      html = html.slice(0, at) + "\n\n" + listingCard(p.slug, data) + html.slice(at);
    }
    const headers = new Headers(res.headers);
    headers.delete("content-length");
    headers.set("cache-control", "no-cache");
    return new Response(html, { status: res.status, headers });
  } catch (e) {
    if (original === null) return res;
    const headers = new Headers(res.headers);
    headers.delete("content-length");
    return new Response(original, { status: res.status, headers });
  }
}
