// God With Us page, Beginnings pointer (Heather, December 15 2026).
// Queued to appear on December 29, 2026 (Eastern) with no further deploy. It is added on
// the server, in the page as served, so tools that do not run scripts (Muse, link
// previews) see it too. Same look as the December pointer on the Give Thanks page.
// Before the date the page is served exactly as it is in the repo. If anything here
// fails, the page is also served exactly as it is in the repo.

const SHOW_FROM = "2026-12-29"; // Eastern date; ISO dates compare correctly as strings

const POINTER =
  '<!-- BEGINNINGS POINTER -->\n' +
  '<section style="padding:18px 0;background:var(--bg-warm);">\n' +
  '<div class="wrap" style="max-width:720px;text-align:center;">\n' +
  '<p style="margin:0;font-size:16px;line-height:1.6;color:var(--ink-soft);">Our December read together wraps up on December 31. ' +
  'Come start the year at the beginning with me in January: ' +
  '<a href="/challenge-beginnings" style="color:var(--accent);text-decoration:underline;">Beginnings</a>, all of Genesis in a month.</p>\n' +
  '</div>\n' +
  '</section>\n\n';

export async function onRequestGet(context) {
  const res = await context.next();
  try {
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    if (today < SHOW_FROM) return res;
    return new HTMLRewriter()
      .on("section.challenge-hero", {
        element(el) {
          el.before(POINTER, { html: true });
        },
      })
      .transform(res);
  } catch (e) {
    return res;
  }
}

// Exported so the date rule can be checked without a deploy.
export const _forTest = { SHOW_FROM, POINTER };
