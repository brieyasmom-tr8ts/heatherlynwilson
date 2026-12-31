import { PROVERBS_VOICE_EDITS, PROVERBS_LITTLES } from "./proverbs-voice-2026-10-01.js";
import { brevoListSync } from "./brevo-sync.js";
import { remapGuidedNotesOnce, rematchGuidedHighlightsOnce, rematchGuidedLooseOnce } from "./guided-notes-remap-2026-10-20.js";
import { gospelsEmailFixesOnce } from "./gospels-emails-2026-11-24.js";
import { beginningsJanuaryOnce, BEGINNINGS_DRIP_EMAILS } from "./beginnings-january-2026-12-11.js";
import { beginningsWelcomeCheckOnce } from "./beginnings-welcome-check-2026-12-15.js";
import { groupLinkCheckOnce, groupLinkCheckSummaryOnce } from "./group-link-check-2026-12-31.js";
import { firstPeter28DaysOnce } from "./first-peter-28-days-2026-12-15.js";
/**
 * HeatherLynWilson.com Daily Cron Worker
 *
 * Two crons so blog and challenge emails don't arrive at the same time:
 *   "5 10,11 * * *" (6:05am ET) - challenge daily emails + special emails
 *   "5 12,13 * * *" (8:05am ET) - blog notification email + traffic digest
 * Each fires at the summer and the winter UTC hour; the code runs only the one
 * that is the right Eastern hour (see etParts).
 *
 * Blog publishing: the subscriber notification email is sent directly by
 * this worker (no GitHub token needed). The actual HTML publishing still
 * happens via a GitHub Actions cron, but the email no longer depends on it.
 * A Pages Function fallback at /blog/[slug].html renders from the content
 * queue JSON so the link works even before Actions runs.
 *
 * Secrets (set via `wrangler secret put`):
 *   BREVO_API_KEY  – Brevo transactional email API key
 *   NOTIFY_SECRET  – HMAC secret for generating dashboard/unsubscribe links
 *
 * Bindings:
 *   DB – D1 database (blog-engagement)
 */

const CHALLENGE = "july-2026";
const SITE = "https://heatherlynwilson.com";

// Every ABC verse is quoted from the NIV, so the notice travels with the email.
const NIV_CREDIT = "Scripture quotations taken from The Holy Bible, New International Version\u00ae NIV\u00ae. Copyright \u00a9 1973, 1978, 1984, 2011 by Biblica, Inc.\u2122 Used by permission. All rights reserved worldwide.";
const NIV_CREDIT_BLOCK = `<tr><td style="padding:0 32px 16px;"><p style="margin:0;font-size:10px;line-height:1.6;color:#9ca3af;font-family:-apple-system,sans-serif;">${NIV_CREDIT}</p></td></tr>`;
const FB_PAGE_ID = "1522539041374773";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    const key = url.searchParams.get("key");
    if (action === "test-weekly-digest" && key && key === env.ADMIN_KEY) {
      try {
        await sendBlogNotification(env, "heather@givesendgo.com");
        return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { "Content-Type": "application/json" } });
      }
    }
    return new Response("", { status: 200 });
  },
  async scheduled(event, env) {
    try { await liTokenProbeOnce(env); } catch (e) {}
    try { await promoCheckAug25Once(env); } catch (e) {}
    try { await beatPracticeSetupVersesOnce(env); } catch (e) {}
    try { await builtToShineCountsOnce(env); } catch (e) {}
    try { await fixHeatherNameOnce(env); } catch (e) {}
    try { await fixHeatherNameByNameOnce(env); } catch (e) {}
    try { await updateGiveThanksEmailsOnce(env); } catch (e) {}
    try { await renameLadiesTableOnce(env); } catch (e) {}
    try { await fillBeginningsBodiesOnce(env); } catch (e) {}
    try { await sendBethCorrectedEmailOnce(env); } catch (e) {}
    try { await sendProverbsTrackConfirmOnce(env); } catch (e) {}
    try { await setBethYourTableOnce(env); } catch (e) {}
    try { await countProverbsTracksOnce(env); } catch (e) {}
    try { await countBookAnnouncementOnce(env); } catch (e) {}
    try { await seedProverbsSoloOnce(env); } catch (e) {}
    try { await proverbsVoiceOnce(env); } catch (e) {}
    try { await proverbsDay1AuditOnce(env); } catch (e) {}
    try { await heatherSignupCheckOnce(env); } catch (e) {}
    try { await remapGuidedNotesOnce(env); } catch (e) { console.error("Guided notes remap:", e.message); }
    try { await rematchGuidedHighlightsOnce(env); } catch (e) { console.error("Guided notes rematch:", e.message); }
    try { await rematchGuidedLooseOnce(env); } catch (e) { console.error("Guided notes loose:", e.message); }
    try { await btsAnnouncementTick(env); } catch (e) { console.error("BTS announcement:", e.message); }
    try { await gospelsEmailFixesOnce(env, diagPut); } catch (e) { console.error("Gospels email fixes:", e.message); }
    try { await beginningsJanuaryOnce(env, diagPut); } catch (e) { console.error("Beginnings January:", e.message); }
    try { await beginningsWelcomeCheckOnce(env, diagPut); } catch (e) { console.error("Beginnings welcome check:", e.message); }
    try { await firstPeter28DaysOnce(env, diagPut); } catch (e) { console.error("First Peter 28:", e.message); }
    try { await groupLinkCheckOnce(env, diagPut); } catch (e) { console.error("Group link check:", e.message); }
    try { await groupLinkCheckSummaryOnce(env, diagPut); } catch (e) { console.error("Group link summary:", e.message); }
    // The two main sends fire at both UTC hours (summer and winter) and run only
    // on the one that is the right Eastern hour, so they stay at 6:05am and
    // 8:05am Eastern all year (December 5 2026; before that they ran at 5:05am
    // and 7:05am from November to March). On the other hour they do nothing.
    const etNow = etParts(event.scheduledTime);
    const challengeSend = event.cron === "5 10,11 * * *" && etNow.hour === 6;
    const blogSend = event.cron === "5 12,13 * * *" && etNow.hour === 8;
    if (event.cron === "5 10,11 * * *" || event.cron === "5 12,13 * * *") {
      if (!challengeSend && !blogSend) {
        // The off-season hour: nothing to send.
      } else if (challengeSend) {
      // 6:05am ET - challenge emails
      await sendChallengeEmails(env);
      await sendSpecialEmails(env);
      await sendDripEmails(env);
      await sendFollowUpEmails(env);
      try { await sendComebackNote(env); } catch (e) {}
      await sendHeatherDigest(env);
      await sendGroupDigests(env);
      // Beatitudes recruitment: morning emails (9am ET on scheduled dates)
      try { await sendBeatitudesRecruitment(env); } catch (e) { console.error("Beat recruit email error:", e.message); }
      // Check rates from previous recruitment sends
      try { await checkBeatitudesRecruitRates(env); } catch (e) {}
      } else {
      // 8:05am ET - blog notification + traffic digest (FB blog post is inside sendBlogNotification)
      await sendBlogNotification(env);
      await sendTrafficDigest(env);
      }
    } else {
      // One shared trigger covers FB promo times and Saturday gift post times.
      // Promo: 11:05am ET Tue/Sat, 6:05pm ET Thu/Sun.
      // Gift:  8:23am ET Sat, 7:45pm ET Sat.
      // Extra cron firings just fall through.
      // Everything here goes by Eastern time (Heather, December 5 2026: "all on
      // the same hour"). These used to be fixed UTC hours, which match Eastern
      // only in summer, so from November 1 each one ran an hour early. The cron
      // fires at both the summer and the winter UTC hour for each slot; only the
      // one that is the right Eastern time matches below.
      const et = etParts(event.scheduledTime);
      const etH = et.hour, etM = et.minute, day = et.day; // day: 0 = Sunday
      const giftMorning = day === 6 && etH === 8 && etM === 23;
      const giftEvening = day === 6 && etH === 19 && etM === 45;
      const nightNudge = (etH === 21 || etH === 22) && etM === 5; // 9:05pm, 10:05pm sweep
      // Beatitudes recruitment (August 2026, finished): 4:30pm social posts and
      // the Aug 31 evening email. Both check their own dates and do nothing now.
      const beatSocial = etH === 16 && etM === 30;
      const beatEveningEmail = (etH === 18 || etH === 19) && etM === 5;
      if (beatSocial) {
        try { await postBeatitudesRecruitment(env); } catch (e) { console.error("Beat recruit social error:", e.message); }
      } else if (beatEveningEmail) {
        // From August to December 2026 this branch swallowed the Thursday/Sunday
        // 6:05pm promo, so it never posted. Heather asked for it back
        // (December 5 2026), so it runs here. /api/diag "promo dates" shows
        // which days have posted.
        try { await sendBeatitudesRecruitment(env); } catch (e) {}
        if (etH === 18 && (day === 0 || day === 4)) await postFbPromo(env);
        if (etH === 18) { try { await sendBlogNotification(env); } catch (e) {} } // blog retry slot
      } else if (nightNudge) {
        await sendFirstDaysNudge(env);
        // Streak savers go out on the 10pm pass only
        if (etH === 22) {
          try { await sendStreakSaver(env); } catch (e) {}
        }
      } else if (giftMorning || giftEvening) {
        await postGiftPost(env, giftMorning ? 'morning' : 'evening');
      } else {
        // Minute check matters: this trigger also fires at :23 and :45 for
        // the gift-post times, and matching on hour alone posted three times.
        const morningPost = etH === 11 && etM === 5 && (day === 2 || day === 6);
        if (morningPost) await postFbPromo(env);
        // Blog email retries: if the 8:05 send found the post not live yet,
        // these slots pick it up once it publishes. Guarded once per day.
        const blogRetry = (etH === 8 || etH === 11 || etH === 18) && (etM === 5 || etM === 23 || etM === 45);
        if (blogRetry) {
          try { await sendBlogNotification(env); } catch (e) {}
        }
      }
    }
    // What the Add to Cart series has stored from November on: date, weekday,
    // slot, posted or waiting. No post wording, because /api/diag is public.
    try { await giftPostsReport(env); } catch (e) {}
    try { await promoDatesReport(env); } catch (e) {}
    // Last, so it never delays an email send. Runs at most every 20 minutes.
    try {
      // Same link and token as the unsubscribe links in every email.
      const prefsUrl = env.NOTIFY_SECRET ? async (e) => `${SITE}/api/unsubscribe?email=${encodeURIComponent(e)}&token=${await hmacHex(env.NOTIFY_SECRET, e)}` : null;
      await brevoListSync(env, { loadBlockedEmails, diagPut, prefsUrl });
    } catch (e) { console.error("Brevo sync:", e.message); try { await diagPut(env, "brevo sync", "exception: " + String(e.message || e).slice(0, 200)); } catch (e2) {} }
  },
};

// ─── Daily Digest for Heather ────────────────────────────────────────────────

async function sendHeatherDigest(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;

  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const dayOfWeek = new Date(easternDate + "T12:00:00").getDay();
  // Weekly digest on Mondays only
  if (dayOfWeek !== 1) return;

  // Look back 7 days for the weekly digest
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const since = weekAgo + "T00:00:00";

  let sections = [];

  // New challenge signups since yesterday
  try {
    const r = await env.DB.prepare(
      "SELECT name, email, track, challenge, created_at FROM challenge_signups WHERE created_at >= ? ORDER BY created_at DESC"
    ).bind(since).all();
    const signups = r.results || [];
    if (signups.length > 0) {
      const TRACK_LABELS = { 'full-bible': 'Bible 31d', 'new-testament': 'NT 31d', 'chronological': 'Chrono 31d', 'bible-90': 'Bible 3mo', 'chrono-90': 'Chrono 3mo', 'ot-90': 'OT 3mo', 'nt-90': 'NT 3mo', 'james': 'James', 'first-peter': '1 Peter', 'niv': 'Beatitudes NIV', 'esv': 'Beatitudes ESV', 'nlt': 'Beatitudes NLT', 'kjv': 'Beatitudes KJV', 'family': 'Proverbs (Family)', 'your-table': 'Proverbs (Your Table)', 'one-psalm': 'A psalm a day', 'all-psalms': 'All 150 psalms', 'four-gospels': 'Four Gospels', 'luke': 'Luke', 'abc': 'ABC', 'genesis': 'Genesis' };
      const CHALLENGE_LABELS = { 'july-2026': 'Bible Challenge', 'august-james-2026': 'One Book Deep', 'september-beatitudes-2026': 'Beatitudes', 'october-proverbs-2026': 'Proverbs', 'november-thanks-2026': 'Give Thanks', 'december-gospels-2026': 'God With Us', 'obd-first-peter': 'Living Hope', 'abc-memory-2027': 'ABC Memory', 'beginnings-genesis': 'Beginnings' };
      let list = signups.map(s => s.name + " - " + (CHALLENGE_LABELS[s.challenge] || s.challenge) + " (" + (TRACK_LABELS[s.track] || s.track) + ")").join("\n");
      sections.push("CHALLENGE SIGNUPS (" + signups.length + ")\n" + list);
    }
  } catch (e) {}

  // New subscribers
  try {
    const r = await env.DB.prepare(
      "SELECT email, created_at FROM subscribers WHERE created_at >= ? AND active = 1 ORDER BY created_at DESC"
    ).bind(since).all();
    const subs = r.results || [];
    if (subs.length > 0) {
      sections.push("NEW SUBSCRIBERS (" + subs.length + ")\n" + subs.map(s => s.email).join("\n"));
    }
  } catch (e) {}

  // Contact submissions
  try {
    const r = await env.DB.prepare(
      "SELECT name, email, reason, message, created_at FROM contact_submissions WHERE created_at >= ? ORDER BY created_at DESC"
    ).bind(since).all();
    const contacts = r.results || [];
    if (contacts.length > 0) {
      let list = contacts.map(c => c.name + " (" + (c.reason || "General") + ") - " + (c.message || "").slice(0, 80)).join("\n");
      sections.push("CONTACT SUBMISSIONS (" + contacts.length + ")\n" + list);
    }
  } catch (e) {}

  // Launch team signups
  try {
    const r = await env.DB.prepare(
      "SELECT name, email, created_at FROM launch_team WHERE created_at >= ? ORDER BY created_at DESC"
    ).bind(since).all();
    const lt = r.results || [];
    if (lt.length > 0) {
      sections.push("LAUNCH TEAM (" + lt.length + ")\n" + lt.map(m => m.name + " - " + m.email).join("\n"));
    }
  } catch (e) {}

  if (sections.length === 0) {
    console.log("Digest: nothing new this week.");
    return;
  }

  const body = "Good morning, Heather. Here is your weekly summary.\n\n" + sections.join("\n\n") + "\n\nView your full dashboard:\nhttps://heatherlynwilson.com/admin.html";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather" }],
        subject: "Weekly Digest: " + sections.reduce((n, s) => { const m = s.match(/\((\d+)\)/); return n + (m ? parseInt(m[1]) : 0); }, 0) + " new this week",
        textContent: body,
      }),
    });
    console.log("Digest sent to Heather.");
  } catch (e) {
    console.error("Digest send failed:", e.message);
  }
}

// ─── Group Join Digests (for creators who opted into daily digest) ───────────

async function sendGroupDigests(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const since = yesterday + "T00:00:00";

  // Find group creators who chose digest mode
  try {
    const digestCreators = await env.DB.prepare(`
      SELECT gm.email, gm.name, gm.group_id, cg.name as group_name
      FROM group_members gm
      JOIN challenge_groups cg ON cg.id = gm.group_id
      WHERE gm.notify_digest = 1 AND cg.created_by_email = gm.email
    `).all();

    if (!digestCreators.results || !digestCreators.results.length) return;

    const secret = env.NOTIFY_SECRET || "challenge-secret";
    const gdOptouts = await loadEmailOptouts(env);

    const gdBlocked = await loadBlockedEmails(env);
    for (const creator of digestCreators.results) {
      if (gdBlocked.has(String(creator.email || '').toLowerCase())) continue;
      if (gdOptouts.group.has(creator.email)) continue;
      // Find new members who joined since yesterday
      const newMembers = await env.DB.prepare(
        "SELECT name FROM group_members WHERE group_id = ? AND joined_at >= ? AND email != ?"
      ).bind(creator.group_id, since, creator.email).all();

      if (!newMembers.results || !newMembers.results.length) continue;

      const names = newMembers.results.map(m => m.name || "Someone");
      const dashToken = await hmacHex(secret, creator.email + ":challenge:2027-07-01");
      const dashUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(creator.email)}&token=${dashToken}`;
      const instantUrl = `${SITE}/api/group-notify?email=${encodeURIComponent(creator.email)}&token=${dashToken}&group=${creator.group_id}&mode=instant`;

      const subject = names.length === 1
        ? names[0] + " joined your group yesterday"
        : names.length + " people joined your group yesterday";

      const body = `Good morning, ${creator.name || "friend"}.\n\n${names.length === 1 ? names[0] + " joined" : names.join(", ") + " joined"} "${creator.group_name}" since yesterday.\n\nOpen your dashboard to see your group.`;

      try {
        await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
            to: [{ email: creator.email, name: creator.name || "friend" }],
            subject: subject,
            htmlContent: `<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;"><tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;"><span style="color:#fff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span></td></tr>
<tr><td style="padding:36px 32px 24px;">
<p style="margin:0 0 16px;font-size:20px;color:#1f2937;font-weight:600;font-family:Georgia,serif;">Your group "${creator.group_name}" is growing!</p>
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${names.join(", ")} joined since yesterday.</p>
</td></tr>
<tr><td style="padding:0 32px 32px;" align="center">
<a href="${dashUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#fff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">See Your Group</a>
</td></tr>
<tr><td style="padding:12px 32px 24px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;">Want instant notifications instead? <a href="${instantUrl}" style="color:#b85638;">Switch back to instant</a></p>
</td></tr>
</table></td></tr></table></body></html>`,
          }),
        });
      } catch (e) {}
    }
  } catch (e) {
    console.error("Group digest error:", e.message);
  }
}

// ─── Blog Notification (no GitHub token needed) ─────────────────────────────

// Every social posting failure lands in diag_log (readable at /api/diag),
// so problems are visible even when alert emails go unread.
async function diagPut(env, k, v) {
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
    await env.DB.prepare(
      "INSERT INTO diag_log (k, v, at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
    ).bind(k, String(v).slice(0, 300), String(v).slice(0, 300)).run();
  } catch (e) {}
}

async function sendBlogNotification(env, testEmail) {
  if (!env.BREVO_API_KEY || !env.DB) {
    console.log("No BREVO_API_KEY or DB, skipping blog notification.");
    return;
  }

  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const dayOfWeek = new Date(easternDate + "T12:00:00").getDay(); // 0=Sun
  const isMWF = dayOfWeek === 1 || dayOfWeek === 3 || dayOfWeek === 5;
  const isMonday = dayOfWeek === 1;

  // No blog emails on non-MWF days (unless Monday digest)
  if (!isMWF && !isMonday) {
    console.log("Not a blog email day, skipping.");
    return;
  }

  // Fetch both manifests: schedule.json (upcoming posts still in the queue)
  // and published.json (posts that already published today or earlier).
  // The publish workflow runs at 7am ET and removes today's post from
  // schedule.json, so by the time this cron fires at 8:05am the post is
  // only in published.json. We check both to handle either timing.
  let schedulePosts = [];
  let publishedPosts = [];
  const fetches = await Promise.allSettled([
    fetch(SITE + "/content-queue/schedule.json", { headers: { "User-Agent": "hlw-cron" } }),
    fetch(SITE + "/content-queue/published.json", { headers: { "User-Agent": "hlw-cron" } }),
  ]);
  if (fetches[0].status === "fulfilled" && fetches[0].value.ok) {
    try { schedulePosts = (await fetches[0].value.json()).posts || []; } catch (e) {}
  }
  if (fetches[1].status === "fulfilled" && fetches[1].value.ok) {
    try { publishedPosts = (await fetches[1].value.json()).posts || []; } catch (e) {}
  }

  // Today's post: check published.json first (reliable after publish
  // workflow runs), then schedule.json as fallback (if publish hasn't
  // run yet).
  const todayPost = publishedPosts.find(p => p.publish_date === easternDate)
    || schedulePosts.find(p => p.publish_date === easternDate);

  // This week's posts for the Monday digest: merge both sources, deduped.
  let weekPosts = [];
  if (isMonday) {
    const sevenAgo = new Date(easternDate + "T00:00:00");
    sevenAgo.setDate(sevenAgo.getDate() - 7);
    const sevenAgoStr = sevenAgo.toISOString().slice(0, 10);
    // Previous Mon–Sun only (not today's post — that gets a separate nudge below)
    const inRange = p => p.publish_date >= sevenAgoStr && p.publish_date < easternDate;
    const seen = new Set();
    for (const p of [...publishedPosts, ...schedulePosts]) {
      if (p.slug && !seen.has(p.slug) && inRange(p)) {
        weekPosts.push(p);
        seen.add(p.slug);
      }
    }
    weekPosts.sort((a, b) => String(b.publish_date || "").localeCompare(String(a.publish_date || "")));
  }

  if (!todayPost && !weekPosts.length) {
    console.log("No blog content to send today.");
    return;
  }

  // Never announce a page that is not live yet. The publish workflow can
  // run late, so this send retries from the shared trigger slots until
  // the post actually exists on the site.
  if (todayPost && isMWF) {
    try {
      const live = await fetch(`${SITE}/blog/${todayPost.slug}.html`, { method: "HEAD" });
      if (!live.ok) { console.log("Today's post is not live yet; retrying later."); return; }
    } catch (e) { console.log("Could not verify today's post; retrying later."); return; }
  }

  // One send per day across the 8:05 attempt and every retry slot.
  // Aug 3 2026: that morning's send went out before this guard existed,
  // so the rest of that day is skipped to avoid a double send.
  if (!testEmail) {
    try {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS fb_post_log (slot TEXT PRIMARY KEY)").run();
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO fb_post_log (slot) VALUES (?)")
        .bind("blogmail-" + easternDate).run();
      if (!ins.meta || ins.meta.changes === 0) { console.log("Blog emails already sent today."); return; }
    } catch (e) {}
  }

  // Auto-post to Facebook Page when a new blog post publishes (as a photo post)
  if (!testEmail && todayPost && isMWF && env.FB_PAGE_TOKEN) {
    try {
      const postUrl = `${SITE}/blog/${todayPost.slug}.html`;
      // Per-post branded image (title + verse baked in), generated ahead of
      // publish day by scripts/generate_fb_blog_images.py. Fall back to the
      // plain template if the per-post image is missing.
      let imageUrl = `${SITE}/images/blog-fb/${todayPost.slug}.png`;
      try {
        const head = await fetch(imageUrl, { method: "HEAD" });
        if (!head.ok) imageUrl = `${SITE}/images/fb-template-blog.png`;
      } catch (e) {
        imageUrl = `${SITE}/images/fb-template-blog.png`;
      }
      const verseText = todayPost.verse ? "\n\n" + todayPost.verse + (todayPost.verse_ref ? "\n" + todayPost.verse_ref : "") : "";
      const msgText = (todayPost.title || "") + verseText + "\n\n" + (todayPost.excerpt || "") + "\n\nRead the full post:\n" + postUrl;
      const fbRes = await fetch(`https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `message=${encodeURIComponent(msgText)}&url=${encodeURIComponent(imageUrl)}&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`,
      });
      if (fbRes.ok) {
        console.log("Facebook post published for: " + todayPost.slug);
      } else {
        const fbErr = await fbRes.text();
        console.error("Facebook post failed:", fbErr);
        await diagPut(env, "fail:fb blog", "HTTP " + fbRes.status + ": " + fbErr.slice(0, 250));
        // Any failure gets reported with Facebook's actual reason, so a
        // permission problem never hides behind a generic "expired" guess.
        if (env.BREVO_API_KEY) {
          try {
            await fetch("https://api.brevo.com/v3/smtp/email", {
              method: "POST",
              headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
              body: JSON.stringify({
                sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
                to: [{ email: "heather@givesendgo.com", name: "Heather" }],
                subject: "Today's blog did not post to Facebook",
                textContent: "This morning's blog (" + (todayPost.title || todayPost.slug) + ") published to the website, but the Facebook cross-post failed. Facebook said:\n\n" + fbErr.slice(0, 400) + "\n\nIf that mentions permissions or the token: go to developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate a new token, and store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron\n\nYour blog and subscriber emails are unaffected. Only the Facebook cross-post missed.",
              }),
            });
          } catch (e2) {}
        }
      }
    } catch (e) { console.error("Facebook post error:", e.message); await diagPut(env, "fail:fb blog", "exception: " + e.message); }
  }

  // Auto-post to X alongside Facebook. Sleeps until the X keys are stored.
  if (todayPost && isMWF && xConfigured(env)) {
    try {
      const postUrl = `${SITE}/blog/${todayPost.slug}.html`;
      const xRes = await xPostTweet(env, xTweetText(todayPost, postUrl));
      if (xRes.ok) {
        console.log("X post published for: " + todayPost.slug);
      } else {
        const xErr = await xRes.text();
        console.error("X post failed:", xErr);
        await diagPut(env, "fail:x blog", "HTTP " + xRes.status + ": " + xErr.slice(0, 250));
        if (env.BREVO_API_KEY) {
          try {
            await fetch("https://api.brevo.com/v3/smtp/email", {
              method: "POST",
              headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
              body: JSON.stringify({
                sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
                to: [{ email: "heather@givesendgo.com", name: "Heather" }],
                subject: "Today's blog did not post to X",
                textContent: "This morning's blog (" + (todayPost.title || todayPost.slug) + ") published to the website, but the X post failed. X said:\n\n" + xErr.slice(0, 400) + "\n\nIf that mentions permissions: on developer.x.com make sure the app is set to Read and write, then regenerate the Access Token and Secret and store the new pair.\n\nYour blog, emails, and Facebook post are separate; only the X post missed.",
              }),
            });
          } catch (e2) {}
        }
      }
    } catch (e) { console.error("X post error:", e.message); }
  }

  // Auto-post to LinkedIn alongside Facebook and X.
  if (todayPost && isMWF && liConfigured(env)) {
    try {
      const postUrl = `${SITE}/blog/${todayPost.slug}.html`;
      const liRes = await liPost(env, (todayPost.title || "") + "\n\n" + (todayPost.excerpt || ""), postUrl, todayPost.title || "HeatherLynWilson.com");
      if (liRes.ok || liRes.status === 201) {
        console.log("LinkedIn post published for: " + todayPost.slug);
      } else {
        const liErr = await liRes.text();
        console.error("LinkedIn post failed:", liErr);
        await diagPut(env, "fail:li blog", "HTTP " + liRes.status + ": " + liErr.slice(0, 250));
        try {
          const hs = [];
          liRes.headers.forEach((v, k) => { if (/^x-li|^x-restli|www-authenticate/i.test(k)) hs.push(k + "=" + v.slice(0, 120)); });
          await diagPut(env, "li fail headers", hs.join("; ") || "none");
        } catch (e) {}
        // Any failure gets reported with LinkedIn's actual reason.
        if (env.BREVO_API_KEY) {
          try {
            await fetch("https://api.brevo.com/v3/smtp/email", {
              method: "POST",
              headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
              body: JSON.stringify({
                sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
                to: [{ email: "heather@givesendgo.com", name: "Heather" }],
                subject: "Today's blog did not post to LinkedIn",
                textContent: "This morning's blog (" + (todayPost.title || todayPost.slug) + ") published to the website, but the LinkedIn post failed (HTTP " + liRes.status + "). LinkedIn said:\n\n" + liErr.slice(0, 400) + "\n\nIf that mentions the token or a 401: generate a new access token with w_member_social scope at the LinkedIn Developer Portal and store it with: npx wrangler secret put LINKEDIN_ACCESS_TOKEN --name blog-publish-cron\n\nOtherwise send me the exact words above and I will fix it. Your blog, emails, and other platforms are unaffected.",
              }),
            });
          } catch (e2) {}
        }
      }
    } catch (e) { console.error("LinkedIn post error:", e.message); }
  }


  // Get active subscribers + their blog_daily preference
  let subscribers;
  if (testEmail) {
    // Test mode: send only to the specified email as a weekly subscriber
    subscribers = [{ email: testEmail, blog_daily: 0 }];
  } else {
    try {
      const q = await env.DB.prepare(
        "SELECT s.email, COALESCE(p.blog_daily, 0) as blog_daily FROM subscribers s LEFT JOIN email_prefs p ON p.email = s.email WHERE s.unsubscribed_at IS NULL"
      ).all();
      subscribers = dedupeByEmail(q.results, await loadBlockedEmails(env));
    } catch (e) {
      console.error("Could not query subscribers:", e.message);
      return;
    }
  }

  if (!subscribers.length) {
    console.log("No active subscribers.");
    return;
  }

  const secret = env.NOTIFY_SECRET || "";
  let sent = 0, errors = 0;

  // Monday: send weekly digest to non-daily subscribers, daily post to daily subscribers
  // MWF (non-Monday): send only to daily subscribers
  for (let i = 0; i < subscribers.length; i += 10) {
    const batch = subscribers.slice(i, i + 10);
    const promises = batch.map(async (row) => {
      const isDaily = !!row.blog_daily;
      const unsubToken = await hmacHex(secret, row.email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(row.email)}&token=${unsubToken}`;
      const dailyOptUrl = `${SITE}/api/blog-pref?email=${encodeURIComponent(row.email)}&token=${unsubToken}&mode=daily`;
      const weeklyOptUrl = `${SITE}/api/blog-pref?email=${encodeURIComponent(row.email)}&token=${unsubToken}&mode=weekly`;

      let subject, html;

      if (isDaily && todayPost && isMWF) {
        // Daily subscriber gets individual post
        subject = todayPost.title;
        const postUrl = `${SITE}/blog/${todayPost.slug}.html`;
        html = buildBlogEmail(todayPost.title, todayPost.excerpt, postUrl, unsubUrl, weeklyOptUrl);
      } else if (!isDaily && isMonday && weekPosts.length) {
        // Weekly subscriber gets Monday digest
        subject = weekPosts.length === 1
          ? "What you missed: " + weekPosts[0].title
          : "What you missed (" + weekPosts.length + " new posts)";
        html = buildBlogDigestEmail(weekPosts, unsubUrl, dailyOptUrl, todayPost);
      } else {
        return; // Nothing to send to this subscriber today
      }

      try {
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
            to: [{ email: row.email }],
            subject,
            htmlContent: html,
          }),
        });
        if (res.ok) sent++;
        else errors++;
      } catch (e) { errors++; }
    });
    await Promise.allSettled(promises);
  }

  console.log(`Blog notification: ${sent} sent, ${errors} errors, ${subscribers.length} total subscribers.`);
  await diagPut(env, "sent:blog", new Date().toISOString().slice(0, 10) + ": " + sent + " of " + subscribers.length + " subscribers");
}

function buildBlogEmail(title, excerpt, postUrl, unsubUrl, weeklyOptUrl) {
  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">HeatherLynWilson.com</span>
</td></tr>
<tr><td style="padding:36px 32px 24px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">${htmlEscape(title)}</h1>
<p style="margin:0 0 24px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">${htmlEscape(excerpt)}</p>
<a href="${postUrl}" style="display:inline-block;padding:12px 28px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;">Read the full post</a>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving each post the day it publishes. <a href="${weeklyOptUrl}" style="color:#6b7280;">Switch to a weekly digest instead</a>.<br>
<a href="${unsubUrl}" style="color:#6b7280;">Manage all email preferences</a></p>
</td></tr>
</table>
</td></tr></table></body></html>`);
}

function buildBlogDigestEmail(posts, unsubUrl, dailyOptUrl, todayPost) {
  const postRows = posts.map(p => {
    const url = `${SITE}/blog/${p.slug}.html`;
    return `<tr><td style="padding:20px 0;border-bottom:1px solid #e5e0d5;">
<h2 style="margin:0 0 8px;font-size:20px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;"><a href="${url}" style="color:#1f2937;text-decoration:none;">${htmlEscape(p.title)}</a></h2>
<p style="margin:0 0 12px;font-size:15px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">${htmlEscape(p.excerpt || "")}</p>
<a href="${url}" style="color:#b85638;font-size:14px;font-weight:600;font-family:-apple-system,sans-serif;text-decoration:none;">Read &rarr;</a>
</td></tr>`;
  }).join("");

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">HeatherLynWilson.com</span>
<span style="float:right;color:#c8a365;font-size:13px;font-family:-apple-system,sans-serif;font-weight:600;padding-top:4px;">WEEKLY DIGEST</span>
</td></tr>
<tr><td style="padding:36px 32px 8px;">
<p style="margin:0 0 8px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Here is what went up on the blog last week:</p>
</td></tr>
<tr><td style="padding:0 32px 24px;">
<table width="100%" cellpadding="0" cellspacing="0">${postRows}</table>
</td></tr>
${todayPost ? `<tr><td style="padding:20px 32px;background:#faf6ef;border-top:1px solid #e5e0d5;">
<p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#b85638;font-family:-apple-system,sans-serif;letter-spacing:0.3px;">NEW TODAY</p>
<p style="margin:0 0 10px;font-size:16px;font-family:Georgia,serif;color:#1f2937;line-height:1.3;"><a href="${SITE}/blog/${todayPost.slug}.html" style="color:#1f2937;text-decoration:none;">${htmlEscape(todayPost.title)}</a></p>
<a href="${SITE}/blog/${todayPost.slug}.html" style="color:#b85638;font-size:14px;font-weight:600;font-family:-apple-system,sans-serif;text-decoration:none;">Read today's post &rarr;</a>
</td></tr>` : ''}
<tr><td style="padding:16px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You get this digest once a week on Monday. <a href="${dailyOptUrl}" style="color:#b85638;font-weight:600;">Want each post the day it publishes?</a><br>
<a href="${unsubUrl}" style="color:#6b7280;">Manage all email preferences</a></p>
</td></tr>
</table>
</td></tr></table></body></html>`);
}

// ─── Facebook Promo Posts (non-blog days) ────────────────────────────────────
// On Tue/Thu/Sat/Sun, post one rotating promo to FB: challenge invites + books.
// Uses day-of-year to cycle through the pool so each post gets equal rotation.

// Challenge promos: 3 variations per challenge, only the next upcoming one is used
const FB_CHALLENGE_PROMOS = {
  "obd-first-peter": {
    start: "2027-02-01",
    link: SITE + "/challenge-first-peter",
    image: SITE + "/images/og-challenge-v2.png",
    posts: [
      "Living Hope starts February 1st.\n\nRead the book of 1 Peter every single day for 28 days. Same five chapters, twenty-eight times. Peter wrote it to people who were scattered and struggling, and the word he keeps handing them is hope.\n\nJoin us. It is free.",
      "Read less. Read deeper.\n\nWhat would happen if you read the same five chapters of the Bible every day for a month? That is One Book Deep. In February it is 1 Peter. Every day. For 28 days.\n\nEach day you write down where you need the hope. By day 28 you have a journal of everywhere you needed it and where it showed up.",
      "Peter says to always be ready to give the reason for the hope you have.\n\nCould you answer that right now, in your own words?\n\nLiving Hope starts February 1st. 1 Peter, every day, for a month. Bring a friend and read it together."
    ]
  },
  "august-james-2026": {
    start: "2026-08-01",
    link: SITE + "/challenge-james",
    images: [
      SITE + "/images/promo-james-start.jpg",
      SITE + "/images/promo-james-deeper.jpg",
      SITE + "/images/promo-read-together.jpg"
    ],
    posts: [
      "One Book Deep starts August 1st.\n\nRead the book of James every single day for 31 days. Same five chapters, thirty-one times. Repetition is how the Word gets from your head to your heart.\n\nJoin us. It is free.",
      "Read less. Read deeper.\n\nWhat would happen if you read the same five chapters of the Bible every day for a month? That is the One Book Deep challenge. James. Every day. For 31 days. By the end it will be part of you.\n\nStarts August 1st.",
      "Do not read alone. Read together.\n\nStart a group with your friends, your small group, your family. Everyone reads James together. You see who checked in. You cheer each other on.\n\nOne Book Deep starts August 1st."
    ]
  },
  "september-beatitudes-2026": {
    start: "2026-09-01",
    link: SITE + "/challenge-beatitudes",
    image: SITE + "/images/og-challenge-v2.png",
    posts: [
      "What if you memorized the Beatitudes this September?\n\nHide It In Your Heart: 30 days, one line at a time, a memory game on your dashboard that hides more words each day. By Day 30 you say the whole passage from memory.\n\nPick your translation and join us.",
      "Once Scripture is in you, no one can take it. It is there in the hard moments, the waiting, the times you do not know what to pray.\n\nThis September, memorize the Beatitudes with me. One line at a time. 30 days. Join us.",
      "Blessed are the poor in spirit, for theirs is the kingdom of heaven.\n\nWhat if you knew those words by heart? All of them. By the end of September.\n\nHide It In Your Heart starts September 1st. Pick your translation and let's go."
    ]
  },
  "october-proverbs-2026": {
    start: "2026-10-01",
    link: SITE + "/challenge-proverbs",
    image: SITE + "/images/know-go-bible-challenge.jpg",
    posts: [
      "What if your family read one chapter of Proverbs together every day in October?\n\nAround the Table gives you the chapter, questions for your kids by age, and one small family challenge. Ten minutes. No table required. The car works fine.",
      "Thirty-one days of Proverbs will put more wisdom in your kids than a year of lectures.\n\nAround the Table starts October 1st. One chapter a day, questions by age, one family challenge. Ten minutes wherever you are.",
      "You do not need a quiet house or a formal dinner to do family devotions.\n\nAround the Table works at breakfast, in the car, or wherever your family actually is. One Proverbs chapter, ten minutes, and real conversation that counts.\n\nStarts October 1st."
    ]
  },
  "november-thanks-2026": {
    start: "2026-11-01",
    link: SITE + "/challenge-thanks",
    image: SITE + "/images/og-challenge-v2.png",
    posts: [
      "This November: one psalm a day, one short note from me, and three things you are thankful for.\n\nBy the end your list will be ninety long, and you can read it at the table.\n\nGive Thanks starts November 1st.",
      "What if you spent November building a gratitude list instead of a wish list?\n\nGive Thanks: a psalm a day, a gratitude prompt, and by Thanksgiving you have ninety things written down. Join us.",
      "Ninety things you are thankful for, written down, by Thanksgiving.\n\nThat is Give Thanks. One psalm a day. Three things on your list. Five quiet minutes that will change your November.\n\nStarts November 1st."
    ]
  },
  "december-gospels-2026": {
    start: "2026-12-01",
    link: SITE + "/challenge-gospels",
    image: SITE + "/images/og-challenge-v2.png",
    posts: [
      "This December, read the Gospels with me.\n\nMark shows you what Jesus did. John tells you who He is. Matthew proves He is the promised King. And Luke sits you at the manger on Christmas Eve.\n\nOr just read Luke, one chapter a day, and finish by Christmas Eve.",
      "What if this Christmas you knew exactly who that baby was?\n\nGod With Us: all four Gospels in December, ending at the manger on Christmas Eve. Or just Luke, one chapter a day.\n\nStarts December 1st.",
      "By Christmas Eve you will have read every word Jesus spoke, every miracle, every parable, every moment from the cross to the empty tomb.\n\nGod With Us starts December 1st. Fifteen minutes a day. Join us."
    ]
  }
};

// Book promos (always available, rotate evenly)
const FB_BOOK_PROMOS = [
  {
    message: "What happens when you say yes to God, and everything gets harder?\n\nWhen five foster children from hard places showed up at my door, I thought I was ready. What followed was a crash course in chaos, surrender, and the kind of obedience that doesn't come with applause.\n\nAre You That Dude's Girlfriend? is my story of learning to love like Jesus.",
    link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/",
    image: SITE + "/images/cover-dude-web.jpg"
  },
  {
    message: "As I pulled into my driveway, my front door swung open and five children rushed out to greet me.\n\nWith a smile, I asked, \"Hey, what are you all doing at my house?\" One of them looked me up and down and loudly asked, \"Are you that dude's girlfriend?\"\n\nThat moment changed everything. This is my story of learning to love like Jesus.",
    link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/",
    image: SITE + "/images/promo-dudes-gf.png"
  },
  {
    message: "I sat for a minute and then slowly I unbuckled my seatbelt, got out of my minivan and opened the trunk. It was the only way to reach Silas who was sitting in the middle of the back row, so yes, I climbed into the trunk of my own minivan to reach him.\n\nSome moments in fostering look nothing like what you imagined. This one changed me.",
    link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/",
    image: SITE + "/images/promo-dudes-gf-2.jpg"
  },
  {
    message: "If someone called you a banana, would that make you one?\n\nI Am NOT a Banana is a children's book about knowing who you are. When hurtful names start to make Kenzie question herself, her mom helps her see the truth: just because someone says something doesn't make it true.\n\nPerfect for kids learning that their identity is not defined by what others say.",
    link: "https://a.co/d/02cusvs8",
    image: SITE + "/images/cover-banana-web.jpg"
  },
  {
    message: "Your identity is not in what others say, but in who God says you are.\n\nWhen someone asks about the pin, share with them that their worth and identity are not found in what others say, but in who God says they are.\n\nI Am NOT a Banana. A children's book about knowing who you are.",
    link: "https://a.co/d/02cusvs8",
    image: SITE + "/images/promo-banana-pin.jpg"
  },
  {
    message: "You are not yellow. You do not have a peel. You are not a fruit.\n\nWhen people lie about you or call you names, remember: they might as well be calling you a banana. Your identity is not in what others say, but in who God says you are.\n\nI Am NOT a Banana. For every kid who needs to hear this.",
    link: "https://a.co/d/02cusvs8",
    image: SITE + "/images/promo-banana-card.png"
  },
  {
    message: "Plant seeds of faith early.\n\nYou Can't Hide the Fruit is a board book that brings the Fruit of the Spirit to life for kids through colorful illustrations and playful rhymes. Love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, and self-control as gifts from God that shine through them.\n\nFree with Kindle Unlimited.",
    link: "https://www.amazon.com/You-Cant-Hide-Fruit-Colorful-ebook/dp/B0GCV1N9FG",
    image: SITE + "/images/cover-fruit-web.jpg"
  },
  {
    message: "You can't plant hate and grow out love. So fill your heart with things above.\n\nBecause whatever's tucked inside your root will bloom and show up in your fruit.\n\nYou Can't Hide the Fruit. A Fruit of the Spirit board book for kids.",
    link: "https://www.amazon.com/You-Cant-Hide-Fruit-Colorful-ebook/dp/B0GCV1N9FG",
    image: SITE + "/images/promo-fruit-verse.png"
  },
  {
    message: "When the God of the universe speaks, we should listen and remember.\n\nI made a leather journal for exactly that. Soft cover, 100 lined pages. Perfect for prayer notes, sermon thoughts, or capturing the moments when God whispers truth to your heart.",
    link: SITE + "/books#journal",
    image: SITE + "/images/cover-journal.jpg"
  },
  {
    message: "\"That is the kind of God we serve. A God who is not shocked by our failures. A God who loves us too much to leave us stuck in them. A God who uses even our weakest, most broken moments to tell a bigger story of redemption.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q1.png"
  },
  {
    message: "\"When we live so concerned about what others think of us, we can quickly turn any uncomfortable moment into an approval-seeking mission.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q2.png"
  },
  {
    message: "\"If we're honest, we all wrestle with the desire to be noticed, to feel special, to be recognized and praised. Not just by people, but sometimes even by God.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q3.png"
  },
  {
    message: "\"Two little girls. Two very different prayers. One filled with aching reality. One filled with innocent hopes. Both heard by the same God, who cared deeply about both.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q4.png"
  },
  {
    message: "\"I told God I was tired. I did not want to keep loving people who hated me.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q5.png"
  },
  {
    message: "\"Because loving like Jesus does not make sense. It never has.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q6.png"
  },
  {
    message: "\"Chasing down a child who did not know how to trust love yet and showing up anyway. That is the Gospel.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q7.png"
  },
  {
    message: "\"I never thought I'd be the kind of mom who makes dessert just so I could take it away... but there we were.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q8.png"
  },
  {
    message: "\"The secret battles are the ones that shape our souls the most. Because they are the ones no one else sees. Only you and God know what is happening there.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q9.png"
  },
  {
    message: "\"I learned that loving like Jesus is not about being perfect. It is not about being strong enough or prepared enough or spiritual enough. It is simply about being willing.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.",
    link: "https://a.co/d/099u6QDX",
    image: SITE + "/images/promo-dudes-q10.png"
  },
  // Built to Shine launch series: the lies women leading in business believe.
  // Introducing the book ahead of its September release.
  {
    message: "My new book is coming this September, and I want to start introducing you to what is inside.\n\nBuilt to Shine is for the woman leading with faith in the business world. And it is built around the lies we quietly believe. This one runs deep: if I am doing this right, everything should feel balanced.\n\nNobody walking in real obedience feels balanced all the time. Some seasons God asks for more than feels tidy.\n\nDoes your life feel balanced right now? Be honest.",
    link: SITE + "/built-to-shine",
    image: SITE + "/images/promo-bts-lie-balance.jpg"
  },
  {
    message: "The lie sounds like this: I am not qualified enough to lead here.\n\nIt shows up as chasing credentials instead of calling. Constant comparison. Feeling too young, or not enough. Passing yourself over before anyone else can.\n\nHere is the truth I wrote a whole chapter about: you do not need to earn your seat. You were invited before you arrived.\n\nBuilt to Shine comes out this September. For the woman leading with faith in the business world.",
    link: SITE + "/built-to-shine",
    image: SITE + "/images/promo-bts-lie-legitimacy.jpg"
  },
  {
    message: "I have to hide my faith to be successful in business.\n\nI believed some version of that lie for years. Faith over here, work over there, and never let them touch. But God did not build you in compartments, and the version of you He built is the one your work actually needs.\n\nSo here is the question that chapter asks: what part of myself am I hiding?\n\nBuilt to Shine, my new book for women leading with faith in the business world, comes out this September.",
    link: SITE + "/built-to-shine",
    image: SITE + "/images/promo-bts-lie-compartments.jpg"
  },
  {
    message: "Somewhere along the way, a lot of us picked up this lie: men and women are competitors, not co-laborers.\n\nScripture tells a different story. We were built to build together. When I stopped seeing the people around the table as rivals, leading got lighter and better.\n\nThe question this chapter of Built to Shine asks: who do I see as the enemy?\n\nComing this September, for the woman leading with faith in the business world.",
    link: SITE + "/built-to-shine",
    image: SITE + "/images/promo-bts-lie-usthem.jpg"
  },
  {
    message: "The quietest lie of them all: what I am doing does not really matter.\n\nThe hidden faithfulness. The unseen obedience. The work nobody claps for. The enemy would love for you to believe none of it counts.\n\nIt counts. It has always counted. Did my obedience actually matter? That question gets a whole chapter in Built to Shine, and the answer might make you cry in a good way.\n\nComing this September. For the woman leading with faith in the business world.",
    link: SITE + "/built-to-shine",
    image: SITE + "/images/promo-bts-lie-smallimpact.jpg"
  },
];

// Engagement posts — questions that get people talking (no link, no image)
const FB_ENGAGEMENT = [
  {
    message: "What is one verse you keep coming back to no matter what season you are in?\n\nDrop it below. I want to read every single one.",
  },
  {
    message: "Be honest: what time of day do you actually read your Bible?\n\nMorning person? Night owl? Lunch break warrior? Car line theologian?",
  },
  {
    message: "What is the hardest part of reading the Bible consistently?\n\nI will go first: finding the quiet. My house has never once been silent at 6am.",
  },
  {
    message: "If you could sit down with one person from the Bible and ask them one question, who would it be and what would you ask?",
  },
  {
    message: "What book of the Bible changed your life the most and why?\n\nI will tell you mine in the comments.",
  },
  {
    message: "Fill in the blank: I used to think faith meant __________, but now I know it means __________.",
  },
  {
    message: "What is one thing your kids have taught you about God that no sermon ever could?",
  },
  {
    message: "Who is one person in your life who showed you what it looks like to love like Jesus? Tag them or tell us about them.",
  },
  {
    message: "Real talk: what is the kindest thing a stranger has ever done for you?\n\nI need some good stories today.",
  },
  {
    message: "If you could give one piece of advice to a woman just stepping into leadership for the first time, what would it be?",
  },
  // Built to Shine conversation starters, pulled from the lies the book names
  {
    message: "Be honest, women in business: have you ever felt like you had to leave your faith in the parking lot to be taken seriously at work?\n\nI am writing about this exact thing and I want to hear your story.",
  },
  {
    message: "Fill in the blank: as a woman leading with faith, the lie I have to fight hardest is __________.\n\nNot enough? Too much? Doesn't matter? Say it out loud. Naming it is half the battle.",
  },
  {
    message: "Does anyone actually have a balanced life? Or do we all just have seasons where something gets more of us than everything else?\n\nAsking for a book I wrote.",
  },
  {
    message: "Tell me about a woman of faith in business who inspires you. Your boss, your friend, your mom, you.\n\nTag her or tell us about her. Let's fill this comment section with women worth celebrating.",
  },
  {
    message: "What is one small, unseen thing you do faithfully that nobody claps for?\n\nThe hidden work counts. I want to hear about yours today.",
  },
  // This-or-that
  {
    message: "This or that, Bible edition: Old Testament or New Testament? And why?",
  },
  {
    message: "Psalms or Proverbs? Pick one and tell me why it wins.",
  },
  {
    message: "Morning Bible reading or night Bible reading? No wrong answer but I have opinions.",
  },
  {
    message: "David or Joseph? Which one's story hits you harder?",
  },
  {
    message: "Reading one book of the Bible over and over or reading straight through? I know which camp I am in.",
  },
  {
    message: "Sermon on the Mount or Sermon on the Plain? (Bonus points if you even knew there were two.)",
  },
  {
    message: "Paul's letters or the Gospels? Which ones do you reach for first?",
  },
  {
    message: "Ruth or Esther? Two women, two wildly different stories, both incredible.",
  },
  {
    message: "Memorize Scripture or journal Scripture? Which one sticks better for you?",
  },
  {
    message: "Audio Bible or physical Bible? And do not say both, pick one.",
  },
  // Finish the sentence
  {
    message: "Finish this sentence: The book of the Bible I have reread the most is __________ because __________.",
  },
  {
    message: "Finish this sentence: The Bible story I wish more people knew about is __________.",
  },
  {
    message: "Finish this sentence: When I do not know what to read, I always go back to __________.",
  },
  {
    message: "Finish this sentence: The verse I needed most this year was __________.",
  },
  {
    message: "Finish this sentence: If I could teach my kids one thing from the Bible it would be __________.",
  },
  {
    message: "Finish this sentence: The Bible character I relate to the most right now is __________ and I am not sure that is a good thing.",
  },
  // What are you reading / studying / praying
  {
    message: "What are you reading in the Bible right now? Not what you think you should be reading. What are you actually in?",
  },
  {
    message: "What is one thing you are praying about this week? You do not have to explain it. Just name it. I will pray with you.",
  },
  {
    message: "What book are you studying right now, on your own or with your church? I am always looking for what God is doing in other people's reading.",
  },
  {
    message: "Is there a passage you keep getting pulled back to lately? Sometimes God puts the same verses in front of you over and over for a reason.",
  },
  {
    message: "What are you learning about God right now that you did not understand a year ago?",
  },
  // Polls / future challenges and blog topics
  {
    message: "What book of the Bible would you want to do a reading challenge on? I have some ideas but yours are better.",
  },
  {
    message: "I write a blog three times a week. What do you want me to write about next?\n\nA. Faith and parenting\nB. Leading as a woman in business\nC. Studying the Bible when you do not know where to start\nD. Something else, tell me in the comments",
  },
  {
    message: "If I did a 30-day challenge on one of these, which would you actually do?\n\nA. Sermon on the Mount\nB. The book of Acts\nC. Philippians\nD. Genesis 1-25 (Abraham's whole story)\n\nI am genuinely deciding. Help me out.",
  },
  {
    message: "What topic do you wish more people talked about honestly from a faith perspective? That is probably what I should be writing about.",
  },
  // Recommendations
  {
    message: "What is one book, other than the Bible, that Christ-following women should read? Drop your recommendation below.",
  },
  {
    message: "I need a new podcast. What are you listening to that actually makes you think and not just fills the silence?",
  },
  {
    message: "What worship song has been on repeat for you lately? I am building a playlist and I want yours on it.",
  },
  {
    message: "Who is a speaker you have heard that made you think 'I need to hear everything this person has ever said'? Tag them or tell me their name.",
  },
  {
    message: "What is one book you have given away more than once because it was that good?",
  },
  {
    message: "Drop your favorite worship album below. Not just a song, the whole album. The one you can play start to finish.",
  },
  // Short shareable prayers
  {
    message: "Lord, give me the courage to obey even when I cannot see where it leads. Amen.\n\nShare this with someone who needs it today.",
  },
  {
    message: "God, help me to be faithful in the small things today. Not impressive. Just faithful. Amen.",
  },
  {
    message: "Father, I do not know what this week holds but You do. That is enough. Amen.\n\nTag someone you are praying for this week.",
  },
  {
    message: "Lord, help me love the people in front of me today better than I did yesterday. Amen.",
  },
  {
    message: "God, quiet the noise. Show me what actually matters today. Amen.\n\nShare this if you need a simpler day.",
  },
  {
    message: "Father, I am tired. I am not quitting, but I am tired. Meet me here. Amen.\n\nIf this is you today, drop a heart below.",
  },
  {
    message: "Lord, give me wisdom with my kids today. Not perfection. Just wisdom. Amen.\n\nEvery parent needs this one. Share it.",
  },
  {
    message: "God, replace my anxiety with trust. Not because the situation changed, but because You have not. Amen.",
  },
  {
    message: "Father, use me today even if I do not feel ready. Amen.\n\nTag someone who needs to hear that readiness is not the requirement.",
  },
  {
    message: "Lord, forgive me for trying to control what was never mine to carry. Amen.\n\nShare this with someone who needs to let go today.",
  },
  {
    message: "God, thank You for showing up in the ordinary. The morning coffee. The safe drive. The kid who finally listened. None of it is small to You. Amen.",
  },
  {
    message: "Father, help me stop comparing my story to hers. You wrote them both on purpose. Amen.\n\nShare this with a woman who needs the reminder.",
  },
];

// Built to Shine pre-launch buzz
const FB_BTS = [
  {
    message: "I am writing a book for women in leadership.\n\nIt is called Built to Shine, and it is about the lies we carry into the rooms we lead in. The lie that says you need permission. The lie that says there is not enough room. The lie that says you have to be liked to be effective.\n\nWhich lie have you carried the longest? Tell me in the comments. Your story might end up shaping a chapter.",
  },
  {
    message: "Ten lies. Ten chapters. One truth that replaces each one.\n\nBuilt to Shine is coming soon, and it is for every woman who is leading something real and quietly wondering if she is doing it right.\n\nWhat is the biggest lie you have had to unlearn as a leader?",
  },
  {
    message: "Have you ever felt like you needed someone's permission before you could step into what God already called you to?\n\nThat is chapter one of Built to Shine. And it is the lie I carried the longest.\n\nComing soon. If this resonates, drop a heart below.",
  },
  {
    message: "The Lie of Scarcity says there is not enough room for you at the table.\n\nThe truth is God did not build a table with limited seats.\n\nBuilt to Shine is coming soon. For the woman who needs to hear this.",
  },
  {
    message: "Be honest: have you ever softened your leadership because you were afraid of not being liked?\n\nThat is the Lie of Likability, and it is one of ten lies I am writing about in Built to Shine.\n\nYou were not called to be liked. You were called to lead. Tell me your story below.",
  },
];

// TEACH: Heather-approved teaching posts (Scripture to action, everyday
// faith, leadership, courage, obedience - the KNOW TO GO heart). Content is
// written by Heather (with ChatGPT) and added here or via the admin editor
// with category "teach". This list must NEVER be auto-filled with generated
// content; empty means nothing scheduled, and that is fine.
const FB_TEACH = [];

// Other projects (Connectly + Tr8ts). NOT in the social rotation as of
// August 2026 - Heather narrowed the feed to faith, books, leadership, and
// challenges. Kept here (and in the database) so nothing is lost and they
// can be re-added deliberately later.
const FB_PROJECTS = [
  {
    message: "Stop losing business cards.\n\nI built Connectly because I was tired of coming home from events with a stack of cards I would never look at again. Now I scan them with my phone, the AI reads them, and every contact is saved and organized.\n\nSign up for a free account and never lose a connection again.",
    link: "https://connectly.social"
  },
  {
    message: "You met someone great at that event. You took their card. And now it is sitting in a drawer somewhere.\n\nConnectly fixes that. Scan the card, save the contact, set a reminder to follow up. It takes ten seconds and it is free.\n\nCreate your free account today.",
    link: "https://connectly.social"
  },
  {
    message: "I built a free DISC assessment for high schoolers.\n\nTr8ts helps students discover how they are wired: how they lead, how they communicate, how they handle conflict, and what kind of work fits them best.\n\nGreat for youth groups, classrooms, or any teenager figuring out who they are.",
    link: "https://tr8ts.com"
  },
  {
    message: "Know your traits.\n\nTr8ts is a free personality assessment I built for high school students. It takes a few minutes, and at the end they get a visual breakdown of how God wired them.\n\nShare it with a student, a youth group, or a teacher who would use it.",
    link: "https://tr8ts.com"
  },
  {
    message: "I used to be the person who came home from a conference with forty business cards rubber-banded together in my purse. I found them six months later and could not remember a single conversation.\n\nThat is why I built Connectly. Scan the card, save the contact, follow up before you forget why you connected in the first place.\n\nFree to use. No excuse not to try it.",
    link: "https://connectly.social"
  },
  {
    message: "The follow-up is where the relationship starts. The conference is just the introduction.\n\nConnectly helps you scan business cards, organize your contacts, and actually follow through on the connections you made. Because meeting someone is easy. Remembering to email them on Monday is the hard part.",
    link: "https://connectly.social"
  },
  {
    message: "If you are going to a conference this year, do yourself a favor. Download Connectly before you go.\n\nScan every card you get. Add a note about what you talked about. Set a reminder to follow up. You will thank yourself in two weeks when you actually remember who everyone was.",
    link: "https://connectly.social"
  },
  {
    message: "Networking does not have to feel gross. It is just people meeting people.\n\nConnectly makes the logistical part easy so you can focus on the human part. Scan cards, save contacts, follow up when you said you would. That is it. Free to use.",
    link: "https://connectly.social"
  },
  {
    message: "I co-founded GiveSendGo ten years ago because I believed people should be able to fund what matters to them. Now I am building something new.\n\nFilm Launcher is a platform for faith-based filmmakers to crowdfund their projects and distribute them in the same place. Fund it, make it, release it, all without losing your audience along the way.\n\nIf you are a filmmaker or you love faith-based film, this is for you.",
    link: "https://filmlauncher.com"
  },
  {
    message: "There are stories that need to be told and audiences waiting to watch them. The gap has always been funding and distribution.\n\nFilm Launcher closes that gap. Crowdfund your film, build your audience during production, and release it to the people who already believe in it.\n\nFor faith-based filmmakers who are tired of waiting for someone else to greenlight their vision.",
    link: "https://filmlauncher.com"
  },
];

// Pick the next upcoming challenge (or current if in first 14 days)
function getNextChallenge(easternDate) {
  const today = new Date(easternDate + "T00:00:00");
  for (const [id, cfg] of Object.entries(FB_CHALLENGE_PROMOS)) {
    const start = new Date(cfg.start + "T00:00:00");
    const daysSince = Math.floor((today - start) / 86400000);
    // Promote if challenge hasn't started yet, or is in its first 14 days
    if (daysSince < 14) return cfg;
  }
  return null; // All challenges are past
}


// Pick the day's promo with back-to-back limits:
//   - Max 1 book post in a row
//   - Max 2 engage posts in a row

// Book quote captions always credit the author. If a caption mentions one of
// the books after From but never names Heather, the byline is added right
// there, so posts loaded from the database get it too.
function withAuthor(msg) {
  if (!msg || msg.indexOf("Heather Lyn Wilson") !== -1) return msg;
  const titles = ["Are You That Dude's Girlfriend?", "I Am NOT a Banana", "You Can't Hide the Fruit", "Built to Shine"];
  for (const t of titles) {
    const marker = "From " + t;
    const i = msg.indexOf(marker);
    if (i === -1) continue;
    const at = i + marker.length;
    const next = msg[at] || "";
    if (".,!;:".indexOf(next) !== -1) {
      return msg.slice(0, at) + " by Heather Lyn Wilson" + msg.slice(at);
    }
    return msg.slice(0, at) + " by Heather Lyn Wilson." + msg.slice(at);
  }
  return msg;
}

function pickPromoForDate(pool, targetEastern, skipsMap) {
  // Walk every posting day from a fixed epoch to the target date, tracking
  // what ACTUALLY posts each day (including bumps and manual swaps), so the
  // back-to-back limits hold: max 1 book in a row, max 2 engage in a row.
  // Each posting day consumes the next slot in the pool (sequential rotation),
  // so no post repeats until the whole pool has had a turn. Pure UTC day
  // arithmetic keeps this cheap for Cloudflare CPU limits; posting slots fire
  // at 15:05/22:05 UTC, where the UTC date equals the Eastern date.
  const L = pool.length;
  const catAt = (i) => pool[i % L].category || "engage";
  const DAY = 86400000;
  const epochDay = Math.floor(Date.UTC(2026, 0, 1) / DAY);
  const targetMs = Date.parse(targetEastern + "T12:00:00Z");
  if (isNaN(targetMs)) return pool[0];
  const targetDay = Math.floor(targetMs / DAY);
  const prev = [];
  let slot = 0;
  for (let d = epochDay; d <= targetDay && d < epochDay + 800; d++) {
    const wd = (d + 4) % 7;
    if (wd !== 0 && wd !== 2 && wd !== 4 && wd !== 6) continue;
    const dt = new Date(d * DAY);
    const iso = dt.toISOString().slice(0, 10);
    const blocked = (c) =>
      (c === "book" && prev.length >= 1 && prev[0] === "book") ||
      (c === "engage" && prev.length >= 2 && prev[0] === "engage" && prev[1] === "engage");
    let pos = slot;
    let guard = 0;
    while (blocked(catAt(pos)) && guard++ < L) pos++;
    const skips = (skipsMap && skipsMap[iso]) || 0;
    for (let s = 0; s < skips; s++) {
      pos++;
      guard = 0;
      while (blocked(catAt(pos)) && guard++ < L) pos++;
    }
    const idx = pos % L;
    if (iso === targetEastern) return pool[idx];
    prev.unshift(catAt(idx));
    if (prev.length > 2) prev.length = 2;
    slot = pos + 1;
  }
  return pool[0];
}



// Every graphic post from the code rotation must exist in the live fb_posts
// database too, since the database drives the real schedule. Checks by image
// filename and inserts whatever is missing. Runs cheap once present.
async function ensureRotationPosts(DB) {
  try {
    const wanted = [
      { category: "book", message: "What happens when you say yes to God, and everything gets harder?\n\nWhen five foster children from hard places showed up at my door, I thought I was ready. What followed was a crash course in chaos, surrender, and the kind of obedience that doesn't come with applause.\n\nAre You That Dude's Girlfriend? is my story of learning to love like Jesus.", link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/", image: "https://heatherlynwilson.com/images/cover-dude-web.jpg" },
      { category: "book", message: "As I pulled into my driveway, my front door swung open and five children rushed out to greet me.\n\nWith a smile, I asked, \"Hey, what are you all doing at my house?\" One of them looked me up and down and loudly asked, \"Are you that dude's girlfriend?\"\n\nThat moment changed everything. This is my story of learning to love like Jesus.", link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/", image: "https://heatherlynwilson.com/images/promo-dudes-gf.png" },
      { category: "book", message: "I sat for a minute and then slowly I unbuckled my seatbelt, got out of my minivan and opened the trunk. It was the only way to reach Silas who was sitting in the middle of the back row, so yes, I climbed into the trunk of my own minivan to reach him.\n\nSome moments in fostering look nothing like what you imagined. This one changed me.", link: "https://www.amazon.com/Are-You-That-Dudes-Girlfriend/dp/B0FD8RZD3X/", image: "https://heatherlynwilson.com/images/promo-dudes-gf-2.jpg" },
      { category: "book", message: "If someone called you a banana, would that make you one?\n\nI Am NOT a Banana is a children's book about knowing who you are. When hurtful names start to make Kenzie question herself, her mom helps her see the truth: just because someone says something doesn't make it true.\n\nPerfect for kids learning that their identity is not defined by what others say.", link: "https://a.co/d/02cusvs8", image: "https://heatherlynwilson.com/images/cover-banana-web.jpg" },
      { category: "book", message: "Your identity is not in what others say, but in who God says you are.\n\nWhen someone asks about the pin, share with them that their worth and identity are not found in what others say, but in who God says they are.\n\nI Am NOT a Banana. A children's book about knowing who you are.", link: "https://a.co/d/02cusvs8", image: "https://heatherlynwilson.com/images/promo-banana-pin.jpg" },
      { category: "book", message: "You are not yellow. You do not have a peel. You are not a fruit.\n\nWhen people lie about you or call you names, remember: they might as well be calling you a banana. Your identity is not in what others say, but in who God says you are.\n\nI Am NOT a Banana. For every kid who needs to hear this.", link: "https://a.co/d/02cusvs8", image: "https://heatherlynwilson.com/images/promo-banana-card.png" },
      { category: "book", message: "Plant seeds of faith early.\n\nYou Can't Hide the Fruit is a board book that brings the Fruit of the Spirit to life for kids through colorful illustrations and playful rhymes. Love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, and self-control as gifts from God that shine through them.\n\nFree with Kindle Unlimited.", link: "https://www.amazon.com/You-Cant-Hide-Fruit-Colorful-ebook/dp/B0GCV1N9FG", image: "https://heatherlynwilson.com/images/cover-fruit-web.jpg" },
      { category: "book", message: "You can't plant hate and grow out love. So fill your heart with things above.\n\nBecause whatever's tucked inside your root will bloom and show up in your fruit.\n\nYou Can't Hide the Fruit. A Fruit of the Spirit board book for kids.", link: "https://www.amazon.com/You-Cant-Hide-Fruit-Colorful-ebook/dp/B0GCV1N9FG", image: "https://heatherlynwilson.com/images/promo-fruit-verse.png" },
      { category: "book", message: "When the God of the universe speaks, we should listen and remember.\n\nI made a leather journal for exactly that. Soft cover, 100 lined pages. Perfect for prayer notes, sermon thoughts, or capturing the moments when God whispers truth to your heart.", link: "https://heatherlynwilson.com/books#journal", image: "https://heatherlynwilson.com/images/cover-journal.jpg" },
      { category: "book", message: "\"That is the kind of God we serve. A God who is not shocked by our failures. A God who loves us too much to leave us stuck in them. A God who uses even our weakest, most broken moments to tell a bigger story of redemption.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q1.png" },
      { category: "book", message: "\"When we live so concerned about what others think of us, we can quickly turn any uncomfortable moment into an approval-seeking mission.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q2.png" },
      { category: "book", message: "\"If we're honest, we all wrestle with the desire to be noticed, to feel special, to be recognized and praised. Not just by people, but sometimes even by God.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q3.png" },
      { category: "book", message: "\"Two little girls. Two very different prayers. One filled with aching reality. One filled with innocent hopes. Both heard by the same God, who cared deeply about both.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q4.png" },
      { category: "book", message: "\"I told God I was tired. I did not want to keep loving people who hated me.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q5.png" },
      { category: "book", message: "\"Because loving like Jesus does not make sense. It never has.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q6.png" },
      { category: "book", message: "\"Chasing down a child who did not know how to trust love yet and showing up anyway. That is the Gospel.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q7.png" },
      { category: "book", message: "\"I never thought I'd be the kind of mom who makes dessert just so I could take it away... but there we were.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q8.png" },
      { category: "book", message: "\"The secret battles are the ones that shape our souls the most. Because they are the ones no one else sees. Only you and God know what is happening there.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q9.png" },
      { category: "book", message: "\"I learned that loving like Jesus is not about being perfect. It is not about being strong enough or prepared enough or spiritual enough. It is simply about being willing.\"\n\nFrom Are You That Dude's Girlfriend? by Heather Lyn Wilson. Free with Kindle Unlimited.", link: "https://a.co/d/099u6QDX", image: "https://heatherlynwilson.com/images/promo-dudes-q10.png" },
      { category: "bts", message: "My new book is coming this September, and I want to start introducing you to what is inside.\n\nBuilt to Shine is for the woman leading with faith in the business world. And it is built around the lies we quietly believe. This one runs deep: if I am doing this right, everything should feel balanced.\n\nNobody walking in real obedience feels balanced all the time. Some seasons God asks for more than feels tidy.\n\nDoes your life feel balanced right now? Be honest.", link: "https://heatherlynwilson.com/built-to-shine", image: "https://heatherlynwilson.com/images/promo-bts-lie-balance.jpg" },
      { category: "bts", message: "The lie sounds like this: I am not qualified enough to lead here.\n\nIt shows up as chasing credentials instead of calling. Constant comparison. Feeling too young, or not enough. Passing yourself over before anyone else can.\n\nHere is the truth I wrote a whole chapter about: you do not need to earn your seat. You were invited before you arrived.\n\nBuilt to Shine comes out this September. For the woman leading with faith in the business world.", link: "https://heatherlynwilson.com/built-to-shine", image: "https://heatherlynwilson.com/images/promo-bts-lie-legitimacy.jpg" },
      { category: "bts", message: "I have to hide my faith to be successful in business.\n\nI believed some version of that lie for years. Faith over here, work over there, and never let them touch. But God did not build you in compartments, and the version of you He built is the one your work actually needs.\n\nSo here is the question that chapter asks: what part of myself am I hiding?\n\nBuilt to Shine, my new book for women leading with faith in the business world, comes out this September.", link: "https://heatherlynwilson.com/built-to-shine", image: "https://heatherlynwilson.com/images/promo-bts-lie-compartments.jpg" },
      { category: "bts", message: "Somewhere along the way, a lot of us picked up this lie: men and women are competitors, not co-laborers.\n\nScripture tells a different story. We were built to build together. When I stopped seeing the people around the table as rivals, leading got lighter and better.\n\nThe question this chapter of Built to Shine asks: who do I see as the enemy?\n\nComing this September, for the woman leading with faith in the business world.", link: "https://heatherlynwilson.com/built-to-shine", image: "https://heatherlynwilson.com/images/promo-bts-lie-usthem.jpg" },
      { category: "bts", message: "The quietest lie of them all: what I am doing does not really matter.\n\nThe hidden faithfulness. The unseen obedience. The work nobody claps for. The enemy would love for you to believe none of it counts.\n\nIt counts. It has always counted. Did my obedience actually matter? That question gets a whole chapter in Built to Shine, and the answer might make you cry in a good way.\n\nComing this September. For the woman leading with faith in the business world.", link: "https://heatherlynwilson.com/built-to-shine", image: "https://heatherlynwilson.com/images/promo-bts-lie-smallimpact.jpg" }
    ];
    const existing = await DB.prepare("SELECT image_url FROM fb_posts").all();
    const have = new Set((existing.results || []).map(r => (r.image_url || "").split("/").pop()).filter(Boolean));
    try { await DB.prepare("UPDATE fb_posts SET active = 1 WHERE active IS NULL").run(); } catch (e) {}
    const missing = wanted.filter(w => !have.has(w.image.split("/").pop()));
    if (!missing.length) return;
    const orders = {};
    for (const w of missing) {
      if (orders[w.category] === undefined) {
        const maxRow = await DB.prepare("SELECT MAX(sort_order) AS mx FROM fb_posts WHERE category = ?").bind(w.category).first();
        orders[w.category] = ((maxRow && maxRow.mx != null) ? maxRow.mx : -1) + 1;
      }
      await DB.prepare(
        "INSERT INTO fb_posts (category, message, link, image_url, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)"
      ).bind(w.category, w.message, w.link, w.image, orders[w.category]++).run();
    }
  } catch (e) {}
}

async function postFbPromo(env, opts) {
  // opts.force: manual re-push. Skips the once-per-day guard and emails a
  // per-platform outcome summary instead of staying quiet on success.
  const force = !!(opts && opts.force);
  if (!env.FB_PAGE_TOKEN) return;
  await ensureRotationPosts(env.DB);

  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

  // Hard once-per-day guard: no matter how many cron firings land in the
  // posting window, only the first one actually posts.
  if (!force) {
    try {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS fb_post_log (slot TEXT PRIMARY KEY)").run();
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO fb_post_log (slot) VALUES (?)")
        .bind("promo-" + easternDate).run();
      if (!ins.meta || ins.meta.changes === 0) {
        console.log("FB promo already posted today, skipping.");
        return;
      }
    } catch (e) {}
  }

  // Manual swaps from the admin schedule (all days: past swaps shape the
  // back-to-back history, today's swap changes today's pick)
  let skipsMap = {};
  try {
    const sk = await env.DB.prepare("SELECT date, skips FROM fb_skips").all();
    (sk.results || []).forEach(r => { skipsMap[r.date] = r.skips; });
  } catch (e) {}

  // Try to load posts from D1; fall back to hardcoded arrays
  let dbPosts = null;
  try {
    const { results } = await env.DB.prepare("SELECT * FROM fb_posts WHERE active = 1 ORDER BY category, sort_order").all();
    if (results && results.length > 0) dbPosts = results;
  } catch (e) { console.log("FB D1 read failed, using hardcoded:", e.message); }

  let promo;
  if (dbPosts) {
    // Group DB posts by category
    const bucketMap = {};
    for (const p of dbPosts) {
      if (!bucketMap[p.category]) bucketMap[p.category] = [];
      bucketMap[p.category].push({ message: p.message, link: p.link || "", image: p.image_url || "", category: p.category });
    }
    // "project" posts are deliberately excluded from the rotation (August
    // 2026): the Heather Lyn Wilson feed stays focused on faith, books,
    // leadership, and challenges. Project rows stay in the database and the
    // admin editor; they just do not auto-post. "teach" is Heather-supplied
    // teaching content, scheduled only when she adds it - never auto-filled.
    const bucketArrays = ["book", "engage", "bts", "site", "teach"].filter(c => bucketMap[c]?.length).map(c => bucketMap[c]);

    // Add challenge posts
    const nextCh = getNextChallenge(easternDate);
    const chPosts = [];
    if (nextCh) {
      nextCh.posts.forEach((msg, i) => {
        const img = nextCh.images ? nextCh.images[i % nextCh.images.length] : nextCh.image;
        chPosts.push({ message: msg, link: nextCh.link, image: img, category: "challenge" });
      });
    }
    if (chPosts.length) bucketArrays.push(chPosts);

    // Interleave
    const pool = [];
    const maxLen = Math.max(...bucketArrays.map(b => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const bucket of bucketArrays) {
        if (i < bucket.length) pool.push(bucket[i]);
      }
    }

    promo = pickPromoForDate(pool, easternDate, skipsMap);
  } else {
    // Fallback to hardcoded arrays
    const nextCh = getNextChallenge(easternDate);
    const chPosts = [];
    if (nextCh) {
      nextCh.posts.forEach((msg, i) => {
        const img = nextCh.images ? nextCh.images[i % nextCh.images.length] : nextCh.image;
        chPosts.push({ message: msg, link: nextCh.link, image: img, category: "challenge" });
      });
    }
    // FB_PROJECTS intentionally left out of the rotation (see note above).
    // FB_TEACH holds Heather-approved teaching posts only; it starts empty
    // and is never auto-filled.
    const labeled = [["book", FB_BOOK_PROMOS], ["engage", FB_ENGAGEMENT], ["bts", FB_BTS], ["challenge", chPosts], ["teach", FB_TEACH]];
    const buckets = labeled.filter(([, b]) => b.length).map(([cat, b]) => b.map(p => ({ ...p, category: p.category || cat })));
    const pool = [];
    const maxLen = Math.max(...buckets.map(b => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const bucket of buckets) {
        if (i < bucket.length) pool.push(bucket[i]);
      }
    }

    promo = pickPromoForDate(pool, easternDate, skipsMap);
  }

  // Launch windows outrank the rotation: from 7 days before through 3 days
  // after a challenge's official start, every promo slot carries that
  // challenge, cycling through its message variants. Without this, pool
  // changes can shuffle challenge posts away from launch week.
  try {
    const launchCh = getNextChallenge(easternDate);
    if (launchCh) {
      const diff = Math.floor((new Date(easternDate + "T00:00:00") - new Date(launchCh.start + "T00:00:00")) / 86400000);
      if (diff >= -7 && diff <= 3) {
        const vi = Math.abs(diff) % launchCh.posts.length;
        const vimg = launchCh.images ? launchCh.images[vi % launchCh.images.length] : launchCh.image;
        promo = { message: launchCh.posts[vi], link: launchCh.link, image: vimg, category: "challenge" };
      }
    }
  } catch (e) {}

  let fbOutcome = "not attempted";
  let xOutcome = "skipped (keys not stored)";
  let liOutcome = "skipped (keys not stored)";
  try {
    // Posts with photos use /photos endpoint; text-only and link posts use /feed
    const hasImage = !!promo.image;
    const hasLink = !!promo.link;
    const endpoint = hasImage
      ? `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`
      : `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/feed`;
    const baseMsg = withAuthor(promo.message);
    const msgText = hasLink ? baseMsg + "\n\n" + promo.link : baseMsg;
    const bodyParts = [`message=${encodeURIComponent(msgText)}`, `access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`];
    if (hasImage) bodyParts.push(`url=${encodeURIComponent(promo.image)}`);
    else if (hasLink) bodyParts.push(`link=${encodeURIComponent(promo.link)}`);

    const fbRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: bodyParts.join("&"),
    });
    if (fbRes.ok) { fbOutcome = "posted"; console.log("FB promo posted: " + (promo.link || "engagement")); }
    else {
      const err = await fbRes.text();
      fbOutcome = "failed. Facebook said: " + err.slice(0, 300);
      console.error("FB promo failed:", err);
      await diagPut(env, "fail:fb promo", "HTTP " + fbRes.status + ": " + err.slice(0, 250));
      // Any failure gets reported with Facebook's actual reason.
      if (env.BREVO_API_KEY) {
        try {
          await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
              to: [{ email: "heather@givesendgo.com", name: "Heather" }],
              subject: "Today's promo did not post to Facebook",
              textContent: "Today's scheduled promo post failed on Facebook. Facebook said:\n\n" + err.slice(0, 400) + "\n\nIf that mentions permissions or the token: go to developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate a new token, and store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron",
            }),
          });
        } catch (e2) {}
      }
    }
  } catch (e) { console.error("FB promo error:", e.message); await diagPut(env, "fail:fb promo", "exception: " + e.message); }

  // Cross-post to X
  if (xConfigured(env)) {
    try {
      const xText = xPromoText(promo.message, promo.link);
      const xRes = await xPostTweet(env, xText);
      if (xRes.ok) { xOutcome = "posted"; console.log("X promo posted"); }
      else {
        xOutcome = "failed. X said: " + (await xRes.text()).slice(0, 300);
        console.error("X promo failed:", xOutcome);
      }
    } catch (e) { xOutcome = "failed: " + e.message; console.error("X promo error:", e.message); }
  }

  // Cross-post to LinkedIn
  if (liConfigured(env)) {
    try {
      const liRes = await liPost(env, promo.message, promo.link || "", "HeatherLynWilson.com");
      if (liRes.ok || liRes.status === 201) { liOutcome = "posted"; console.log("LinkedIn promo posted"); }
      else {
        liOutcome = "failed. LinkedIn said: " + (await liRes.text()).slice(0, 300);
        console.error("LinkedIn promo failed:", liOutcome);
      }
    } catch (e) { liOutcome = "failed: " + e.message; console.error("LinkedIn promo error:", e.message); }
  }

  // Manual pushes always report back, success or not.
  if (force && env.BREVO_API_KEY) {
    try {
      const preview = (promo.message || "").split("\n")[0].slice(0, 80);
      await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
          to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
          subject: "Manual promo push: here is how it went",
          textContent: "You asked for tonight's promo to be pushed to all three platforms. The post: \"" + preview + "\"\n\nFacebook: " + fbOutcome + "\n\nX: " + xOutcome + "\n\nLinkedIn: " + liOutcome + "\n\nIf Facebook failed with a permissions message, the fix is still the token: developers.facebook.com/tools/explorer, add BOTH pages_manage_posts and pages_read_engagement, generate a new token, store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron",
        }),
      });
    } catch (e) {}
  }
}

// One-time, August 18 2026: Heather reports receiving NONE of the verdict
// emails, so this diagnostic writes its findings to the diag_log table
// (readable at /api/diag) instead of relying on the inbox. Read-only: it
// posts nothing to any platform. It records which secrets exist, whether
// the earlier one-time tasks actually ran (their markers), how X and
// LinkedIn answer credential probes, and whether Brevo accepts a send.
async function diagStatusOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__diag_2026_08_18__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const put = async (k, v) => {
    try {
      await env.DB.prepare(
        "INSERT INTO diag_log (k, v, at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
      ).bind(k, String(v).slice(0, 300), String(v).slice(0, 300)).run();
    } catch (e) {}
  };

  // Which secrets exist on this worker
  const missing = [];
  for (const k of ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET", "LINKEDIN_ACCESS_TOKEN", "LINKEDIN_PERSON_ID", "BREVO_API_KEY", "FB_PAGE_TOKEN"]) {
    if (!env[k]) missing.push(k);
  }
  await put("secrets", missing.length ? "MISSING: " + missing.join(", ") : "all present");

  // Did the earlier one-time tasks actually run? Their markers say so.
  for (const m of ["__x_setup_check_2026_08__", "__li_setup_check_2026_08__", "__promo_manual_2026_08_13__", "__fb_wed_repost_2026_08_12__", "__social_repost_2026_08_17__"]) {
    try {
      const row = await env.DB.prepare("SELECT email FROM apology_log WHERE email = ?").bind(m).first();
      await put("ran:" + m.replace(/_+/g, " ").trim(), row ? "yes, task ran (email was sent)" : "NO - task never ran");
    } catch (e) {}
  }

  // X credential probe (read-only)
  if (xConfigured(env)) {
    try {
      const url = "https://api.x.com/2/users/me";
      const auth = await xAuthHeader(env, "GET", url, null);
      const r = await fetch(url, { headers: { Authorization: auth } });
      const t = await r.text();
      await put("x probe", "HTTP " + r.status + ": " + t.slice(0, 200));
    } catch (e) { await put("x probe", "error: " + e.message); }
  } else {
    await put("x probe", "skipped - keys not stored");
  }

  // LinkedIn credential probe: a GET against the posts endpoint never
  // creates anything; 401 means bad token, other codes mean the token
  // was at least accepted.
  if (liConfigured(env)) {
    try {
      const r = await fetch("https://api.linkedin.com/rest/posts", {
        headers: {
          Authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN,
          "LinkedIn-Version": "202606",
          "X-Restli-Protocol-Version": "2.0.0",
        },
      });
      const t = await r.text();
      await put("linkedin probe", "HTTP " + r.status + ": " + t.slice(0, 200));
    } catch (e) { await put("linkedin probe", "error: " + e.message); }
  } else {
    await put("linkedin probe", "skipped - keys not stored");
  }

  // Does Brevo accept a send at all? (to Heather's usual address)
  if (env.BREVO_API_KEY) {
    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
          to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
          subject: "Delivery test from your site diagnostics",
          textContent: "This is a delivery test. If you can read this, sends reach your givesendgo inbox and earlier verdict emails are likely in spam or overlooked. Nothing to do - Claude reads the technical results directly now.",
        }),
      });
      const t = await r.text();
      await put("brevo send", "HTTP " + r.status + ": " + t.slice(0, 150));
    } catch (e) { await put("brevo send", "error: " + e.message); }
  }

  console.log("Diag status written to diag_log");
}

// One-time, December 21 2026: LinkedIn rejects the token stored on December 14
// (userinfo 401, INVALID_ACCESS_TOKEN). Nothing else can exercise the stored
// secret, so this runs on the next tick and writes what LinkedIn says to
// diag_log. Read-only: two GETs, no POST, nothing published. The userinfo
// body is NOT logged on success because /api/diag is public and that body
// holds the member's name and email; only its field names are recorded.
// "linkedin token shape" records length and format flags only, never the value.
async function liTokenProbeOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__li_token_probe_2026_12_21__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const put = async (k, v) => {
    try {
      const s = String(v).slice(0, 300);
      await env.DB.prepare(
        "INSERT INTO diag_log (k, v, at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
      ).bind(k, s, s).run();
    } catch (e) {}
  };

  const tok = env.LINKEDIN_ACCESS_TOKEN;
  if (!tok) {
    await put("linkedin token shape", "secret not present");
    await put("linkedin userinfo", "skipped - no token");
    await put("linkedin probe", "skipped - no token");
    return;
  }

  // Shape only: catches a pasted "Bearer " prefix, quotes, or stray whitespace.
  await put("linkedin token shape",
    "length " + tok.length +
    ", starts Bearer: " + /^bearer\s/i.test(tok) +
    ", has quote: " + /["']/.test(tok) +
    ", has whitespace: " + /\s/.test(tok) +
    ", dots: " + (tok.match(/\./g) || []).length);

  // 1. Who does the token belong to?
  try {
    const r = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + tok },
    });
    const t = await r.text();
    let out = "HTTP " + r.status;
    if (r.status === 200) {
      let keys = "";
      try { keys = Object.keys(JSON.parse(t)).join(","); } catch (e) { keys = "unparsed"; }
      out += ", fields: " + keys;
    } else {
      out += ": " + t.slice(0, 200);
    }
    await put("linkedin userinfo", out);
  } catch (e) { await put("linkedin userinfo", "error: " + e.message); }

  // 2. Posts endpoint probe, as in the August diagnostic. A GET creates nothing.
  try {
    const r = await fetch("https://api.linkedin.com/rest/posts", {
      headers: {
        Authorization: "Bearer " + tok,
        "LinkedIn-Version": "202606",
        "X-Restli-Protocol-Version": "2.0.0",
      },
    });
    const t = await r.text();
    await put("linkedin probe", "HTTP " + r.status + ": " + t.slice(0, 200));
  } catch (e) { await put("linkedin probe", "error: " + e.message); }
}

// One-time, August 18 2026 (take 2): X is confirmed working; LinkedIn's
// token is valid but we still do not know how its POST attempts end,
// because those verdicts only went to email. This attempts the real
// LinkedIn post for Monday's blog and writes the raw response to diag_log.
// If it succeeds, the post is up (a duplicate of an earlier success would
// be deleted by hand); if it fails, we finally see LinkedIn's exact words.
async function liDiagPostOnce(env) {
  if (!env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (easternDate !== "2026-08-17" && easternDate !== "2026-08-18") return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__li_diag_post_2026_08_18d__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  // Who does the token belong to?
  try {
    const ur = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN },
    });
    const ut = await ur.text();
    await env.DB.prepare(
      "INSERT INTO diag_log (k, v, at) VALUES ('linkedin userinfo', ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
    ).bind(("HTTP " + ur.status + ": " + ut).slice(0, 300), ("HTTP " + ur.status + ": " + ut).slice(0, 300)).run();
  } catch (e) {}

  let v = "skipped - keys not stored";
  if (liConfigured(env)) {
    try {
      const r = await liPost(env,
        "When Fear Wears a Friendly Face\n\nIt is one thing when the bad guys are clearly the bad guys. It is harder when someone you trusted leans on your fear to push you out of obedience.",
        SITE + "/blog/nehemiah-6-9-10.html",
        "When Fear Wears a Friendly Face");
      const t = await r.text();
      v = "HTTP " + r.status + ": " + t.slice(0, 250);
    } catch (e) { v = "error: " + e.message; }
  }
  try {
    await env.DB.prepare(
      "INSERT INTO diag_log (k, v, at) VALUES ('linkedin post attempt', ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
    ).bind(v, v).run();
  } catch (e) {}
  console.log("LinkedIn diag post: " + v.slice(0, 80));
}

// One-time, August 18 2026: Monday's blog never reached Facebook (the page
// read proved it). Post it now and log the raw result to diag_log.
async function fbRepostMondayBlogOnce(env) {
  if (!env.DB || !env.FB_PAGE_TOKEN) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (easternDate !== "2026-08-18" && easternDate !== "2026-08-19") return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fb_mon_blog_repost_2026_08_18__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let v = "";
  try {
    const postUrl = SITE + "/blog/nehemiah-6-9-10.html";
    let imageUrl = SITE + "/images/blog-fb/nehemiah-6-9-10.png";
    try {
      const head = await fetch(imageUrl, { method: "HEAD" });
      if (!head.ok) imageUrl = SITE + "/images/fb-template-blog.png";
    } catch (e) { imageUrl = SITE + "/images/fb-template-blog.png"; }
    const msgText = "When Fear Wears a Friendly Face\n\nIt is one thing when the bad guys are clearly the bad guys. It is harder when someone you trusted leans on your fear to push you out of obedience.\n\nRead the full post:\n" + postUrl;
    const r = await fetch(`https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `message=${encodeURIComponent(msgText)}&url=${encodeURIComponent(imageUrl)}&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`,
    });
    const t = await r.text();
    v = (r.ok ? "POSTED. " : "failed. ") + "HTTP " + r.status + ": " + t.slice(0, 220);
  } catch (e) { v = "exception: " + e.message; }
  await diagPut(env, "fb monday blog repost", v);
  console.log("FB Monday blog repost: " + v.slice(0, 80));
}

// One-time, August 19 2026: register the Brevo webhook that reports opens
// and clicks to /api/brevo-events, and answer two dashboard questions in
// diag: how many Beatitudes signups exist, and when the newest arrived.
async function emailEngagementSetupOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__brevo_webhook_setup_2026_08__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  // Register the webhook (skip if one already points at our endpoint)
  try {
    const list = await fetch("https://api.brevo.com/v3/webhooks?type=transactional", {
      headers: { "api-key": env.BREVO_API_KEY },
    });
    const existing = list.ok ? await list.json() : { webhooks: [] };
    const already = (existing.webhooks || []).some((w) => String(w.url || "").includes("/api/brevo-events"));
    if (already) {
      await diagPut(env, "brevo webhook", "already registered");
    } else {
      const r = await fetch("https://api.brevo.com/v3/webhooks", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          url: SITE + "/api/brevo-events",
          events: ["uniqueOpened", "click"],
          type: "transactional",
          description: "Engagement tracking for challenge email throttling",
        }),
      });
      const t = await r.text();
      await diagPut(env, "brevo webhook", "HTTP " + r.status + ": " + t.slice(0, 200));
    }
  } catch (e) {
    await diagPut(env, "brevo webhook", "error: " + e.message);
  }

  // Beatitudes signup reality check
  try {
    const c = await env.DB.prepare(
      "SELECT COUNT(*) AS n, MAX(created_at) AS newest FROM challenge_signups WHERE challenge = 'september-beatitudes-2026'"
    ).first();
    await diagPut(env, "beatitudes signups", (c ? c.n : 0) + " total, newest: " + ((c && c.newest) || "none"));
  } catch (e) {
    await diagPut(env, "beatitudes signups", "error: " + e.message);
  }
  console.log("Email engagement setup done");
}

// One-time, August 18 2026: verify what is ACTUALLY on the Facebook page
// (Heather reports Monday's blog posted nowhere). Reads the page's recent
// posts with the token's read permission and logs them to diag_log.
async function fbPageReadOnce(env) {
  if (!env.DB || !env.FB_PAGE_TOKEN) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fb_page_read_2026_08_18__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const put = async (k, v) => {
    try {
      await env.DB.prepare(
        "INSERT INTO diag_log (k, v, at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
      ).bind(k, String(v).slice(0, 300), String(v).slice(0, 300)).run();
    } catch (e) {}
  };

  try {
    const r = await fetch(
      `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/posts?fields=created_time,message&limit=8&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`
    );
    const t = await r.text();
    if (!r.ok) {
      await put("fb page read", "HTTP " + r.status + ": " + t.slice(0, 250));
      return;
    }
    const d = JSON.parse(t);
    const posts = d.data || [];
    await put("fb page read", posts.length + " recent posts readable");
    for (let i = 0; i < posts.length && i < 8; i++) {
      const first = String(posts[i].message || "(no text)").split("\n")[0].slice(0, 60);
      await put("fb post " + (i + 1), String(posts[i].created_time || "").slice(0, 16) + " | " + first);
    }
  } catch (e) {
    await put("fb page read", "error: " + e.message);
  }
  console.log("FB page read logged");
}

// One-time, September 1 2026: the Matthew 5:1-2 setup verses are learned on
// day 1, so they need to carry into the first Beatitude's practice days
// instead of being dropped. Updates only the practice line on days 3 and 4 of
// the Beatitudes plan, leaving every other field alone so nothing Heather is
// editing by hand gets overwritten.
async function beatPracticeSetupVersesOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__beat_practice_setup_2026_09_01e__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const updates = [
    [3, "Cover part of the verse in the practice game and fill in the rest from memory. Start at Matthew 5:1 so the opening lines stay with you. Then say it once more before bed."],
    [4, "Say Matthew 5:1-3 from memory five times. Try writing it on a sticky note and putting it on your mirror."],
  ];
  let done = 0;
  for (const [day, practice] of updates) {
    try {
      const r = await env.DB.prepare(
        "UPDATE challenge_emails SET practice = ?, updated_at = datetime('now') WHERE plan = 'beatitudes' AND day = ?"
      ).bind(practice, day).run();
      if (r.meta && r.meta.changes > 0) done++;
    } catch (e) {}
  }

  // Days 1 and 2 both defaulted to hiding nothing, so the blanks game had
  // nothing to do on either. Day 1 goes to 25 (the "A little" level) and day 2
  // to 10, so the amount hidden climbs steadily instead of dropping back to
  // zero on the second morning. Only this one column is touched, so the
  // wording on those days is left exactly as written.
  const hides = [[1, 25], [2, 10]];
  let hideSet = 0;
  for (const [day, pct] of hides) {
    try {
      const h = await env.DB.prepare(
        "UPDATE challenge_emails SET hide_pct = ?, updated_at = datetime('now') WHERE plan = 'beatitudes' AND day = ?"
      ).bind(pct, day).run();
      if (h.meta && h.meta.changes > 0) hideSet++;
    } catch (e) {}
  }

  await diagPut(env, "beat practice setup verses", "practice days 3-4: " + done + "/2; hide days 1-2: " + hideSet + "/2");
  console.log("Beatitudes practice 3-4: " + done + ", hide 1-2: " + hideSet);
}

// One-time, September 2026: Heather's own name was saved as "WIlson", with a
// capital I, which is what a phone does when it autocapitalises the second
// letter. It shows on her dashboard, her certificate and anywhere her name
// appears in a group. Only her own rows are touched, and only that one
// misspelling, so a name that is genuinely spelled oddly is left alone.
async function fixHeatherNameOnce(env) {
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fix_heather_name_2026_09__')"
  ).run();
  if (!claim.meta || claim.meta.changes === 0) return;

  const EMAIL = "heather@heatherlynwilson.com";
  const tables = ["challenge_signups", "group_members", "group_messages", "launch_team"];
  const fixed = [];
  for (const t of tables) {
    try {
      const r = await env.DB.prepare(
        "UPDATE " + t + " SET name = REPLACE(name, 'WIlson', 'Wilson') " +
        "WHERE LOWER(email) = ? AND name LIKE '%WIlson%'"
      ).bind(EMAIL).run();
      const n = (r.meta && r.meta.changes) || 0;
      if (n) fixed.push(t + ":" + n);
    } catch (e) {
      fixed.push(t + ":err");
    }
  }

  let now = "";
  try {
    const row = await env.DB.prepare(
      "SELECT name FROM challenge_signups WHERE LOWER(email) = ? LIMIT 1"
    ).bind(EMAIL).first();
    now = (row && row.name) || "(no signup row)";
  } catch (e) { now = "could not read"; }

  await diagPut(env, "fix heather name",
    (fixed.length ? fixed.join(", ") : "nothing matched") + " | name now: " + now);
}

// Follow-up: the first attempt matched on heather@heatherlynwilson.com and
// found no signup there, so her dashboard sits under a different address.
// Matching the misspelling itself avoids guessing at emails, and is precise
// enough that it cannot catch anyone else. Counts only in diag: this endpoint
// is public, so no address ever goes into it.
async function fixHeatherNameByNameOnce(env) {
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fix_heather_name_by_name_2026_09__')"
  ).run();
  if (!claim.meta || claim.meta.changes === 0) return;

  const WRONG = "Heather L WIlson";
  const RIGHT = "Heather L Wilson";
  const tables = ["challenge_signups", "group_members", "group_messages", "launch_team"];
  const out = [];
  for (const t of tables) {
    try {
      const r = await env.DB.prepare(
        "UPDATE " + t + " SET name = ? WHERE name = ?"
      ).bind(RIGHT, WRONG).run();
      out.push(t + ":" + ((r.meta && r.meta.changes) || 0));
    } catch (e) {
      out.push(t + ":err");
    }
  }

  // Anything left carrying that spelling anywhere, as a plain count.
  let left = "?";
  try {
    const c = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM challenge_signups WHERE name LIKE '%WIlson%'"
    ).first();
    left = String((c && c.n) || 0);
  } catch (e) { left = "could not read"; }

  await diagPut(env, "fix heather name by name", out.join(", ") + " | signups still misspelled: " + left);
}

// One-time, September 1 2026: Heather asked whether anyone has joined her
// Built to Shine list. There are two of them, so report both. The public
// book page at /built-to-shine signs people up as ordinary subscribers
// tagged source 'built-to-shine'; the invite-only launch team is its own
// table. Read-only, and diag is the only way to answer this without the
// admin key.
async function builtToShineCountsOnce(env) {
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__bts_counts_2026_09_01b__')"
  ).run();
  if (!claim.meta || claim.meta.changes === 0) return;

  // Which email list each subscriber joined was never stored, so there was no
  // way to pull up the Built to Shine list in the admin table. This is the
  // table that holds it from now on. /api/subscribe creates it too if this
  // has not run yet, so no signup falls through the gap.
  try {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS subscriber_lists (" +
      "email TEXT NOT NULL, list TEXT NOT NULL, " +
      "created_at TEXT DEFAULT (datetime('now')), UNIQUE(email, list))"
    ).run();
    await diagPut(env, "subscriber_lists table", "ready");
  } catch (e) {
    await diagPut(env, "subscriber_lists table", "failed: " + (e && e.message ? e.message : e));
  }

  // Best effort at the people who joined before today: the only trace of the
  // book page on a subscriber row is the landing page UTM captured by other
  // forms. Anyone who signed up through the book page itself left no such
  // trace, so this recovers some of them, not all.
  try {
    const back = await env.DB.prepare(
      "INSERT OR IGNORE INTO subscriber_lists (email, list) " +
      "SELECT email, 'built-to-shine' FROM subscribers " +
      "WHERE utm_landing_page LIKE '%built-to-shine%' OR utm_last_landing_page LIKE '%built-to-shine%'"
    ).run();
    await diagPut(env, "built to shine backfill",
      ((back.meta && back.meta.changes) || 0) + " recovered from landing page");
  } catch (e) {
    await diagPut(env, "built to shine backfill", "could not run: " + (e && e.message ? e.message : e));
  }

  try {
    const lt = await env.DB.prepare(
      "SELECT COUNT(*) AS n, MAX(created_at) AS newest FROM launch_team WHERE book = 'built-to-shine'"
    ).first();
    await diagPut(env, "built to shine launch team",
      ((lt && lt.n) || 0) + " members" + (lt && lt.newest ? ", newest " + lt.newest : ""));
  } catch (e) {
    await diagPut(env, "built to shine launch team", "could not read: " + (e && e.message ? e.message : e));
  }
  try {
    const bl = await env.DB.prepare(
      "SELECT COUNT(*) AS n, MAX(created_at) AS newest FROM subscriber_lists WHERE list = 'built-to-shine'"
    ).first();
    await diagPut(env, "built to shine book list",
      ((bl && bl.n) || 0) + " signups" + (bl && bl.newest ? ", newest " + bl.newest : ""));
  } catch (e) {
    await diagPut(env, "built to shine book list", "could not read: " + (e && e.message ? e.message : e));
  }
}

// One-time, August 25 2026: Heather reports today's promo did not post.
// Read-only: checks whether the once-per-day guard for today's promo slot
// was ever consumed (proof the cron reached postFbPromo at all) and
// re-reads Facebook's and X's actual recent posts, so the answer comes
// from what really happened rather than a guess.
async function promoCheckAug25Once(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS diag_log (k TEXT PRIMARY KEY, v TEXT, at TEXT)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__promo_check_2026_08_25__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const put = async (k, v) => {
    try {
      await env.DB.prepare(
        "INSERT INTO diag_log (k, v, at) VALUES (?, ?, datetime('now')) ON CONFLICT(k) DO UPDATE SET v = ?, at = datetime('now')"
      ).bind(k, String(v).slice(0, 300), String(v).slice(0, 300)).run();
    } catch (e) {}
  };

  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS fb_post_log (slot TEXT PRIMARY KEY)").run();
    const row = await env.DB.prepare("SELECT slot FROM fb_post_log WHERE slot = 'promo-2026-08-25'").first();
    await put("promo guard 2026-08-25", row ? "guard WAS consumed today - the cron reached postFbPromo" : "guard NOT consumed - postFbPromo never ran today");
  } catch (e) { await put("promo guard 2026-08-25", "error: " + e.message); }

  if (env.FB_PAGE_TOKEN) {
    try {
      const r = await fetch(`https://graph.facebook.com/v20.0/${FB_PAGE_ID}/posts?fields=created_time,message&limit=5&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`);
      const t = await r.text();
      if (!r.ok) { await put("fb recent check", "HTTP " + r.status + ": " + t.slice(0, 250)); }
      else {
        const d = JSON.parse(t);
        const posts = d.data || [];
        await put("fb recent check", posts.length + " recent posts readable");
        for (let i = 0; i < posts.length && i < 5; i++) {
          const first = String(posts[i].message || "(no text)").split("\n")[0].slice(0, 70);
          await put("fb recent " + (i + 1), String(posts[i].created_time || "").slice(0, 16) + " | " + first);
        }
      }
    } catch (e) { await put("fb recent check", "error: " + e.message); }
  } else {
    await put("fb recent check", "skipped - no FB_PAGE_TOKEN");
  }

  if (xConfigured(env)) {
    try {
      const url = "https://api.x.com/2/users/3292212946/tweets";
      const auth = await xAuthHeader(env, "GET", url, null);
      const r = await fetch(url, { headers: { Authorization: auth } });
      const t = await r.text();
      await put("x recent check", "HTTP " + r.status + ": " + t.slice(0, 300));
    } catch (e) { await put("x recent check", "error: " + e.message); }
  } else {
    await put("x recent check", "skipped - keys not stored");
  }

  console.log("Promo check Aug 25 logged");
}

// One-time, August 17 2026: Monday's blog posted to Facebook but not X or
// LinkedIn, with no failure email - which means either the keys are not
// stored (silent skip) or the failure slipped past the alert conditions.
// This reposts Monday's blog to both platforms right now and emails Heather
// each platform's exact response, naming any missing secrets.
async function socialRepostMondayOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (easternDate !== "2026-08-17" && easternDate !== "2026-08-18") return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__social_repost_2026_08_17__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const missing = [];
  for (const k of ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET", "LINKEDIN_ACCESS_TOKEN", "LINKEDIN_PERSON_ID"]) {
    if (!env[k]) missing.push(k);
  }

  const todayPost = {
    title: "When Fear Wears a Friendly Face",
    excerpt: "It is one thing when the bad guys are clearly the bad guys. It is harder when someone you trusted leans on your fear to push you out of obedience.",
  };
  const postUrl = SITE + "/blog/nehemiah-6-9-10.html";

  let xOutcome = "skipped: keys not stored on the worker";
  if (xConfigured(env)) {
    try {
      const r = await xPostTweet(env, xTweetText(todayPost, postUrl));
      const t = await r.text();
      xOutcome = r.ok ? "POSTED just now" : "failed (HTTP " + r.status + "). X said: " + t.slice(0, 300);
    } catch (e) { xOutcome = "failed: " + e.message; }
  }

  let liOutcome = "skipped: keys not stored on the worker";
  if (liConfigured(env)) {
    try {
      const r = await liPost(env, todayPost.title + "\n\n" + todayPost.excerpt, postUrl, todayPost.title);
      const t = await r.text();
      liOutcome = (r.ok || r.status === 201) ? "POSTED just now" : "failed (HTTP " + r.status + "). LinkedIn said: " + t.slice(0, 300);
    } catch (e) { liOutcome = "failed: " + e.message; }
  }

  const body = "Monday's blog (When Fear Wears a Friendly Face) posted to Facebook but not X or LinkedIn. I just tried both again directly. Here is exactly what happened:\n\nX: " + xOutcome + "\n\nLinkedIn: " + liOutcome + "\n\n" +
    (missing.length ? "Missing keys on the worker: " + missing.join(", ") + ". Store each with: npx wrangler secret put KEY_NAME --name blog-publish-cron\n\n" : "") +
    "If X failed mentioning permissions: on developer.x.com confirm the app is Read and write, then regenerate the Access Token and Secret and store the new pair.\n\nIf LinkedIn failed with a 401: regenerate the token with w_member_social scope. If it failed with a 400 or 403, send me the exact words above and I will fix the request format.\n\nIf either says POSTED, check your page - and if a duplicate somehow appears, delete the older one.";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: "X and LinkedIn check: here is exactly what happened",
        textContent: body,
      }),
    });
  } catch (e) {}
  console.log("Social repost Monday: X=" + xOutcome.slice(0, 60) + " LI=" + liOutcome.slice(0, 60));
}

// One-time, August 13 2026: the 6:05pm promo hit the broken Facebook token
// and X/LinkedIn keys landed later the same evening, so Heather asked for a
// manual push of tonight's promo to all three platforms with a report back.
async function promoManualPushOnce(env) {
  if (!env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  // Only tonight or tomorrow: a stale manual push weeks later would confuse.
  if (easternDate !== "2026-08-13" && easternDate !== "2026-08-14") return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__promo_manual_2026_08_13__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  await postFbPromo(env, { force: true });
}

// ─── Saturday Gift Posts (Add to Cart series) ─────────────────────────────────

// Eastern wall-clock parts for a cron firing (or now): hour 0-23, minute,
// day 0 = Sunday. Used so every scheduled send keeps its Eastern time.
function etParts(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(ms || Date.now())).map((x) => [x.type, x.value]));
  return {
    hour: Number(p.hour) % 24,
    minute: Number(p.minute),
    day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday),
  };
}

// Which days the Facebook promo has posted in the last five weeks, with the
// weekday, so it is visible whether the Thursday/Sunday evening slot runs.
async function promoDatesReport(env) {
  if (!env.DB) return;
  const { results } = await env.DB.prepare(
    "SELECT slot FROM fb_post_log WHERE slot LIKE 'promo-2026-1%' OR slot LIKE 'promo-2027-%' ORDER BY slot DESC LIMIT 40"
  ).all();
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows = (results || []).map((r) => {
    const d = r.slot.slice(6);
    return d + " " + days[new Date(d + "T12:00:00Z").getUTCDay()];
  });
  await diagPut(env, "promo dates", rows.length ? rows.join("; ") : "none since October");
}

async function giftPostsReport(env) {
  if (!env.DB) return;
  const { results } = await env.DB.prepare(
    "SELECT scheduled_date, slot, posted_at FROM gift_posts WHERE scheduled_date >= '2026-11-01' ORDER BY scheduled_date, slot"
  ).all();
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows = (results || []).map((r) => {
    const wd = days[new Date(r.scheduled_date + "T12:00:00Z").getUTCDay()];
    return `${r.scheduled_date} ${wd} ${r.slot} ${r.posted_at ? "posted" : "waiting"}`;
  });
  await diagPut(env, "gift posts", rows.length ? rows.join("; ") : "none from November on");
}

async function postGiftPost(env, slot) {
  if (!env.FB_PAGE_TOKEN) return;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

  let post;
  try {
    post = await env.DB.prepare(
      "SELECT * FROM gift_posts WHERE scheduled_date = ? AND slot = ? AND posted_at IS NULL"
    ).bind(today, slot).first();
  } catch (e) {
    console.error("Gift post DB read failed:", e.message);
    return;
  }

  if (!post) return;

  try {
    const hasImage = !!post.image_url;
    const endpoint = hasImage
      ? `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`
      : `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/feed`;

    const bodyParts = [
      `message=${encodeURIComponent(post.message)}`,
      `access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`
    ];
    if (hasImage) bodyParts.push(`url=${encodeURIComponent(post.image_url)}`);

    const fbRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: bodyParts.join("&"),
    });

    if (fbRes.ok) {
      const result = await fbRes.json();
      const fbId = result.id || result.post_id || "";
      await env.DB.prepare(
        "UPDATE gift_posts SET posted_at = datetime('now'), fb_post_id = ? WHERE id = ?"
      ).bind(fbId || "", post.id).run();
      console.log("Gift post published: " + slot + " " + today);
    } else {
      const err = await fbRes.text();
      console.error("Gift post failed:", err);
      // Any failure gets reported with Facebook's actual reason.
      if (env.BREVO_API_KEY) {
        try {
          await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
              to: [{ email: "heather@givesendgo.com", name: "Heather" }],
              subject: "Today's gift post did not post to Facebook",
              textContent: "Today's gift post failed on Facebook. Facebook said:\n\n" + err.slice(0, 400) + "\n\nIf that mentions permissions or the token: go to developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate a new token, and store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron",
            }),
          });
        } catch (e2) {}
      }
    }
  } catch (e) {
    console.error("Gift post error:", e.message);
  }

  // Cross-post to X
  if (xConfigured(env)) {
    try {
      const xText = xPromoText(post.message, "");
      const xRes = await xPostTweet(env, xText);
      if (xRes.ok) console.log("X gift post posted: " + slot);
      else console.error("X gift post failed:", (await xRes.text()).slice(0, 200));
    } catch (e) { console.error("X gift post error:", e.message); }
  }

  // Cross-post to LinkedIn
  if (liConfigured(env)) {
    try {
      const liRes = await liPost(env, post.message, "", "");
      if (liRes.ok || liRes.status === 201) console.log("LinkedIn gift post posted: " + slot);
      else console.error("LinkedIn gift post failed:", (await liRes.text()).slice(0, 200));
    } catch (e) { console.error("LinkedIn gift post error:", e.message); }
  }
}

// ─── Challenge Emails ────────────────────────────────────────────────────────

// ─── Beatitudes Recruitment Campaign (Aug 16–31, 2026) ────────────────────────

const BEAT_RECRUIT_EMAILS = [
  {
    date: "2026-08-18", // Tuesday
    time: "09:00",
    subject: "Want to memorize the Beatitudes with me?",
    preview: "A free 30-day challenge begins September 1.",
    body: `Hi {{name}},

I have read the Beatitudes many times. But this September, I don't want to simply read them and move on. I want to hide these words of Jesus in my heart.

Will you join me?

Hide It In Your Heart is a free 30-day challenge to memorize Matthew 5:1–12, one line at a time. Each day includes a short insight, simple memory help, and encouragement from a community learning together.

You can choose NIV, NLT, ESV, or KJV. You don't need to be "good at memorizing." You just need to begin.

We start September 1.`,
    cta: "Join the free Beatitudes challenge",
    link: "https://heatherlynwilson.com/challenge-beatitudes?utm_source=email&utm_medium=email&utm_campaign=beatitudes_launch&utm_content=email_1_invitation",
    closing: "I would love to do this with you.\n\nHeather",
  },
  {
    date: "2026-08-27", // Thursday
    time: "09:00",
    subject: "What if these words were already in your heart?",
    preview: "Peace, mercy, courage, and the words of Jesus when you need them.",
    body: `Hi {{name}},

When life gets noisy, I want the words of Jesus to be louder.

I want truth ready when I am anxious, discouraged, making a difficult decision, or trying to love someone well. That is why I am spending September memorizing the Beatitudes.

For 30 days, we will work through Matthew 5:1–12 together. You'll receive daily guidance, memory tools, and a simple place to track your progress.

You can also create a group and invite friends, your Bible study, or women from your church to participate with you.`,
    cta: "Join Hide It In Your Heart",
    link: "https://heatherlynwilson.com/challenge-beatitudes?utm_source=email&utm_medium=email&utm_campaign=beatitudes_launch&utm_content=email_3_heart",
    closing: "We begin September 1.\n\nHeather",
  },
  {
    date: "2026-08-31", // Monday, evening
    time: "19:00",
    subject: "We begin tomorrow",
    preview: "There is still time to join the free Beatitudes challenge.",
    body: `Hi {{name}},

Tomorrow we begin hiding the Beatitudes in our hearts.

If you've been meaning to sign up, this is your reminder. For the next 30 days, we will memorize Matthew 5:1–12 one line at a time—with daily insight, memory games, encouragement, and a community learning together.

It is free, and you can choose the Bible translation you prefer.`,
    cta: "Join us before we begin",
    link: "https://heatherlynwilson.com/challenge-beatitudes?utm_source=email&utm_medium=email&utm_campaign=beatitudes_launch&utm_content=email_4_last_call",
    closing: "After you register, send the link to one friend and ask her to do it with you. Everything is easier when we don't do it alone.\n\nSee you tomorrow,\n\nHeather",
  },
];

const BEAT_RECRUIT_POSTS = [
  {
    date: "2026-08-16",
    useImage: true,
    message: "I have read the Beatitudes many times. This September, I don't want to simply read them and move on. I want to hide these words of Jesus in my heart.\n\nWill you join me?\n\nHide It In Your Heart is a free 30-day challenge to memorize Matthew 5:1–12 one line at a time. Daily insight. Simple memory help. A community doing it together.\n\nWe begin September 1.\n\nJoin free: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_1_invitation",
  },
  {
    date: "2026-08-19",
    message: "\"I'm not good at memorizing Scripture.\"\n\nYou don't have to be.\n\nWe are taking the Beatitudes one line at a time for 30 days. A few minutes a day, with memory games, practical insight, and encouragement when you miss a day and need to begin again.\n\nThis isn't a performance. It is an invitation to let the words of Jesus settle more deeply into our hearts.\n\nJoin the free challenge: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_2_objection",
  },
  {
    date: "2026-08-21",
    message: "Which line from the Beatitudes has stayed with you the longest?\n\nBlessed are the peacemakers? The merciful? The pure in heart? Those who hunger and thirst for righteousness?\n\nTell me in the comments. Then come memorize all of Matthew 5:1-12 with us during September.\n\nIt's free, and we will do it one line at a time: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_3_engagement",
  },
  {
    date: "2026-08-23",
    useImage: true,
    message: "When life gets noisy, I want the words of Jesus to be louder.\n\nThat is why I am spending September memorizing the Beatitudes. Not all at once. One line at a time, alongside women who want to carry more Scripture with them too.\n\nYou can choose NIV, NLT, ESV, or KJV. The challenge is completely free.\n\nJoin us: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_4_heart",
  },
  {
    date: "2026-08-25",
    message: "Who would you invite to memorize Scripture with you?\n\nYour sister? Your best friend? Your Bible study? The women in your group text?\n\nHide It In Your Heart begins September 1. You can create a group, invite your people, and encourage one another through 30 days of memorizing the Beatitudes.\n\nTag your person, then sign up together: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_5_groups",
  },
  {
    date: "2026-08-28",
    message: "Four days until we begin.\n\nFor 30 days, we are memorizing Matthew 5:1-12 one line at a time. You'll receive a daily insight, memory help, and a simple way to track your progress.\n\nNo pressure to be perfect. Just an invitation to show up and let the words of Jesus take root.\n\nJoin free before September 1: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_6_countdown",
  },
  {
    date: "2026-08-31",
    message: "We begin tomorrow.\n\nThere is still time to join hundreds of women who are reading, learning, and hiding God's Word in their hearts.\n\nFor September, we are memorizing the Beatitudes—one line at a time. Free. Practical. Rooted in the words of Jesus.\n\nJoin now, then send this to one friend: https://heatherlynwilson.com/challenge-beatitudes?utm_source=facebook&utm_medium=organic_social&utm_campaign=beatitudes_launch&utm_content=post_7_last_call",
  },
];

function buildRecruitmentEmailHtml(email, unsubUrl) {
  const bodyHtml = email.body.replace(/{{name}}/g, "{{NAME}}").split("\n\n").map(p => `<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${p}</p>`).join("");
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f7f4ee;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px;">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">HeatherLynWilson.com</span>
</td></tr>
<tr><td style="padding:36px 32px 8px;">
${bodyHtml}
</td></tr>
<tr><td style="padding:0 32px 12px;" align="center">
<a href="${email.link}" style="display:inline-block;padding:14px 28px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-weight:600;font-family:-apple-system,sans-serif;">${email.cta}</a>
</td></tr>
<tr><td style="padding:12px 32px 32px;">
${email.closing.split("\n\n").map(p => `<p style="margin:0 0 12px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${p}</p>`).join("")}
</td></tr>
<tr><td style="padding:16px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
<a href="${unsubUrl}" style="color:#6b7280;">Manage email preferences</a></p>
</td></tr>
</table>
</td></tr></table></body></html>`;
}

async function sendBeatitudesRecruitment(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;

  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const easternHour = parseInt(now.toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }), 10);

  // Find today's email if any
  const todayEmail = BEAT_RECRUIT_EMAILS.find(e => e.date === easternDate);
  if (!todayEmail) return;

  // Morning emails (9am) only fire from the 6:05am or 8:05am trigger
  // Evening email (7pm on Aug 31) fires from the evening trigger
  const isMorningEmail = todayEmail.time === "09:00";
  const isEveningEmail = todayEmail.time === "19:00";
  if (isMorningEmail && easternHour > 12) return;
  if (isEveningEmail && easternHour < 15) return;

  // Dedup: only send once per date
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS beatitudes_recruit_log (slot TEXT PRIMARY KEY, sent_count INTEGER DEFAULT 0, unsub_count INTEGER DEFAULT 0, complaint_count INTEGER DEFAULT 0)").run();
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO beatitudes_recruit_log (slot) VALUES (?)").bind("email-" + easternDate).run();
    if (!ins.meta || ins.meta.changes === 0) { console.log("Beatitudes recruitment email already sent today."); return; }
  } catch (e) {}

  // Check if previous recruitment emails triggered safety thresholds
  try {
    const prev = await env.DB.prepare("SELECT slot, sent_count, unsub_count, complaint_count FROM beatitudes_recruit_log WHERE slot LIKE 'email-%' AND sent_count > 0").all();
    for (const row of (prev.results || [])) {
      if (row.sent_count > 0) {
        const unsubRate = row.unsub_count / row.sent_count;
        const complaintRate = row.complaint_count / row.sent_count;
        if (unsubRate > 0.005 || complaintRate > 0.001) {
          console.log("Beatitudes recruitment STOPPED: previous send exceeded safety threshold. Unsub rate: " + (unsubRate * 100).toFixed(2) + "%, Complaint rate: " + (complaintRate * 100).toFixed(2) + "%");
          // Alert Heather
          await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
              to: [{ email: "heather@givesendgo.com", name: "Heather" }],
              subject: "Beatitudes recruitment paused: high unsubscribe/complaint rate",
              textContent: "A previous Beatitudes recruitment email exceeded the safety threshold.\n\nSend: " + row.slot + "\nSent: " + row.sent_count + "\nUnsubscribes: " + row.unsub_count + " (" + (unsubRate * 100).toFixed(2) + "%)\nComplaints: " + row.complaint_count + " (" + (complaintRate * 100).toFixed(2) + "%)\n\nRemaining recruitment emails have been paused. Review and decide whether to continue.",
            }),
          });
          return;
        }
      }
    }
  } catch (e) {}

  // Load subscribers, excluding anyone already registered for Beatitudes
  const blocked = await loadBlockedEmails(env);
  let subscribers;
  try {
    const q = await env.DB.prepare(
      "SELECT s.email, s.name FROM subscribers s WHERE s.unsubscribed_at IS NULL AND s.email NOT IN (SELECT email FROM challenge_signups WHERE challenge = 'september-beatitudes-2026')"
    ).all();
    subscribers = dedupeByEmail(q.results, blocked);
  } catch (e) {
    console.error("Beatitudes recruitment: could not load subscribers:", e.message);
    return;
  }

  if (!subscribers.length) { console.log("No eligible subscribers for Beatitudes recruitment."); return; }

  const secret = env.NOTIFY_SECRET || "";
  let sent = 0;

  for (let i = 0; i < subscribers.length; i += 10) {
    const batch = subscribers.slice(i, i + 10);
    const promises = batch.map(async (row) => {
      const name = row.name || "there";
      const unsubToken = await hmacHex(secret, row.email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(row.email)}&token=${unsubToken}`;

      const personalEmail = {
        ...todayEmail,
        body: todayEmail.body.replace(/\{\{name\}\}/g, name),
      };
      const html = buildRecruitmentEmailHtml(personalEmail, unsubUrl).replace(/\{\{NAME\}\}/g, name);

      try {
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
            to: [{ email: row.email }],
            subject: todayEmail.subject,
            htmlContent: html,
            headers: { "X-Mailin-Tag": "beatitudes-recruit-" + easternDate },
          }),
        });
        if (res.ok) sent++;
      } catch (e) {}
    });
    await Promise.allSettled(promises);
  }

  // Record sent count for rate monitoring
  try {
    await env.DB.prepare("UPDATE beatitudes_recruit_log SET sent_count = ? WHERE slot = ?").bind(sent, "email-" + easternDate).run();
  } catch (e) {}

  console.log("Beatitudes recruitment email sent to " + sent + " subscribers (" + todayEmail.subject + ")");

  // Schedule a check of unsubscribe/complaint rates after 24 hours
  // (rates are checked before next send, so this is automatic)
}

async function postBeatitudesRecruitment(env) {
  if (!env.FB_PAGE_TOKEN) return;

  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayPost = BEAT_RECRUIT_POSTS.find(p => p.date === easternDate);
  if (!todayPost) return;

  // Dedup
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS beatitudes_recruit_log (slot TEXT PRIMARY KEY, sent_count INTEGER DEFAULT 0, unsub_count INTEGER DEFAULT 0, complaint_count INTEGER DEFAULT 0)").run();
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO beatitudes_recruit_log (slot) VALUES (?)").bind("social-" + easternDate).run();
    if (!ins.meta || ins.meta.changes === 0) { console.log("Beatitudes social post already sent today."); return; }
  } catch (e) {}

  const imageUrl = todayPost.useImage ? (SITE + "/images/og-challenge-v2.png") : "";

  try {
    const hasImage = !!imageUrl;
    const endpoint = hasImage
      ? `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`
      : `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/feed`;

    const bodyParts = [
      `message=${encodeURIComponent(todayPost.message)}`,
      `access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`
    ];
    if (hasImage) bodyParts.push(`url=${encodeURIComponent(imageUrl)}`);

    const fbRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: bodyParts.join("&"),
    });
    if (fbRes.ok) console.log("Beatitudes FB post published: " + easternDate);
    else console.error("Beatitudes FB post failed:", (await fbRes.text()).slice(0, 300));
  } catch (e) { console.error("Beatitudes FB post error:", e.message); }

  // Cross-post to LinkedIn
  if (liConfigured(env)) {
    try {
      const liRes = await liPost(env, todayPost.message, "", "");
      if (liRes.ok || liRes.status === 201) console.log("Beatitudes LinkedIn post published: " + easternDate);
      else console.error("Beatitudes LinkedIn post failed:", (await liRes.text()).slice(0, 300));
    } catch (e) { console.error("Beatitudes LinkedIn post error:", e.message); }
  }
}

async function checkBeatitudesRecruitRates(env) {
  // Check Brevo stats for recent recruitment sends and update unsub/complaint counts
  if (!env.BREVO_API_KEY || !env.DB) return;
  try {
    // Get recent recruitment send dates
    const rows = await env.DB.prepare("SELECT slot, sent_count FROM beatitudes_recruit_log WHERE slot LIKE 'email-%' AND sent_count > 0").all();
    for (const row of (rows.results || [])) {
      const tag = "beatitudes-recruit-" + row.slot.replace("email-", "");
      // Check Brevo for events with this tag
      try {
        const unsubRes = await fetch("https://api.brevo.com/v3/smtp/statistics/events?event=unsubscribed&tags=" + tag + "&limit=100", {
          headers: { "api-key": env.BREVO_API_KEY },
        });
        if (unsubRes.ok) {
          const data = await unsubRes.json();
          const count = (data.events || []).length;
          if (count > 0) {
            await env.DB.prepare("UPDATE beatitudes_recruit_log SET unsub_count = ? WHERE slot = ?").bind(count, row.slot).run();
          }
        }
      } catch (e) {}
      try {
        const compRes = await fetch("https://api.brevo.com/v3/smtp/statistics/events?event=spam&tags=" + tag + "&limit=100", {
          headers: { "api-key": env.BREVO_API_KEY },
        });
        if (compRes.ok) {
          const data = await compRes.json();
          const count = (data.events || []).length;
          if (count > 0) {
            await env.DB.prepare("UPDATE beatitudes_recruit_log SET complaint_count = ? WHERE slot = ?").bind(count, row.slot).run();
          }
        }
      } catch (e) {}
    }
  } catch (e) {}
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// One config per challenge. The same engine sends all of them: for each
// signed-up person it computes their personal day from their own start date
// and sends that day's email. Content for James and the Beatitudes is fetched
// from the JSON files on the site so there is one source of truth.
const CHALLENGE_CONFIGS = [
  { id: "july-2026", total: 31, official: "2026-07-01", hash: "", invite: SITE + "/challenge", footer: "the Bible Challenge" },
  { id: "august-james-2026", total: 31, official: "2026-08-01", hash: "#august-james-2026", invite: SITE + "/challenge-james", footer: "the One Book Deep challenge", contentUrl: SITE + "/challenge/emails-james-prayer.json" },
  // 1 Peter runs 28 days for a February start and 31 for any other month
  // (Heather, December 15, 2026). Each reader's own
  // length comes from firstPeterDays(start). total here is the February launch
  // length, matching the registry. Content is chosen per reader below.
  { id: "obd-first-peter", total: 28, official: "2027-02-01", hash: "#obd-first-peter", invite: SITE + "/challenge-first-peter", footer: "the One Book Deep challenge" },
  { id: "september-beatitudes-2026", total: 30, official: "2026-09-01", hash: "#september-beatitudes-2026", invite: SITE + "/challenge-beatitudes", footer: "the Hide It In Your Heart challenge", contentUrl: SITE + "/challenge/emails-beatitudes.json" },
  { id: "october-proverbs-2026", total: 31, official: "2026-10-01", hash: "#october-proverbs-2026", invite: SITE + "/challenge-proverbs", footer: "the Around the Table challenge", contentUrl: SITE + "/challenge/emails-proverbs.json" },
  { id: "november-thanks-2026", total: 30, official: "2026-11-01", hash: "#november-thanks-2026", invite: SITE + "/challenge-thanks", footer: "the Give Thanks challenge" },
  { id: "december-gospels-2026", total: 31, official: "2026-12-01", hash: "#december-gospels-2026", invite: SITE + "/challenge-gospels", footer: "the God With Us challenge" },
  { id: "beginnings-genesis", total: 31, official: "2027-01-01", hash: "#beginnings-genesis", invite: SITE + "/challenge-beginnings", footer: "the Beginnings challenge", contentUrl: SITE + "/challenge/emails-beginnings.json" },
  { id: "abc-memory-2027", total: 56, official: "2027-01-01", hash: "#abc-memory-2027", invite: SITE + "/challenge-abc", footer: "the ABC Memory Challenge" },
];

async function fetchJsonSafe(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "hlw-cron" } });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

// Email content lives in the challenge_emails D1 table (editable by Heather
// from the admin page). Returns {day: row} or null if the plan is not seeded,
// in which case callers fall back to the packaged content.
// 1 Peter (Living Hope): 28 days when the reader starts in February, 31 in any
// other month. A restart goes by its new start date. Plan "first-peter-28" is
// the February version (Days 12, 16 and 25 of the 31 left out); "first-peter"
// is the 31-day version.
function firstPeterDays(startIso) {
  return String(startIso || "").slice(5, 7) === "02" ? 28 : 31;
}
function firstPeterPlan(startIso) {
  return firstPeterDays(startIso) === 28 ? "first-peter-28" : "first-peter";
}

async function loadPlanEmailMap(env, plan) {
  try {
    const q = await env.DB.prepare(
      "SELECT day, subject, reading, title, focus, verse_ref, prayer_focus, prayer_verse, practice, body FROM challenge_emails WHERE plan = ? ORDER BY day"
    ).bind(plan).all();
    const rows = q.results || [];
    if (!rows.length) return null;
    const map = {};
    rows.forEach(r => { map[r.day] = r; });
    return map;
  } catch (e) { return null; }
}

// Readers can turn off challenge emails and group notifications at
// /api/unsubscribe without touching their signups. Senders skip them.
// One email per address, no matter what the table holds. Guards against
// mixed-case duplicates and any stray double signup rows.
// Fills merge tags in any email text. {{name}} becomes the reader's name;
// any other stray {{tag}} is dropped rather than shown raw.
function fillMergeTags(text, name) {
  if (!text) return text;
  return String(text)
    .replace(/\{\{\s*name\s*\}\}/gi, name || "friend")
    .replace(/\{\{\s*[a-z_]+\s*\}\}/gi, "");
}

// Addresses Brevo has blocked: hard bounces and spam complaints. Brevo
// already refuses to deliver to these, so every attempt is a wasted send
// against the monthly quota and a small ding to sender reputation. Load the
// list once an hour and skip them everywhere.
let BLOCKED_CACHE = { at: 0, set: null };

async function loadBlockedEmails(env) {
  if (BLOCKED_CACHE.set && (Date.now() - BLOCKED_CACHE.at) < 3600000) return BLOCKED_CACHE.set;
  const set = new Set();
  if (env && env.BREVO_API_KEY) {
    try {
      for (let offset = 0; offset < 1000; offset += 100) {
        const res = await fetch("https://api.brevo.com/v3/smtp/blockedContacts?limit=100&offset=" + offset, {
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        });
        if (!res.ok) break;
        const data = await res.json();
        const contacts = data.contacts || [];
        for (const c of contacts) if (c.email) set.add(String(c.email).trim().toLowerCase());
        if (contacts.length < 100) break;
      }
    } catch (e) {}
  }
  BLOCKED_CACHE = { at: Date.now(), set };
  if (set.size) console.log(`Skipping ${set.size} blocked address(es).`);
  return set;
}

function dedupeByEmail(rows, blocked) {
  const seen = new Set();
  return (rows || []).filter(r => {
    const key = String(r.email || "").trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    if (blocked && blocked.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function loadEmailOptouts(env) {
  // challenge = legacy "stop all challenge emails" flag,
  // pair = per-challenge stops saved as "email|challenge-id"
  const out = { challenge: new Set(), group: new Set(), pair: new Set() };
  try {
    const q = await env.DB.prepare(
      "SELECT email, challenge_optout, group_optout FROM email_prefs WHERE challenge_optout = 1 OR group_optout = 1"
    ).all();
    (q.results || []).forEach(r => {
      if (r.challenge_optout) out.challenge.add(r.email);
      if (r.group_optout) out.group.add(r.email);
    });
  } catch (e) {}
  try {
    const p = await env.DB.prepare(
      "SELECT email, challenge FROM challenge_email_optouts"
    ).all();
    (p.results || []).forEach(r => out.pair.add(r.email + "|" + r.challenge));
  } catch (e) {}
  // Challenges a reader archived from the dashboard (December 13, 2026). Kept
  // apart from the opt-outs on purpose: archiving is not unsubscribing, so the
  // Brevo list sync must not treat it as one. Every challenge email still
  // stops while it is archived. See functions/api/challenge-archive.js.
  out.archived = new Set();
  try {
    // A challenge picked back up from a later day, on a date still to come,
    // stays quiet until that date. Its start date was moved back so that the
    // picked date lands on the right day, so without this the reader would be
    // sent the early days again in the meantime.
    const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const a = await env.DB.prepare(
      "SELECT email, challenge FROM challenge_archives WHERE state = 'archived' OR (state = 'resumed' AND resume_day > 1 AND resume_on > ?)"
    ).bind(todayIso).all();
    (a.results || []).forEach(r => out.archived.add(String(r.email || "").trim().toLowerCase() + "|" + r.challenge));
  } catch (e) {}
  return out;
}

function challengeArchived(optouts, email, challengeId) {
  if (!optouts || !optouts.archived) return false;
  return optouts.archived.has(String(email || "").trim().toLowerCase() + "|" + challengeId);
}

function challengeEmailStopped(optouts, email, challengeId) {
  if (!optouts) return false;
  if (optouts.challenge.has(email)) return true;
  if (challengeArchived(optouts, email, challengeId)) return true;
  return optouts.pair.has(email + "|" + challengeId);
}

async function sendChallengeEmails(env) {
  if (!env.BREVO_API_KEY || !env.DB) {
    console.log("No BREVO_API_KEY or DB, skipping challenge emails.");
    return;
  }
  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayDate = new Date(easternDate + "T00:00:00");

  const optouts = await loadEmailOptouts(env);
  for (const cfg of CHALLENGE_CONFIGS) {
    try {
      await sendOneChallenge(env, cfg, todayDate, optouts);
    } catch (e) {
      console.error(`Challenge send failed for ${cfg.id}:`, e.message);
    }
  }
}

async function sendOneChallenge(env, cfg, todayDate, optouts) {
  let results;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, personal_start_date FROM challenge_signups WHERE challenge = ?"
    ).bind(cfg.id).all();
    results = dedupeByEmail(q.results, await loadBlockedEmails(env));
  } catch (e) {
    console.error(`Could not query signups for ${cfg.id}:`, e.message);
    return;
  }
  if (!results.length) return;

  // Load last check-in date per user for this challenge (for inactive detection)
  const lastCheckin = {};
  try {
    const q = await env.DB.prepare(
      "SELECT email, MAX(checked_at) as last_at FROM challenge_checkins WHERE challenge = ? GROUP BY email"
    ).bind(cfg.id).all();
    (q.results || []).forEach(r => { lastCheckin[r.email] = r.last_at; });
  } catch (e) {}
  // Someone who picked an archived challenge back up has not checked in for
  // a while, but choosing a date to start again is engagement. Count the date
  // they picked as their last check-in so they get daily emails again rather
  // than dropping straight to the Monday catch-up.
  try {
    const q = await env.DB.prepare(
      "SELECT email, MAX(resume_on) AS resume_on FROM challenge_archives WHERE challenge = ? AND state IN ('resumed', 'past') AND resume_on IS NOT NULL GROUP BY email"
    ).bind(cfg.id).all();
    const todayIso = todayDate.toISOString().slice(0, 10);
    (q.results || []).forEach(r => {
      if (!r.resume_on || r.resume_on > todayIso) return;
      const prev = lastCheckin[r.email];
      if (!prev || String(prev).slice(0, 10) < r.resume_on) lastCheckin[r.email] = r.resume_on;
    });
  } catch (e) {}

  // Last email open/click per address (written by /api/brevo-events).
  // Someone who opens the emails counts as engaged even without check-ins.
  const lastEngaged = {};
  try {
    const q = await env.DB.prepare(
      "SELECT email, last_engaged FROM email_prefs WHERE last_engaged IS NOT NULL AND last_engaged != ''"
    ).all();
    (q.results || []).forEach(r => { lastEngaged[r.email] = r.last_engaged; });
  } catch (e) {}

  const isMonday = todayDate.getDay() === 1;

  // Community count for this challenge
  let communityCount = 0;
  try {
    const row = await env.DB.prepare(
      "SELECT COUNT(DISTINCT email) as cnt FROM challenge_checkins WHERE challenge = ?"
    ).bind(cfg.id).first();
    communityCount = row ? row.cnt : 0;
  } catch (e) {}

  // Content: the D1 challenge_emails table is the source of truth (editable
  // from the admin page). Fall back to the packaged content if not seeded.
  let dbFB = null, dbFBv2 = null, fbV2Fallback = null, dbNT = null, dbChrono = null, chronoFallback = null, dbMap = null, beatPassage = null;
  const db90 = {}, fb90 = {};
  if (cfg.id === "july-2026") {
    dbFB = await loadPlanEmailMap(env, "full-bible");
    dbFBv2 = await loadPlanEmailMap(env, "full-bible-v2");
    if (!dbFBv2 && results.some(u => u.track === "full-bible")) {
      fbV2Fallback = await fetchJsonSafe(SITE + "/challenge/emails-full-bible-v2.json");
    }
    dbNT = await loadPlanEmailMap(env, "new-testament");
    dbChrono = await loadPlanEmailMap(env, "chronological");
    if (!dbChrono && results.some(u => u.track === "chronological")) {
      chronoFallback = await fetchJsonSafe(SITE + "/challenge/emails-chronological.json");
    }
    // The four 3-month plans all work the same way: weekly emails, content
    // from the D1 table first, packaged JSON as the fallback.
    for (const p of ["bible-90", "chrono-90", "ot-90", "nt-90"]) {
      db90[p] = await loadPlanEmailMap(env, p);
      if (!db90[p] && results.some(u => u.track === p)) {
        fb90[p] = await fetchJsonSafe(SITE + "/challenge/emails-" + p + ".json");
      }
    }
  } else if (cfg.id === "august-james-2026") {
    dbMap = await loadPlanEmailMap(env, "james");
  } else if (cfg.id === "obd-first-peter") {
    // Both lengths load once; each reader gets theirs by start month. The
    // packaged files are the fallback if a plan has no rows.
    for (const [p, file] of [["first-peter", "emails-first-peter-31.json"], ["first-peter-28", "emails-first-peter.json"]]) {
      db90[p] = await loadPlanEmailMap(env, p);
      if (!db90[p]) fb90[p] = await fetchJsonSafe(SITE + "/challenge/" + file);
    }
  } else if (cfg.id === "september-beatitudes-2026") {
    dbMap = await loadPlanEmailMap(env, "beatitudes");
    // Loaded once for the whole run: the daily card caption quotes each
    // reader's own translation.
    beatPassage = await fetchJsonSafe(SITE + "/challenge/beatitudes-passage.json");
  } else if (cfg.id === "october-proverbs-2026") {
    dbMap = await loadPlanEmailMap(env, "proverbs");
  } else if (cfg.id === "beginnings-genesis") {
    dbMap = await loadPlanEmailMap(env, "beginnings");
  } else if (cfg.id === "november-thanks-2026" || cfg.id === "december-gospels-2026") {
    const trackPlans = cfg.id === "november-thanks-2026"
      ? { "one-psalm": "thanks", "all-psalms": "psalms-150" }
      : { "four-gospels": "gospels", "luke": "luke" };
    for (const t of Object.keys(trackPlans)) {
      const p = trackPlans[t];
      db90[p] = await loadPlanEmailMap(env, p);
      if (!db90[p] && results.some(u => u.track === t)) {
        fb90[p] = await fetchJsonSafe(SITE + "/challenge/emails-" + p + ".json");
      }
    }
  } else if (cfg.id === "abc-memory-2027") {
    db90["abc"] = null; // ABC uses JSON file directly, not D1 columns
    fb90["abc"] = await fetchJsonSafe(SITE + "/challenge/emails-abc.json");
  }

  let content = null;
  if (cfg.contentUrl && !dbMap) {
    content = await fetchJsonSafe(cfg.contentUrl);
    if (!content) { console.error(`No content for ${cfg.id}, skipping.`); return; }
  }
  // Around the Table, Your Table track: questions and challenge are edited in
  // the email editor as plan "proverbs-solo" (questions in prayer_focus, one
  // per line; challenge in focus). The packaged file is the fallback for any
  // day that has not been filled in.
  let provPackaged = null, provSoloMap = null;
  if (cfg.id === "october-proverbs-2026") {
    provPackaged = content || await fetchJsonSafe(cfg.contentUrl);
    provSoloMap = await loadPlanEmailMap(env, "proverbs-solo");
  }

  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const validUntil = "2027-07-01";
  let sent = 0, errors = 0, due = 0;

  for (let i = 0; i < results.length; i += 10) {
    const batch = results.slice(i, i + 10);
    const promises = batch.map(async (user) => {
      if (challengeEmailStopped(optouts, user.email, cfg.id)) return;
      const startStr = user.personal_start_date || cfg.official;
      const userStart = new Date(startStr + "T00:00:00");
      const diffMs = todayDate - userStart;
      const personalDay = diffMs < 0 ? 0 : Math.floor(diffMs / 86400000) + 1;
      const is90 = String(user.track || "").endsWith("-90");
      const userTotal = is90 ? 90 : (cfg.id === "obd-first-peter" ? firstPeterDays(startStr) : cfg.total);
      if (personalDay < 1 || personalDay > userTotal) return;
      // The 3-month plans get one email at the start of each week, not daily
      if (is90 && (personalDay - 1) % 7 !== 0) return;
      due++;

      const name = user.name || "friend";
      const email = user.email;

      // Inactive detection (tightened August 2026 for email costs): daily
      // emails go only to people who are either doing the challenge
      // (checked in within 5 days) or reading the emails (opened/clicked
      // within 5 days, reported by Brevo via /api/brevo-events). Everyone
      // else drops to the Monday catch-up, and comes back to daily the
      // moment they re-engage. First 7 days always daily.
      if (personalDay > 7 && !is90) {
        const lastAt = lastCheckin[email];
        let daysSinceCheckin = personalDay; // never checked in = treat as inactive since start
        if (lastAt) {
          const lastDate = new Date(lastAt.includes("T") ? lastAt : lastAt + "T00:00:00");
          daysSinceCheckin = Math.floor((todayDate - lastDate) / 86400000);
        }
        let daysSinceOpen = 9999;
        const engAt = lastEngaged[email];
        if (engAt) {
          const engDate = new Date(engAt.includes("T") ? engAt : engAt.replace(" ", "T") + "Z");
          if (!isNaN(engDate)) daysSinceOpen = Math.floor((todayDate - engDate) / 86400000);
        }
        const daysSinceAnyEngagement = Math.min(daysSinceCheckin, daysSinceOpen);
        if (daysSinceAnyEngagement >= 5) {
          if (!isMonday) return; // skip daily email for inactive users on non-Monday
          // Monday: send weekly catch-up summary instead of daily email
          const dashToken = await hmacHex(secret, email + ":challenge:" + validUntil);
          const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}${cfg.hash}`;
          const unsubToken = await hmacHex(secret, email);
          const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
          try {
            const weeklyHtml = buildWeeklyCatchupEmail(name, cfg, user.track, personalDay, userTotal, startStr, dashboardUrl, unsubUrl);
            const res = await fetch("https://api.brevo.com/v3/smtp/email", {
              method: "POST",
              headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
              body: JSON.stringify({
                sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
                to: [{ email, name }],
                subject: "Your week in the Word: where you are and what is next",
                htmlContent: weeklyHtml,
              }),
            });
            if (res.ok) sent++;
            else errors++;
          } catch (e) { errors++; }
          return;
        }
      }

      const dashToken = await hmacHex(secret, email + ":challenge:" + validUntil);
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}${cfg.hash}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;

      let subject, htmlContent;

      // Near the finish line, point them at the other challenges: two days
      // before the end (plan ahead) and on the last day (keep going). The
      // 3-month plans get it on their final weekly email.
      const week90 = is90 ? Math.floor((personalDay - 1) / 7) + 1 : 0;
      const isLastEmail = is90 ? (week90 === 13) : (personalDay === userTotal);
      const showNext = isLastEmail || (!is90 && personalDay === userTotal - 2);
      const nextBlock = showNext ? buildWhatsNextBlock(cfg.id, isLastEmail) : "";

      // Build group status block for this user
      let groupBlock = "";
      let groupName = "";
      try {
        const gr = await env.DB.prepare(
          "SELECT g.id, g.name FROM challenge_groups g INNER JOIN group_members gm ON gm.group_id = g.id WHERE gm.email = ? AND g.challenge = ? LIMIT 1"
        ).bind(email, cfg.id).first();
        if (gr) groupName = gr.name || "";
        if (gr && personalDay > 1) {
          const yesterdayDay = personalDay - 1;
          const mc = await env.DB.prepare("SELECT COUNT(*) as total FROM group_members WHERE group_id = ?").bind(gr.id).first();
          const cc = await env.DB.prepare(
            "SELECT COUNT(DISTINCT cc.email) as cnt FROM challenge_checkins cc INNER JOIN group_members gm ON gm.email = cc.email AND gm.group_id = ? WHERE cc.challenge = ? AND cc.day = ?"
          ).bind(gr.id, cfg.id, yesterdayDay).first();
          const total = mc ? mc.total : 0;
          const checked = cc ? cc.cnt : 0;
          if (total > 1) {
            const allRead = checked >= total;
            const statusText = allRead ? "Everyone read yesterday!" : checked + " of " + total + " friends read yesterday.";
            groupBlock = `<tr><td style="padding:0 32px 20px;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;border-radius:6px;">
<tr><td style="padding:14px 20px;">
<p style="margin:0;font-size:14px;font-weight:600;color:#1f2937;font-family:-apple-system,sans-serif;">Your group: ${gr.name}</p>
<p style="margin:4px 0 0;font-size:14px;color:#4b5563;font-family:-apple-system,sans-serif;">${statusText} <a href="${dashboardUrl}" style="color:#b85638;font-weight:600;">See your group &rarr;</a></p>
</td></tr></table></td></tr>`;
          }
        }
      } catch (e) {}

      if (cfg.id === "july-2026") {
        let d = null;
        let dayLabel = "DAY " + personalDay + " OF 31";
        if (is90) {
          const week = Math.floor((personalDay - 1) / 7) + 1;
          const map = db90[user.track];
          const fb = fb90[user.track];
          d = (map && map[week]) || (fb && fb[week - 1]);
          dayLabel = "WEEK " + week + " OF 13";
        } else if (user.track === "chronological") {
          d = (dbChrono && dbChrono[personalDay]) || (chronoFallback && chronoFallback[personalDay - 1]);
        } else if (user.track === "new-testament") {
          d = (dbNT && dbNT[personalDay]) || EMAILS_NT[personalDay - 1];
        } else if (startStr >= "2026-07-29") {
          // Rebalanced whole-Bible plan for readers who start July 29 or later
          d = (dbFBv2 && dbFBv2[personalDay]) || (fbV2Fallback && fbV2Fallback[personalDay - 1]) || EMAILS_FB[personalDay - 1];
        } else {
          d = (dbFB && dbFB[personalDay]) || EMAILS_FB[personalDay - 1];
        }
        if (!d) return;
        subject = d.subject;
        const bodyText = d.body.replace("Good morning.", `Good morning, ${name}.`);
        htmlContent = buildEmailHtml(dayLabel, d.reading, bodyText, dashboardUrl, communityCount, unsubUrl, nextBlock, groupBlock);
      } else if (cfg.id === "august-james-2026") {
        const d = (dbMap && dbMap[personalDay]) || (content && content[personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": James");
        let body = d.body.replace("Good morning.", `Good morning, ${name}.`);
        const heading = d.reading || "James 1-5";
        const eyebrow = d.prayer_focus ? ("Prayer focus: " + d.prayer_focus) : "Today's reading";
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow, heading, body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
      } else if (cfg.id === "obd-first-peter") {
        const fpPlan = firstPeterPlan(startStr);
        const d = (db90[fpPlan] && db90[fpPlan][personalDay]) || (fb90[fpPlan] && fb90[fpPlan][personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": 1 Peter");
        let body = d.body.replace("Good morning!", `Good morning, ${name}!`);
        const heading = d.reading || "1 Peter 1-5";
        const eyebrow = d.prayer_focus ? ("Today's hope: " + d.prayer_focus) : "Today's reading";
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: userTotal, eyebrow, heading, body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
      } else if (cfg.id === "september-beatitudes-2026") {
        const d = (dbMap && dbMap[personalDay]) || (content && content[personalDay - 1]);
        if (!d) return;
        subject = "Day " + personalDay + ": " + (d.title || "The Beatitudes");
        let body = (d.body || "");
        if (d.practice) body += "\n\nToday: " + d.practice;
        const cardBlock = beatitudeCardBlock(d.beatitude, user.track, beatPassage, dashboardUrl);
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: d.focus || "Today", heading: d.title || "The Beatitudes", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock, imageBlock: cardBlock });
      } else if (cfg.id === "october-proverbs-2026") {
        const d = (dbMap && dbMap[personalDay]) || (content && content[personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": Proverbs " + personalDay);
        // The D1 rows have no columns for the Your Table questions and
        // challenge, so those always come from the packaged file. Only the
        // solo fields are borrowed; everything else stays as edited in D1.
        const pk = (provPackaged && provPackaged[personalDay - 1]) || {};
        const so = (provSoloMap && provSoloMap[personalDay]) || {};
        const dm = Object.assign({}, d);
        const soloQs = String(so.prayer_focus || "").split("\n").map(x => x.trim()).filter(Boolean);
        dm.q_solo = soloQs.length ? soloQs : pk.q_solo;
        dm.solo_challenge = String(so.focus || "").trim() || pk.solo_challenge;
        // The editor's "Verses for little ones" box wins; the packaged file
        // fills any day where it is empty, so families get it every day.
        dm.littles = String(d.verse_ref || "").trim() || pk.littles || "";
        const body = composeProverbsEmailBody(dm, user.track, dashboardUrl);
        // Until 28 September 2026 every signup was saved as family, so some
        // family readers meant Your Table. Day 1 tells them how to switch.
        const switchBlock = (personalDay === 1 && user.track !== "your-table")
          ? `<tr><td style="padding:0 32px 24px;"><p style="margin:0;padding:14px 16px;background:#faf6ef;border:1px solid #e5e0d5;border-radius:6px;font-size:15px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Reading on your own or as a couple? You can switch to Your Table, with questions for adults instead of kids. <a href="${dashboardUrl}" style="color:#b85638;font-weight:600;">Switch on your dashboard</a>.</p></td></tr>`
          : "";
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: d.reading || ("Proverbs " + personalDay), heading: d.title || "Around the Table", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock, imageBlock: switchBlock });
      } else if (cfg.id === "beginnings-genesis") {
        const d = (dbMap && dbMap[personalDay]) || (content && content[personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": " + (d.title || "Beginnings"));
        // Day 31 has no reading. It is the closing: the timeline is finished
        // and she reads back everything she noticed about God.
        const closing = !d.reading || d.reading === "\u2014";
        let body = (d.body || "").replace("Good morning.", `Good morning, ${name}.`);
        body += closing
          ? "\n\nOpen your journal and read it back. Thirty lines about who God is, and you found every one of them yourself."
          : "\n\nOne line before you close it: what did this show you about God?";
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: closing ? "The whole story" : (d.reading || "Today's reading"), heading: d.title || "Beginnings", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
      } else if (cfg.id === "november-thanks-2026") {
        const plan = user.track === "all-psalms" ? "psalms-150" : "thanks";
        const d = (db90[plan] && db90[plan][personalDay]) || (fb90[plan] && fb90[plan][personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": Give Thanks");
        let body = (d.body || "").replace("Good morning.", `Good morning, ${name}.`);
        const pr = d.prompt || d.practice || "";
        if (pr) body += "\n\nToday's list: " + pr;
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: d.reading || "Today's psalm", heading: d.title || "Give Thanks", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
      } else if (cfg.id === "december-gospels-2026") {
        const plan = user.track === "luke" ? "luke" : "gospels";
        const d = (db90[plan] && db90[plan][personalDay]) || (fb90[plan] && fb90[plan][personalDay - 1]);
        if (!d) return;
        subject = d.subject || ("Day " + personalDay + ": The Gospels");
        // Beginnings pointer (Heather, Dec 15 2026): last two days only, and only when the send itself
        // is on Dec 30 or 31 Eastern, so a late starter reaching Day 30 in January never gets it.
        const gospelsEtDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
        const gospelsBlock = ((personalDay === 30 || personalDay === 31) && (gospelsEtDate === "2026-12-30" || gospelsEtDate === "2026-12-31"))
          ? "January starts Friday\n\nYou have read the Gospels with me all month. Come start the year at the beginning with me: Beginnings, all of Genesis in 31 days, starting January 1.\n\nJoin Beginnings:\nhttps://heatherlynwilson.com/challenge-beginnings" : "";
        let body = (d.body || "").replace("Good morning.", `Good morning, ${name}.`);
        if (gospelsBlock) body = body.replace(/\s+$/, "") + "\n\n" + gospelsBlock;
        htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: (d.focus ? d.focus + " | " : "") + (d.reading || "Today's reading"), heading: d.title || "God With Us", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
      } else if (cfg.id === "abc-memory-2027") {
        // ABC emails only go out on the specific days each letter is released
        const ABC_EMAIL_DAYS = {1:"A",3:"B",5:"C",8:"D",10:"E",12:"F",15:"G",17:"H",19:"I",22:"J",24:"K",26:"L",29:"M",31:"N",33:"O",36:"P",37:"Q",38:"R",40:"S",43:"T",44:"U",45:"V",46:"W",47:"X",48:"Y",56:"Z"};
        if (!ABC_EMAIL_DAYS[personalDay]) return;
        const abcEntries = Array.isArray(fb90["abc"]) ? fb90["abc"] : [];
        const d = abcEntries.find(e => e.day === personalDay);
        if (!d) return;
        const letter = d.letter || ABC_EMAIL_DAYS[personalDay];
        const isReview = d.type === "review" || d.type === "celebration";
        if (isReview) {
          subject = "Review Day — " + (d.cue || "How many can you remember?");
          const body = `Good morning, ${name}.\n\n${d.review_title || "Review Day"}\n\n${d.review_prompt || ""}\n\nLetters: ${d.review_scope || "all"}\n\nOpen your dashboard to practice:\n${dashboardUrl}`;
          htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: "DAY " + personalDay + " — REVIEW", heading: d.review_title || "Review Day", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock });
        } else {
          subject = letter + " is for \"" + (d.cue || letter + "...") + "\"";
          const imageBlock = d.image ? `<tr><td align="center" style="padding:0 32px 16px;"><img src="${SITE}${d.image}" width="200" alt="${letter}" style="width:200px;max-width:100%;height:auto;border-radius:8px;display:block;"></td></tr>` : "";
          const withKidsBlock = d.with_kids ? `<tr><td style="padding:0 32px 16px;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;border-left:3px solid #c8a365;border-radius:4px;"><tr><td style="padding:14px 18px;"><p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#c8a365;font-family:-apple-system,sans-serif;">WITH YOUR KIDS</p><p style="margin:0;font-size:14px;line-height:1.6;color:#1f2937;font-family:-apple-system,sans-serif;">${d.with_kids}</p></td></tr></table></td></tr>` : "";
          let body = `Good morning, ${name}.\n\nToday's verse:\n\n${d.verse || ""}\n\n${d.reference || ""} ${d.translation || ""}${d.with_kids ? "\n\nWith your kids: " + d.with_kids : ""}\n\nPractice on your dashboard:\n${dashboardUrl}\n\n${NIV_CREDIT}`;
          const verseBlock = `<tr><td style="padding:0 32px 16px;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;border-left:3px solid #b85638;border-radius:4px;"><tr><td style="padding:16px 20px;"><p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;color:#b85638;font-family:-apple-system,sans-serif;">${d.cue || letter + "..."}</p><p style="margin:0;font-size:15px;line-height:1.7;color:#1f2937;font-family:Georgia,serif;font-style:italic;">${d.verse || ""}</p>${d.reference ? `<p style="margin:8px 0 0;font-size:13px;color:#6b7280;font-family:-apple-system,sans-serif;">— ${d.reference}</p>` : ""}</td></tr></table></td></tr>`;
          const imageBlock2 = d.image ? `<tr><td align="center" style="padding:0 32px 16px;"><img src="${SITE}${d.image}" width="200" alt="${letter}" style="width:200px;max-width:100%;height:auto;border-radius:8px;display:block;margin:0 auto;"></td></tr>` : "";
          htmlContent = buildChallengeEmail({ dayNum: personalDay, total: cfg.total, eyebrow: "DAY " + personalDay + " — LETTER " + letter, heading: "\"" + (d.cue || letter + "...") + "\"", body, dashboardUrl, communityCount, invite: cfg.invite, footer: cfg.footer, unsubUrl, groupBlock, nextBlock, imageBlock: imageBlock2 + verseBlock + withKidsBlock + NIV_CREDIT_BLOCK });
        }
      } else {
        return;
      }

      // Append group name to subject for group members
      if (groupName) subject = subject + " | " + groupName;

      // Safety net: content edited in the admin email editor can contain
      // merge tags like {{name}}. Fill them in here so a reader never sees
      // a raw tag, no matter which challenge or content source it came from.
      subject = fillMergeTags(subject, name);
      htmlContent = fillMergeTags(htmlContent, name);

      // One email per person, per challenge, per Eastern day, ever. The nudges,
      // the streak savers, the Facebook posts and the completion emails all
      // guard themselves this way; the main daily send was the one that did
      // not, so a re-run or a retry would have sent the whole list a second
      // copy. Claiming the slot before sending means a crash mid-send costs at
      // most that one email rather than duplicating every address before it.
      try {
        await env.DB.prepare(
          "CREATE TABLE IF NOT EXISTS challenge_send_log (k TEXT PRIMARY KEY, sent_at TEXT DEFAULT (datetime('now')))"
        ).run();
        // todayDate is the Eastern day this run is for, passed in by the
        // caller. easternDate is not in scope here; it belongs to
        // sendChallengeEmails, one function up.
        const slot = cfg.id + "|" + email + "|" + todayDate.toISOString().slice(0, 10);
        const claim = await env.DB.prepare(
          "INSERT OR IGNORE INTO challenge_send_log (k) VALUES (?)"
        ).bind(slot).run();
        if (!claim.meta || claim.meta.changes === 0) return; // already sent today
      } catch (e) {
        // If the log cannot be written, send anyway. A missed email is worse
        // than a rare duplicate, and this is the path that runs every morning.
        console.error("send-log guard failed, sending anyway:", e && e.message);
      }

      try {
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
            to: [{ email, name }],
            subject,
            htmlContent,
          }),
        });
        if (res.ok) sent++;
        else { errors++; console.error(`Failed ${email} (${cfg.id}): ${res.status}`); }
      } catch (e) { errors++; }
    });
    await Promise.allSettled(promises);
  }

  console.log(`${cfg.id}: ${results.length} signups, ${due} due today, sent ${sent}, errors ${errors}.`);
  await diagPut(env, "sent:" + cfg.id, new Date().toISOString().slice(0, 10) + ": " + sent + " daily sent, " + results.length + " total signups");
}

// Around the Table daily email body. Content comes from either the JSON file
// (q_young/q_teen/q_solo arrays, family_challenge/solo_challenge, tip) or the
// D1 challenge_emails table. Track "your-table" gets the solo questions;
// everything else gets the family questions.
function composeProverbsEmailBody(d, track, dashboardUrl) {
  // Heather's daily emails open with the reader's name and close with her
  // sign-off. {{name}} is filled in by fillMergeTags before sending.
  let out = "Good morning, {{name}}.\n\n" + (d.body || "");
  if (track === "your-table") {
    const qs = Array.isArray(d.q_solo) ? d.q_solo : [];
    const challenge = d.solo_challenge || "";
    if (qs.length) out += "\n\nToday's questions:\n" + qs.map(q => "• " + q).join("\n");
    if (challenge) out += "\n\nToday's challenge: " + challenge;
  } else {
    const qy = Array.isArray(d.q_young) ? d.q_young : (d.prayer_focus ? String(d.prayer_focus).split("\n").filter(Boolean) : []);
    const qt = Array.isArray(d.q_teen) ? d.q_teen : (d.prayer_verse ? String(d.prayer_verse).split("\n").filter(Boolean) : []);
    const fam = d.family_challenge || d.focus || "";
    const tip = d.tip || d.practice || "";
    const littles = d.littles || d.verse_ref || "";
    if (littles) out += "\n\nReading with little ones? Read just " + littles + " out loud. Proverbs talks honestly about grown-up things, so this keeps the reading age right. Older kids and parents read the whole chapter.";
    if (qy.length) out += "\n\nFor ages 5 to 10:\n" + qy.map(q => "• " + q).join("\n");
    if (qt.length) out += "\n\nFor ages 11 to 17:\n" + qt.map(q => "• " + q).join("\n");
    if (fam) out += "\n\nFamily challenge: " + fam;
    if (tip) out += "\n\nReal life tip: " + tip;
  }
  // Heather wants readers on the site writing in their journal (October 1 2026).
  out += "\n\n" + proverbsJournalLine(track, dashboardUrl);
  out += "\n\nYour friend,\nHeather";
  return out;
}

function proverbsJournalLine(track, dashboardUrl) {
  const open = dashboardUrl
    ? '<a href="' + dashboardUrl + '" style="color:#b85638;font-weight:600;">Open your dashboard</a>'
    : "Open your dashboard";
  return track === "your-table"
    ? open + " and jot down your answers in your journal."
    : open + " and jot down what your kids said in your Family Notes.";
}

// Generic challenge email used by James and the Beatitudes.
// Weekly catch-up email for inactive readers (no check-in in 7+ days).
// Lists the coming week's readings with dates so they know what to read.
function buildWeeklyCatchupEmail(name, cfg, track, personalDay, userTotal, startStr, dashboardUrl, unsubUrl) {
  const greeting = name || "friend";
  // Build the next 7 days of readings
  const userStart = new Date(startStr + "T00:00:00");
  let rows = "";
  for (let d = personalDay; d < Math.min(personalDay + 7, userTotal + 1); d++) {
    const dayDate = new Date(userStart.getTime() + (d - 1) * 86400000);
    const dateLabel = dayDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    rows += `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e0d5;font-family:-apple-system,sans-serif;">
<span style="font-size:13px;font-weight:700;color:#b85638;min-width:50px;display:inline-block;">Day ${d}</span>
<span style="font-size:14px;color:#6b7280;margin-left:4px;">${dateLabel}</span>
</td></tr>`;
  }

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;"><tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#fff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span>
<span style="float:right;color:#c8a365;font-size:13px;font-family:-apple-system,sans-serif;font-weight:600;padding-top:4px;">WEEKLY UPDATE</span>
</td></tr>
<tr><td style="padding:36px 32px 16px;">
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Good morning, ${greeting}.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">It has been a little while since you checked in. No guilt in that. Life is full. Here is where you are and what is ahead this week:</p>
</td></tr>
<tr><td style="padding:0 32px 16px;">
<p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#1f2937;font-family:-apple-system,sans-serif;">You are on Day ${personalDay} of ${userTotal}</p>
<table width="100%" cellpadding="0" cellspacing="0">${rows}</table>
</td></tr>
<tr><td style="padding:16px 32px 24px;">
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Pick any day and start there. Your dashboard has the full reading for each one. When you check in again, your daily emails will pick right back up.</p>
</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<a href="${dashboardUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#fff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Open My Dashboard</a>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this weekly summary because you have not checked in recently. Check in on your dashboard and your daily emails will resume.<br>
<a href="${unsubUrl}" style="color:#6b7280;">Manage email preferences</a></p>
</td></tr>
</table></td></tr></table></body></html>`);
}

// "What's next" block, shown near the end of every challenge (two days
// before the finish and on the last day) so readers pick their next
// challenge while the habit is strong.
function buildWhatsNextBlock(currentId, finished) {
  const items = [];
  if (currentId === "july-2026") {
    items.push({ name: "Read it again, a different way", url: SITE + "/bible-plans", desc: "Chronological, the New Testament, or a gentler 3 month pace. Use Start over on your dashboard to switch plans and keep your history." });
  } else {
    items.push({ name: "The Bible Reading Challenge", url: SITE + "/challenge-bible", desc: "The whole Bible or the New Testament, in 31 days or 3 months. Start any day you like." });
  }
  if (currentId !== "august-james-2026") {
    items.push({ name: "One Book Deep: James", url: SITE + "/challenge-james", desc: "The entire book of James every day for a month, with a daily prayer focus and journal." });
  }
  if (currentId !== "obd-first-peter") {
    items.push({ name: "Living Hope: 1 Peter", url: SITE + "/challenge-first-peter", desc: "The entire book of 1 Peter every day for a month, writing down where you need the hope." });
  }
  if (currentId !== "september-beatitudes-2026") {
    items.push({ name: "Hide It In Your Heart", url: SITE + "/challenge-beatitudes", desc: "Memorize the Beatitudes in 30 days, one line at a time, with games that make it stick." });
  }
  if (currentId !== "october-proverbs-2026") {
    items.push({ name: "Around the Table", url: SITE + "/challenge-proverbs", desc: "One Proverbs chapter a day as a family. Questions for the kids, at the table or in the car." });
  }
  if (currentId !== "november-thanks-2026") {
    items.push({ name: "Give Thanks", url: SITE + "/challenge-thanks", desc: "A psalm a day and a gratitude list that becomes a keepsake for the Thanksgiving table. Or all 150 Psalms in a month." });
  }
  if (currentId !== "december-gospels-2026") {
    items.push({ name: "God With Us", url: SITE + "/challenge-gospels", desc: "All four Gospels in a month with the manger landing on Christmas Eve, or Luke one chapter a day." });
  }
  if (currentId !== "abc-memory-2027") {
    items.push({ name: "ABC Memory Challenge", url: SITE + "/challenge-abc", desc: "8 weeks, 21 verses, A to Y. The alphabet is your memory system. Start any Monday." });
  }
  const rows = items.map(it =>
    `<p style="margin:0 0 12px;font-size:14px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;"><a href="${it.url}" style="color:#b85638;font-weight:600;text-decoration:none;">${it.name}</a><br>${it.desc}</p>`
  ).join("");
  const head = finished ? "You made it. Do not stop here." : "Almost there. Pick your next one now.";
  const sub = finished
    ? "The habit you built is the real win. Here is where to take it next:"
    : "Just a couple of days left. Deciding your next challenge now is the best way to keep the habit going:";
  return `<tr><td style="padding:0 32px 24px;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;border:1px solid #e5e0d5;border-radius:8px;">
<tr><td style="padding:20px 22px;">
<p style="margin:0 0 4px;font-size:12px;color:#b85638;font-family:-apple-system,sans-serif;font-weight:700;letter-spacing:1px;text-transform:uppercase;">WHAT'S NEXT</p>
<p style="margin:0 0 12px;font-size:17px;color:#1f2937;font-family:Georgia,serif;font-weight:600;">${head}</p>
<p style="margin:0 0 14px;font-size:14px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">${sub}</p>
${rows}
</td></tr></table>
</td></tr>`;
}

// Any bare web address in an email body becomes a real tappable link.
// Some mail apps auto-link raw URLs, but Outlook and others show dead
// text, so the builders make it explicit. Skips URLs already inside tags.
// Every link to the site in an email carries utm_source=email, so the
// traffic chart can show how many visits each email drives.
function tagEmailLinks(html) {
  return html.replace(/href="(https:\/\/heatherlynwilson\.com[^"]*)"/g, (m, url) => {
    if (url.includes("utm_source=")) return m;
    // The tag goes before any #challenge part, or the dashboard reads it as
    // part of the challenge name.
    const hashAt = url.indexOf("#");
    const base = hashAt >= 0 ? url.slice(0, hashAt) : url;
    const frag = hashAt >= 0 ? url.slice(hashAt) : "";
    return 'href="' + base + (base.includes("?") ? "&" : "?") + 'utm_source=email' + frag + '"';
  });
}

function linkifyUrls(text) {
  return String(text).replace(/(^|[^"'>=])(https?:\/\/[^\s<]+)/g, (all, lead, url) => {
    const m = url.match(/[.,)!?;:]+$/);
    const trail = m ? m[0] : "";
    const clean = trail ? url.slice(0, -trail.length) : url;
    return lead + '<a href="' + clean + '" style="color:#b85638;font-weight:600;">' + clean + "</a>" + trail;
  });
}

// The picture for the Beatitude a reader is working on today. Cards 1-8 are
// Matthew 5:3 through 5:10; other days (the overview and the closing days)
// have no single card, so nothing is shown. The verse under the picture comes
// from the reader's own translation, which is stored in their track.
const BEAT_CARD_REFS = ["Matthew 5:3", "Matthew 5:4", "Matthew 5:5", "Matthew 5:6", "Matthew 5:7", "Matthew 5:8", "Matthew 5:9", "Matthew 5:10"];

function beatitudeCardBlock(beatNum, translation, passage, dashboardUrl) {
  const n = parseInt(beatNum, 10);
  if (!Number.isFinite(n) || n < 1 || n > 8) return "";
  const ref = BEAT_CARD_REFS[n - 1];
  let verse = "";
  try {
    const tr = passage && (passage[translation] || passage.niv);
    const v = tr && tr.verses && tr.verses.filter((x) => x.beatitude === n)[0];
    if (v) verse = v.text;
  } catch (e) {}
  const img = SITE + "/images/beatitudes/card" + n + ".jpg";
  return `<tr><td style="padding:0 32px 24px;" align="center">
<a href="${dashboardUrl}" style="text-decoration:none;"><img src="${img}" width="300" alt="${ref} memory card" style="width:300px;max-width:100%;height:auto;border:1px solid #e5e0d5;border-radius:8px;display:block;"></a>
<p style="margin:10px 0 0;font-size:13px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.6;"><strong style="color:#b85638;">${ref}</strong>${verse ? "<br>" + verse : ""}</p>
</td></tr>`;
}

function buildChallengeEmail({ dayNum, total, eyebrow, heading, body, dashboardUrl, communityCount, invite, footer, unsubUrl, groupBlock, nextBlock, imageBlock }) {
  const paragraphs = body.split("\n\n").map(p => {
    if (p === "Heather" || p.startsWith("With love,") || p.startsWith("Shine Brightly,") || p.startsWith("Your friend,")) {
      return `<p style="margin:12px 0 0;font-size:18px;color:#1f2937;font-style:italic;font-family:Georgia,serif;">${p.replace("\n", "<br>")}</p>`;
    }
    return `<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${linkifyUrls(p).replace(/\n/g, "<br>")}</p>`;
  }).join("\n");

  // Heather asked for the global headcount to come out of the emails entirely.
  // A reader in a group sees their own group's progress in groupBlock above,
  // which is the number that means something to them. A reader with no group
  // sees nothing here rather than a crowd figure.
  const communityBlock = "";

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span>
<span style="float:right;color:#c8a365;font-size:13px;font-family:-apple-system,sans-serif;font-weight:600;padding-top:4px;">DAY ${dayNum} OF ${total}</span>
</td></tr>
<tr><td style="padding:28px 32px 8px;">
<p style="margin:0 0 4px;font-size:12px;color:#b85638;font-family:-apple-system,sans-serif;font-weight:600;letter-spacing:1px;text-transform:uppercase;">${eyebrow}</p>
<p style="margin:0 0 10px;font-size:22px;color:#1f2937;font-family:Georgia,serif;font-weight:600;">${heading}</p>
<p style="margin:0 0 20px;"><a href="${dashboardUrl}" style="font-size:14px;color:#b85638;font-family:-apple-system,sans-serif;font-weight:600;text-decoration:none;">&#x2713; Done reading? Check it off here &rarr;</a></p>
</td></tr>
<tr><td style="padding:0 32px 24px;">${paragraphs}</td></tr>
${imageBlock || ""}
${groupBlock || ""}<tr><td style="padding:0 32px 28px;" align="center">
<a href="${dashboardUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Go to My Dashboard</a>
</td></tr>
${communityBlock}
${nextBlock || ""}
<tr><td style="padding:0 32px 24px;text-align:center;">
<p style="margin:0;font-size:14px;color:#6b7280;font-family:-apple-system,sans-serif;">Know someone who would want to join? <a href="${invite}" style="color:#b85638;">${invite.replace("https://", "")}</a></p>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you signed up for ${footer}.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Choose which emails you get</a>` : ""}</p>
</td></tr>
</table></td></tr></table></body></html>`);
}

function buildEmailHtml(dayLabel, reading, body, dashboardUrl, communityCount, unsubUrl, nextBlock, groupBlock) {
  const paragraphs = body.split("\n\n").map(p => {
    if (p === "Heather" || p.startsWith("With love,") || p.startsWith("Shine Brightly,") || p.startsWith("Your friend,")) {
      return `<p style="margin:12px 0 0;font-size:18px;color:#1f2937;font-style:italic;font-family:Georgia,serif;">${p.replace("\n", "<br>")}</p>`;
    }
    return `<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${linkifyUrls(p)}</p>`;
  }).join("\n");

  // No global headcount here either. See buildChallengeEmail.
  const communityBlock = "";

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span>
<span style="float:right;color:#c8a365;font-size:13px;font-family:-apple-system,sans-serif;font-weight:600;padding-top:4px;">${dayLabel}</span>
</td></tr>
<tr><td style="padding:28px 32px 8px;">
<p style="margin:0 0 4px;font-size:12px;color:#b85638;font-family:-apple-system,sans-serif;font-weight:600;letter-spacing:1px;text-transform:uppercase;">TODAY'S READING</p>
<p style="margin:0 0 10px;font-size:22px;color:#1f2937;font-family:Georgia,serif;font-weight:600;">${reading}</p>
<p style="margin:0 0 20px;"><a href="${dashboardUrl}" style="font-size:14px;color:#b85638;font-family:-apple-system,sans-serif;font-weight:600;text-decoration:none;">&#x2713; Done reading? Check it off here &rarr;</a></p>
</td></tr>
<tr><td style="padding:0 32px 24px;">${paragraphs}</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<a href="${dashboardUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Go to My Dashboard</a>
</td></tr>
<tr><td style="padding:0 32px 24px;">
<table cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e5e0d5;border-radius:6px;overflow:hidden;">
<tr><td style="padding:16px 20px;background:#f7f4ee;">
<p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#1f2937;font-family:-apple-system,sans-serif;letter-spacing:0.3px;">YOUR DASHBOARD</p>
<p style="margin:0 0 8px;font-size:14px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">&#x2713; &nbsp;<a href="${dashboardUrl}" style="color:#b85638;text-decoration:none;">Track your reading</a> - check off what you finished today</p>
<p style="margin:0 0 8px;font-size:14px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">&#x270F; &nbsp;<a href="${dashboardUrl}" style="color:#b85638;text-decoration:none;">Share a reflection</a> - what stood out to you today</p>
<p style="margin:0;font-size:14px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">&#x1F64F; &nbsp;<a href="${dashboardUrl}" style="color:#b85638;text-decoration:none;">Post a prayer request</a> - the group is praying</p>
</td></tr>
</table>
</td></tr>
${groupBlock || ""}${communityBlock}
${nextBlock || ""}
<tr><td style="padding:0 32px 24px;text-align:center;">
<p style="margin:0;font-size:14px;color:#6b7280;font-family:-apple-system,sans-serif;">Know someone who would want to read along? <a href="${SITE}/challenge" style="color:#b85638;">heatherlynwilson.com/challenge</a></p>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you signed up for the July Bible Challenge.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Choose which emails you get</a>` : ""}</p>
</td></tr>
</table></td></tr></table></body></html>`);
}

// ─── Special Emails (pre-launch + post-challenge) ────────────────────────────

const SPECIAL_EMAILS = {
  "2026-06-24": {
    subject: "One week until we start reading together",
    body: "Good morning, {{name}}.\n\nOne week from today, we start.\n\nJuly 1st. Your first email from me arrives at 6am. Your reading plan is ready. Your dashboard is waiting.\n\nHere are three things you can do this week to set yourself up:\n\n1. Block out your reading time. Morning works best for most people. Before the day takes over.\n\n2. Tell someone you are doing this. A friend. Your spouse. Your small group. Accountability changes everything.\n\n3. Open your dashboard and look at the full reading plan. Know what is coming. No surprises.\n\nI am doing this alongside you. Not as someone who has it all figured out. As someone who knows what it is like to sit down with the Bible and let it change you.\n\nSee you July 1st.\n\nHeather"
  },
  "2026-06-26": {
    subject: "Did you peek at your dashboard yet?",
    body: "Good morning, {{name}}.\n\nFive days from today.\n\nIf you have not opened your dashboard yet, please do today. The link is at the bottom of this email. It is the home base for the whole challenge, and there are a few things there I want you to see before we start.\n\nThere is a countdown clock so you can feel it getting closer.\n\nThere is a five-item Get Ready checklist. Pick your Bible. Set your alarm. Pick your spot. Things you can knock out in a few minutes. Each one matters when day one shows up.\n\nThere is the free guide I wrote about reading the Bible in a month. The mistakes I made and the tips that actually worked. Reading it now will save you days of frustration in July.\n\nAnd there is a prayer wall. It is anonymous. If something is weighing on you as you head into this month, share it there. Other readers can pray for it. You can pray for theirs. We are walking into this together.\n\nHit the button below and look around.\n\nHeather"
  },
  "2026-06-27": {
    subject: "Did you peek at your dashboard yet?",
    body: "Good morning, {{name}}.\n\nFour days from today.\n\nIf you have not opened your dashboard yet, please do today. The link is at the bottom of this email. It is the home base for the whole challenge, and there are a few things there I want you to see before we start.\n\nThere is a countdown clock so you can feel it getting closer.\n\nThere is a five-item Get Ready checklist. Pick your Bible. Set your alarm. Pick your spot. Things you can knock out in a few minutes. Each one matters when day one shows up.\n\nThere is the free guide I wrote about reading the Bible in a month. The mistakes I made and the tips that actually worked. Reading it now will save you days of frustration in July.\n\nAnd there is a prayer wall. It is anonymous. If something is weighing on you as you head into this month, share it there. Other readers can pray for it. You can pray for theirs. We are walking into this together.\n\nHit the button below and look around.\n\nHeather"
  },
  "2026-06-28": {
    subject: "There is still room for one more",
    body: "Good morning, {{name}}.\n\nThree days from today.\n\nI want to ask you one thing this morning. Is there someone in your life who would be glad to do this with you?\n\nA sister. A friend at work. Someone from your small group. Your daughter. Your mom. Your husband. Someone who has been telling you they want to read the Bible more but does not know where to start.\n\nThis is the moment to invite them.\n\nThe whole challenge is built so that doing it with someone makes it easier to finish. You will text each other on the hard days. You will compare what stood out. You will pray for each other when life is heavy.\n\nOpen your dashboard. There are share buttons that will copy a ready-to-send caption to your clipboard. Send it in a text. Post it. Whatever feels natural.\n\nOr just send them this link.\n\nheatherlynwilson.com/challenge\n\nThat is enough.\n\nThree days. See who God puts on your heart this morning.\n\nHeather"
  },
  "2026-06-30": {
    subject: "Tomorrow we start. Are you ready?",
    body: "Good morning, {{name}}.\n\nTomorrow is July 1st.\n\nYour first reading email arrives at 6am. Open it. Read what it says. Then open your Bible and start.\n\nDo not overthink it. Do not worry about finishing perfectly. The only thing that matters tomorrow is that you show up.\n\nRight now, hundreds of people are going to bed tonight knowing that tomorrow they start reading the Bible together. You are one of them. That is not nothing.\n\nI have been praying for this group. For you. For what God is going to do in the next 31 days.\n\nNo guilt. No perfection required. Just keep showing up.\n\nSee you in the morning.\n\nHeather"
  }
  // NOTE: never add a fixed-date "the challenge is over" blast here. The
  // challenges are evergreen; people finish on their own personal end dates.
  // The day-after wrap-up lives in FOLLOWUPS[1] below, sent per person.
};

async function sendSpecialEmails(env) {
  const spOptouts = await loadEmailOptouts(env);
  if (!env.BREVO_API_KEY || !env.DB) return;

  const now = new Date();
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const emailData = SPECIAL_EMAILS[today];
  if (!emailData) return;

  console.log(`Sending special email for ${today}...`);

  let results;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email FROM challenge_signups WHERE challenge = ?"
    ).bind(CHALLENGE).all();
    results = dedupeByEmail(q.results, await loadBlockedEmails(env));
  } catch (e) {
    console.error("Could not query signups for special email:", e.message);
    return;
  }

  if (!results.length) return;

  const statsBlock = "";

  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const validUntil = "2027-07-01";
  let sent = 0;

  for (let i = 0; i < results.length; i += 10) {
    const batch = results.slice(i, i + 10);
    const promises = batch.map(async (user) => {
      if (challengeEmailStopped(spOptouts, user.email, CHALLENGE)) return;
      const name = user.name || "friend";
      const email = user.email;

      const dashToken = await hmacHex(secret, email + ":challenge:" + validUntil);
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;

      let body = emailData.body.replace(/\{\{name\}\}/g, name).replace(/\{\{stats\}\}/g, statsBlock);
      const paragraphs = body.split("\n\n").map(p => {
        if (p === "Heather" || p.startsWith("With love,") || p.startsWith("Shine Brightly,") || p.startsWith("Your friend,")) {
          return `<p style="margin:12px 0 0;font-size:18px;color:#1f2937;font-style:italic;font-family:Georgia,serif;">${p.replace("\n", "<br>")}</p>`;
        }
        return `<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${linkifyUrls(p)}</p>`;
      }).join("\n");

      const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#fff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span></td></tr>
<tr><td style="padding:36px 32px 24px;">${paragraphs}</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<a href="${dashboardUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#fff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Open My Dashboard</a></td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;">
July Bible Challenge at heatherlynwilson.com${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Choose which emails you get</a>` : ""}</p></td></tr>
</table></td></tr></table></body></html>`;

      try {
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({
            sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
            to: [{ email, name }],
            subject: emailData.subject,
            htmlContent: html,
          }),
        });
        if (res.ok) sent++;
      } catch (e) {}
    });
    await Promise.allSettled(promises);
  }

  console.log(`Special email for ${today} done. Sent: ${sent}/${results.length}`);
}

// ─── Pre-launch drip (James, Beatitudes, and any future challenge) ───────────
// Sent to everyone signed up for a challenge, on set days before it starts.
// Keyed by how many days before the official start date.
const DRIP = {
  // Beginnings pre-launch (Heather, December 11, 2026). Words live in
  // beginnings-january-2026-12-11.js; editable as plan "beginnings-drip".
  "beginnings-genesis": {
    start: "2027-01-01",
    invite: "heatherlynwilson.com/challenge-beginnings",
    footer: "the Beginnings challenge",
    emails: BEGINNINGS_DRIP_EMAILS
  },
  "november-thanks-2026": {
    start: "2026-11-01",
    invite: "heatherlynwilson.com/challenge-thanks",
    footer: "the Give Thanks challenge",
    emails: {
      7: { subject: "One week until Give Thanks", body: "Good morning, {{name}}.\n\nOne week from today we open the Psalms together.\n\nEvery day for a month: one psalm, one short note, and three things you are thankful for. By the end your list will be ninety long, and you can read it at the table.\n\nIf you picked the full pace, you will read all 150 Psalms this month. Either way, pick the time of day you will do it and set an alarm. Five minutes is enough.\n\nSee you on day one.\n\nHeather" },
      3: { subject: "Three days. Who should build a list with you?", body: "Good morning, {{name}}.\n\nThree days until Give Thanks begins.\n\nGratitude grows faster out loud. Is there someone who should build a thanksgiving list alongside you this month? A friend, your kids, your small group?\n\nText them the link:\n\nheatherlynwilson.com/challenge-thanks\n\nSee you soon.\n\nHeather" },
      1: { subject: "Tomorrow we open the Psalms", body: "Good morning, {{name}}.\n\nTomorrow morning your first psalm arrives.\n\nHere is the whole method: read the psalm, let it point you at something, and write down three things you are thankful for. Do not aim for profound. Aim for true. Ninety true things by Thanksgiving will preach better than any sermon.\n\nSee you in the morning.\n\nHeather" }
    }
  },
  "december-gospels-2026": {
    start: "2026-12-01",
    invite: "heatherlynwilson.com/challenge-gospels",
    footer: "the God With Us challenge",
    emails: {
      7: { subject: "One week until we open the Gospels", body: "Good morning, {{name}}.\n\nOne week from today we start reading the Gospels.\n\nHere is the road: Mark shows you what Jesus did. John tells you who He is. Matthew proves He is the promised King. And then Luke sits you down at the manger on Christmas Eve, when you know exactly who that baby is.\n\nIf you picked Luke instead, even simpler: one chapter a day, done by Christmas Eve.\n\nPick your reading time this week and set the alarm. See you on day one.\n\nHeather" },
      3: { subject: "Three days. Bring someone to Bethlehem.", body: "Good morning, {{name}}.\n\nThree days until God With Us begins.\n\nIs there someone who should read the Gospels with you this Christmas? Someone far from church who might say yes to just reading about Jesus? This is the easiest invitation of the year.\n\nheatherlynwilson.com/challenge-gospels\n\nSee you soon.\n\nHeather" },
      1: { subject: "Tomorrow: Mark, chapter one", body: "Good morning, {{name}}.\n\nTomorrow morning we start with Mark, the fastest gospel, and his favorite word: immediately.\n\nDo not worry about study notes or getting every detail. Just read and watch Him. The whole month is built on one question the disciples keep asking: who is this? By Christmas Eve, you will know the answer better than you ever have.\n\nSee you in the morning.\n\nHeather" },
      "1-luke": { subject: "Tomorrow: Luke, chapter one", body: "Good morning, {{name}}.\n\nTomorrow morning we open Luke together.\n\nLuke is a storyteller. He writes like a journalist. He interviewed the eyewitnesses, and he starts where every good story starts: at the beginning, with an old priest, an empty nursery, and an angel who shows up at work.\n\nOne chapter a day. About five minutes. By Christmas Eve you will be standing at the manger knowing exactly who that baby is, because Luke will have shown you everything that led there.\n\nDo not overthink it. Just read and let him tell the story.\n\nSee you in the morning.\n\nHeather" }
    }
  },
  "obd-first-peter": {
    start: "2027-02-01",
    invite: "heatherlynwilson.com/challenge-first-peter",
    footer: "the One Book Deep challenge",
    emails: {
      7: { subject: "One week until Living Hope", body: "Good morning, {{name}}.\n\nOne week from today, we begin.\n\nOne week from today, you and I start reading the entire book of 1 Peter, every single day, for a month. Five chapters. About 15 minutes.\n\nPeter wrote it to people who were scattered, struggling and paying a real cost for following Jesus. The word he keeps handing them is hope.\n\nThis week, do two things. Pick the time you will read each morning. And tell one person you are doing this, so you are not doing it alone.\n\nYour dashboard is ready whenever you want to look around.\n\nSee you on day one.\n\nHeather" },
      3: { subject: "Three days. Is there someone who needs this hope?", body: "Good morning, {{name}}.\n\nThree days until we start.\n\nHere is my one ask this morning. Is there someone who needs hope right now? A friend in a hard season, your sister, someone in your small group who is worn down.\n\nText them the link. It is the easiest way to make sure you both finish.\n\nheatherlynwilson.com/challenge-first-peter\n\nThree days. See who comes to mind.\n\nHeather" },
      1: { subject: "Tomorrow we begin. 1 Peter, every day.", body: "Good morning, {{name}}.\n\nTomorrow we begin.\n\nAt 6am you will get your first email from me. Open it, then open your Bible to 1 Peter chapter 1 and read all five chapters. Do not overthink it. Just read.\n\nThe same book, twenty-eight times. Repetition is how the Word moves from your head to your heart.\n\nIn chapter three Peter says to always be ready to give the reason for the hope you have. That is where we are going. By day 28 I want you to be able to answer that in your own words.\n\nSee you in the morning.\n\nHeather" }
    }
  },
  "august-james-2026": {
    start: "2026-08-01",
    invite: "heatherlynwilson.com/challenge-james",
    footer: "the One Book Deep challenge",
    emails: {
      7: { subject: "One week until One Book Deep", body: "Good morning, {{name}}.\n\nOne week from today, we begin.\n\nOne week from today, you and I start reading the entire book of James, every single day, for a month. Five chapters. About 15 minutes.\n\nThis is not a race to read more. It is a chance to go deep. To read one book so many times it becomes part of you.\n\nThis week, do two things. Pick the time you will read each morning. And tell one person you are doing this, so you are not doing it alone.\n\nYour dashboard is ready whenever you want to look around.\n\nSee you on day one.\n\nHeather" },
      3: { subject: "Three days. Is there someone who should join you?", body: "Good morning, {{name}}.\n\nThree days until One Book Deep.\n\nHere is my one ask this morning. Is there someone who should do this with you? A friend, your sister, someone in your small group who has been wanting to get into the Word.\n\nText them the link. It is the easiest way to make sure you both finish.\n\nheatherlynwilson.com/challenge-james\n\nThree days. See who comes to mind.\n\nHeather" },
      1: { subject: "Tomorrow we begin. James, every day.", body: "Good morning, {{name}}.\n\nTomorrow we begin.\n\nAt 6am you will get your first email from me. Open it, then open your Bible to James chapter 1 and read all five chapters. Do not overthink it. Just read.\n\nThe same book, thirty-one times. Repetition is how the Word moves from your head to your heart.\n\nI have been praying for this group. For you. For what God will say through James this month.\n\nSee you in the morning.\n\nHeather" }
    }
  },
  "september-beatitudes-2026": {
    start: "2026-09-01",
    invite: "heatherlynwilson.com/challenge-beatitudes",
    footer: "the Hide It In Your Heart challenge",
    emails: {
      7: { subject: "One week until we start hiding His word", body: "Good morning, {{name}}.\n\nOne week from today, we start hiding His word in our hearts.\n\nOne week from today, we begin memorizing the Beatitudes, Matthew 5:1-12, one line at a time. By the end of the month you will be able to say the whole thing from memory.\n\nThis week, pick the time you will practice each day. Even five minutes is enough. And decide where you will post the words so you see them all day. The fridge, the mirror, the car.\n\nYour dashboard is ready whenever you want to look around.\n\nSee you on day one.\n\nHeather" },
      3: { subject: "Three days. Pick your translation, invite a friend.", body: "Good morning, {{name}}.\n\nThree days until we begin.\n\nMemorizing sticks better with a friend. Is there someone who would love to hide the Beatitudes in their heart alongside you? Send them the link this morning.\n\nheatherlynwilson.com/challenge-beatitudes\n\nAnd if you have not picked your translation yet, open your dashboard and choose the one you want to learn. NIV, NLT, ESV, or KJV.\n\nThree days.\n\nHeather" },
      1: { subject: "Tomorrow. The first line.", body: "Good morning, {{name}}.\n\nTomorrow we start.\n\nAt 6am you will get your first email from me, and we will begin with the whole picture before we learn the first line.\n\nHere is what I love about memorizing Scripture. Once it is in you, no one can take it. It is there in the hard moments, the waiting, the times you do not know what to pray.\n\nThirty days from now, the Beatitudes will be yours for good.\n\nSee you in the morning.\n\nHeather" }
    }
  },
  "october-proverbs-2026": {
    start: "2026-10-01",
    invite: "heatherlynwilson.com/challenge-proverbs",
    footer: "the Around the Table challenge",
    emails: {
      7: { subject: "One week until Around the Table", body: "Good morning, {{name}}.\n\nOne week from today, your family starts Proverbs together.\n\nOne week from today we begin. One chapter a day, a big idea, a few questions for the kids, and one family challenge. Ten to fifteen minutes, and it counts even when it is messy.\n\nThis week, pick your moment. Around the table at dinner is great. So is the car on the way to school. Families are in the car more than they are around a table, and that works just fine. Have a kid read the verses out loud, or play the chapter on the Bible app while you drive.\n\nTell the kids it is coming. Kids do better when they know something is starting.\n\nSee you on day one.\n\nHeather" },
      3: { subject: "Three days. Know another family who should do this?", body: "Good morning, {{name}}.\n\nThree days until Around the Table.\n\nHere is my one ask this morning. Is there another family who should do this with yours? Cousins, neighbors, the family you sit near at church. Kids love knowing their friends are reading the same chapter.\n\nText them the link. It takes ten seconds.\n\nheatherlynwilson.com/challenge-proverbs\n\nThree days. See who comes to mind.\n\nHeather" },
      // Your Table readers (on their own or as a couple) get these instead.
      "7-your-table": { subject: "One week until Around the Table", body: "Good morning, {{name}}.\n\nOne week from today, you start Proverbs.\n\nOne chapter a day, a big idea, a few questions to think through, and one challenge for the day. Ten to fifteen minutes.\n\nThis week, pick your moment. Morning coffee, lunch break, or the drive to work. Play the chapter on the Bible app if you are in the car.\n\nSee you on day one.\n\nHeather" },
      "3-your-table": { subject: "Three days. Who should read with you?", body: "Good morning, {{name}}.\n\nThree days until Around the Table.\n\nHere is my one ask this morning. Is there a friend who should read Proverbs with you this month? It is easier to keep going when someone is reading the same chapter.\n\nText them the link. It takes ten seconds.\n\nheatherlynwilson.com/challenge-proverbs\n\nHeather" },
      "1-your-table": { subject: "Tomorrow we open Proverbs. Chapter 1.", body: "Good morning, {{name}}.\n\nTomorrow we begin.\n\nIn the morning you will get your first email from me. It has the chapter, the big idea, a few questions for you, and one challenge for the day.\n\nDo not aim for perfect. If you miss a day, jump back in the next one. Thirty-one days of Proverbs is a month of wisdom you get to keep.\n\nSee you in the morning.\n\nHeather" },
      1: { subject: "Tomorrow we open Proverbs. Chapter 1.", body: "Good morning, {{name}}.\n\nTomorrow we begin.\n\nIn the morning you will get your first email from me. It has the chapter, the big idea, questions for your kids by age, and one family challenge for the day.\n\nDo not aim for perfect. Aim for together. If dinner is chaos, do it in the car. If a kid rolls their eyes, keep going. If you miss a day, jump back in the next one. Thirty-one days of Proverbs will put more wisdom in your kids than a year of lectures.\n\nI am praying for your family this month.\n\nSee you in the morning.\n\nHeather" }
    }
  }
};

async function sendDripEmails(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  const optouts = await loadEmailOptouts(env);
  const now = new Date();
  const easternDate = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const today = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const validUntil = "2027-07-01";

  const DRIP_PLAN_MAP = {
    "august-james-2026": "james-drip",
    "obd-first-peter": "first-peter-drip",
    "september-beatitudes-2026": "beatitudes-drip",
    "october-proverbs-2026": "proverbs-drip",
    "november-thanks-2026": "thanks-drip",
    "december-gospels-2026": "gospels-drip",
    "beginnings-genesis": "beginnings-drip"
  };
  const DRIP_DAY_MAP = { 7: 7, 3: 3, 1: 2 };
  const DRIP_DAYS = [7, 3, 1]; // days before start that get drip emails

  for (const challengeId of Object.keys(DRIP)) {
    const cfg = DRIP[challengeId];

    // Pre-load any D1-edited drip emails for this challenge
    const dripPlan = DRIP_PLAN_MAP[challengeId];
    const dbDripEmails = {};
    if (dripPlan) {
      for (const db of DRIP_DAYS) {
        const dripDay = DRIP_DAY_MAP[db];
        if (!dripDay) continue;
        try {
          const dbEmail = await env.DB.prepare(
            "SELECT subject, body FROM challenge_emails WHERE plan = ? AND day = ?"
          ).bind(dripPlan, dripDay).first();
          if (dbEmail && dbEmail.subject && dbEmail.body) dbDripEmails[db] = dbEmail;
        } catch (e) {}
      }
    }

    const soloDrip = challengeId === "october-proverbs-2026" ? await loadPlanEmailMap(env, "proverbs-solo-drip") : null;

    // Load signups WITH personal_start_date
    let results;
    try {
      const q = await env.DB.prepare(
        "SELECT name, email, track, personal_start_date FROM challenge_signups WHERE challenge = ?"
      ).bind(challengeId).all();
      results = dedupeByEmail(q.results, await loadBlockedEmails(env));
    } catch (e) { continue; }
    if (!results.length) continue;

    let sent = 0;
    for (let i = 0; i < results.length; i += 10) {
      const batch = results.slice(i, i + 10);
      const promises = batch.map(async (user) => {
        if (challengeEmailStopped(optouts, user.email, challengeId)) return;

        // Use the user's personal start date, fall back to official
        const userStart = new Date((user.personal_start_date || cfg.start) + "T00:00:00");
        const daysBefore = Math.round((userStart - today) / 86400000);

        // Only send if today matches one of the drip days (7, 3, or 1 day before)
        if (!DRIP_DAYS.includes(daysBefore)) return;

        let emailData = dbDripEmails[daysBefore] || cfg.emails[daysBefore];
        if (!emailData) return;

        // Use track-specific drip variant if available (e.g. "1-luke" for Luke track)
        const trackKey = daysBefore + "-" + (user.track || "");
        if (cfg.emails[trackKey]) emailData = cfg.emails[trackKey];
        // Around the Table's Your Table lead-up emails are editable as plan
        // "proverbs-solo-drip"; an edited row wins over the text above.
        if (challengeId === "october-proverbs-2026" && user.track === "your-table" && soloDrip) {
          const sd = soloDrip[DRIP_DAY_MAP[daysBefore]];
          if (sd && sd.subject && sd.body) emailData = sd;
        }

        const name = user.name || "friend";
        const email = user.email;
        const dashToken = await hmacHex(secret, email + ":challenge:" + validUntil);
        const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}#${challengeId}`;
        const unsubToken = await hmacHex(secret, email);
        const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;

        const body = emailData.body.replace(/\{\{name\}\}/g, name);
        const html = buildDripHtml(body, dashboardUrl, cfg.footer, unsubUrl);
        try {
          const res = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({
              sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
              to: [{ email, name }],
              subject: emailData.subject,
              htmlContent: html,
            }),
          });
          if (res.ok) sent++;
        } catch (e) {}
      });
      await Promise.allSettled(promises);
    }
    console.log(`Drip for ${challengeId}: sent ${sent} (per-user start dates).`);
  }
}

// ─── 10pm first-days nudge ───────────────────────────────────────────────────
// Anyone in days 1-3 of a challenge who has not checked in at all gets one
// gentle evening reminder that there is still time tonight. One nudge per
// person per challenge, ever, tracked in nudge_log.

const NUDGE_READING_LINES = {
  "august-james-2026": "It's the book of James, just five chapters, and will take about 15 minutes.",
  "obd-first-peter": "It's 1 Peter, just five chapters, and will take about 15 minutes.",
  "beginnings-genesis": "It's a chapter or two of Genesis, about 15 minutes.",
  "july-2026": "Open your dashboard and today's reading is right there waiting.",
  "september-beatitudes-2026": "Tonight's line only takes a few minutes to practice.",
  "october-proverbs-2026": "It's one Proverbs chapter with your family, ten or fifteen minutes.",
  "november-thanks-2026": "It's one psalm and three things you're thankful for, five minutes.",
  "december-gospels-2026": "Tonight's chapter takes about five minutes.",
};

const NUDGE_SUBJECTS = {
  "august-james-2026": "There is still time to read James today",
  "obd-first-peter": "There is still time to read 1 Peter today",
  "beginnings-genesis": "There is still time to read today's chapters",
  "july-2026": "There is still time to read today",
  "september-beatitudes-2026": "There is still time to practice today's line",
  "october-proverbs-2026": "There is still time to read together tonight",
  "november-thanks-2026": "There is still time for tonight's psalm",
  "december-gospels-2026": "There is still time for tonight's chapter",
};

async function sendFirstDaysNudge(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayDate = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const optouts = await loadEmailOptouts(env);

  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nudge_log (k TEXT PRIMARY KEY)").run();
  } catch (e) { return; }

  let signups;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, challenge, personal_start_date FROM challenge_signups"
    ).all();
    signups = dedupeByEmail(q.results || [], await loadBlockedEmails(env));
  } catch (e) { return; }

  let sent = 0;
  for (const s of signups) {
    const challenge = s.challenge || "july-2026";
    const email = String(s.email || "").trim().toLowerCase();
    if (!email) continue;
    if (challengeEmailStopped(optouts, email, challenge)) continue;

    const startStr = s.personal_start_date || FOLLOWUP_OFFICIALS[challenge] || easternDate;
    const start = new Date(startStr + "T00:00:00");
    const dayNum = Math.floor((todayDate - start) / 86400000) + 1;
    if (dayNum < 1 || dayNum > 3) continue;

    // Only people who have not checked in at all
    try {
      const ck = await env.DB.prepare(
        "SELECT COUNT(*) as cnt FROM challenge_checkins WHERE email = ? AND challenge = ?"
      ).bind(email, challenge).first();
      if (ck && ck.cnt > 0) continue;
    } catch (e) { continue; }

    // One nudge per person per challenge, ever
    try {
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO nudge_log (k) VALUES (?)")
        .bind("firstdays-" + challenge + "-" + email).run();
      if (!ins.meta || ins.meta.changes === 0) continue;
    } catch (e) { continue; }

    const name = s.name || "friend";
    const chName = FOLLOWUP_NAMES[challenge] || "your Bible challenge";
    // Around the Table has a solo track; do not tell those readers "with your family".
    const soloProv = challenge === "october-proverbs-2026" && s.track === "your-table";
    const readingLine = soloProv
      ? "It's one Proverbs chapter, ten or fifteen minutes."
      : (NUDGE_READING_LINES[challenge] || "Tonight's reading is short.");
    const body = `Good evening, ${name}!\n\nJust a nudge before the day wraps up. If you haven't opened today's reading for ${chName} yet, there's still time. ${readingLine}\n\nWhen you finish, open your dashboard and check it off. Starting is often the hardest part, but you'll be glad you did.\n\nAlready read today but forgot to check in? Tap through and mark it complete so it counts toward your streak.\n\nAnd no guilt either way. Tomorrow is a fresh start, and your next email will arrive in the morning.\n\nShine Brightly,\nHeather`;

    try {
      const dashToken = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
      const html = buildDripHtml(body, dashboardUrl, chName + " at heatherlynwilson.com", unsubUrl);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email, name }],
          subject: soloProv ? "There is still time to read today" : (NUDGE_SUBJECTS[challenge] || "There is still time to read today"),
          htmlContent: html,
        }),
      });
      if (res.ok) sent++;
    } catch (e) {}
  }
  if (sent) { console.log(`First-days nudges sent: ${sent}.`); await diagPut(env, "sent:nudges", new Date().toISOString().slice(0, 10) + ": " + sent); }
}

// ─── Streak saver ────────────────────────────────────────────────────────────
// 10pm ET: anyone with a 3+ day streak who has not checked off today gets a
// short "don't lose your streak" email with their dashboard link. At most one
// every 4 days per person, so night-owl readers are not nagged every evening.

async function sendStreakSaver(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayDate = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const optouts = await loadEmailOptouts(env);

  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nudge_log (k TEXT PRIMARY KEY)").run();
  } catch (e) { return; }

  let signups;
  const ckAll = {};
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, challenge, personal_start_date FROM challenge_signups"
    ).all();
    signups = dedupeByEmail(q.results || [], await loadBlockedEmails(env));
    const c = await env.DB.prepare("SELECT email, challenge, day FROM challenge_checkins").all();
    for (const r of (c.results || [])) {
      const k = (r.challenge || "july-2026") + "|" + String(r.email).toLowerCase();
      (ckAll[k] = ckAll[k] || new Set()).add(r.day);
    }
  } catch (e) { return; }

  // Who already got a streak saver in the last few days
  const recent = new Set();
  try {
    const r = await env.DB.prepare("SELECT k FROM nudge_log WHERE k LIKE 'streaksave-%'").all();
    const cutoff = new Date(todayDate);
    cutoff.setDate(cutoff.getDate() - 4);
    for (const row of (r.results || [])) {
      const parts = String(row.k).split("|");
      if (parts.length === 2) {
        const d = new Date(parts[1] + "T00:00:00");
        if (!isNaN(d) && d > cutoff) recent.add(parts[0]);
      }
    }
  } catch (e) {}

  let sent = 0;
  for (const s of signups) {
    if (sent >= 150) break; // nightly volume safety cap
    const challenge = s.challenge || "july-2026";
    const email = String(s.email || "").trim().toLowerCase();
    if (!email) continue;
    if (challengeEmailStopped(optouts, email, challenge)) continue;

    const startStr = s.personal_start_date || FOLLOWUP_OFFICIALS[challenge] || easternDate;
    const total = String(s.track || "").endsWith("-90") ? 90 : (challenge === "obd-first-peter" ? firstPeterDays(startStr) : (FOLLOWUP_TOTALS[challenge] || 31));
    const start = new Date(startStr + "T00:00:00");
    const day = Math.floor((todayDate - start) / 86400000) + 1;
    if (day < 4 || day > total) continue; // a 3-day streak needs at least day 4

    const days = ckAll[challenge + "|" + email];
    if (!days || days.has(day)) continue; // never started, or already read today
    let streak = 0;
    for (let d = day - 1; d >= 1; d--) {
      if (days.has(d)) streak++;
      else break;
    }
    if (streak < 3) continue;

    const baseKey = "streaksave-" + challenge + "-" + email;
    if (recent.has(baseKey)) continue;
    try {
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO nudge_log (k) VALUES (?)")
        .bind(baseKey + "|" + easternDate).run();
      if (!ins.meta || ins.meta.changes === 0) continue;
    } catch (e) { continue; }

    const name = s.name || "friend";
    const chName = FOLLOWUP_NAMES[challenge] || "your Bible challenge";
    const body = `Good evening, ${name}!\n\nYou have read ${streak} days in a row in ${chName}. That streak is worth protecting, and there is still time tonight.\n\nOpen your dashboard, read today, and check it off before the day ends. Your streak keeps right on going.\n\nAlready read today? Tap through and mark it complete so it counts.\n\nAnd if tonight just is not the night, no guilt. Tomorrow is a fresh start.\n\nShine Brightly,\nHeather`;

    try {
      const dashToken = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
      const html = buildDripHtml(body, dashboardUrl, chName + " at heatherlynwilson.com", unsubUrl);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email, name }],
          subject: `Don't lose your ${streak} day streak`,
          htmlContent: html,
        }),
      });
      if (res.ok) sent++;
    } catch (e) {}
  }
  if (sent) { console.log(`Streak savers sent: ${sent}.`); await diagPut(env, "sent:streaksavers", new Date().toISOString().slice(0, 10) + ": " + sent); }
}

// ─── Comeback note ───────────────────────────────────────────────────────────
// Someone who started a challenge but has not checked in for 7 to 13 days gets
// one gentle note: no guilt, pick up where you left off or start over fresh,
// with plain instructions for both. Once per person per challenge, ever.

async function sendComebackNote(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayDate = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const optouts = await loadEmailOptouts(env);

  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nudge_log (k TEXT PRIMARY KEY)").run();
  } catch (e) { return; }

  let signups;
  const lastByKey = {};
  const countByKey = {};
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, challenge, personal_start_date FROM challenge_signups"
    ).all();
    signups = dedupeByEmail(q.results || [], await loadBlockedEmails(env));
    const c = await env.DB.prepare(
      "SELECT email, challenge, COUNT(*) as cnt, MAX(checked_at) as last FROM challenge_checkins GROUP BY email, challenge"
    ).all();
    for (const r of (c.results || [])) {
      const k = (r.challenge || "july-2026") + "|" + String(r.email).toLowerCase();
      lastByKey[k] = String(r.last || "");
      countByKey[k] = r.cnt || 0;
    }
  } catch (e) { return; }

  let sent = 0;
  for (const s of signups) {
    if (sent >= 100) break; // morning volume safety cap
    const challenge = s.challenge || "july-2026";
    const email = String(s.email || "").trim().toLowerCase();
    if (!email) continue;
    if (challengeEmailStopped(optouts, email, challenge)) continue;

    const startStr = s.personal_start_date || FOLLOWUP_OFFICIALS[challenge] || easternDate;
    const total = String(s.track || "").endsWith("-90") ? 90 : (challenge === "obd-first-peter" ? firstPeterDays(startStr) : (FOLLOWUP_TOTALS[challenge] || 31));
    const start = new Date(startStr + "T00:00:00");
    const day = Math.floor((todayDate - start) / 86400000) + 1;
    if (day < 8 || day > total) continue; // still mid-challenge, past week one

    const k = challenge + "|" + email;
    if (!countByKey[k]) continue; // never started: the first-days nudge covers them
    if (countByKey[k] >= total) continue; // finished

    // Quiet for 7 to 13 days. The window keeps it from firing forever on
    // long-gone readers while the once-ever log keeps it to a single send.
    const lastStr = lastByKey[k].replace(" ", "T") + (lastByKey[k].includes("Z") ? "" : "Z");
    const lastDate = new Date(lastStr);
    if (isNaN(lastDate)) continue;
    const quietDays = Math.floor((todayDate - lastDate) / 86400000);
    if (quietDays < 7 || quietDays > 13) continue;

    try {
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO nudge_log (k) VALUES (?)")
        .bind("comeback-" + challenge + "-" + email).run();
      if (!ins.meta || ins.meta.changes === 0) continue;
    } catch (e) { continue; }

    const name = s.name || "friend";
    const chName = FOLLOWUP_NAMES[challenge] || "your Bible challenge";
    const body = `Good morning, ${name}!\n\nIt has been about a week since you checked off a day in ${chName}. No guilt. Life gets full, and this was never a race.\n\nWhenever you are ready, there are two easy ways back in:\n\n1. Pick up where you left off. Open your dashboard and read today. The days you missed will wait for you, and you can check them off any time.\n\n2. Start over fresh. Scroll to the Make a change card near the bottom of your dashboard and tap Start over. You go back to Day 1 with a clean slate, and the reading you already did stays saved in your history.\n\nEither way, the Word will meet you right where you are.\n\nShine Brightly,\nHeather`;

    try {
      const dashToken = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
      const html = buildDripHtml(body, dashboardUrl, chName + " at heatherlynwilson.com", unsubUrl);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email, name }],
          subject: "Whenever you are ready, your challenge is waiting",
          htmlContent: html,
        }),
      });
      if (res.ok) sent++;
    } catch (e) {}
  }
  if (sent) console.log(`Comeback notes sent: ${sent}.`);
}

// ─── One-time apology for the Aug 1 wrap-up blast ────────────────────────────
// The old fixed-date wrap-up went to every July signup on Aug 1 regardless of
// their personal start date. This sends a short correction to everyone still
// mid-challenge, with their real finish date. Idempotent via apology_log.

async function sendJulyApologyOnce(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (easternDate !== "2026-08-01" && easternDate !== "2026-08-02") return;

  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();

  let results;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, personal_start_date FROM challenge_signups WHERE challenge = 'july-2026'"
    ).all();
    results = dedupeByEmail(q.results || [], await loadBlockedEmails(env));
  } catch (e) { return; }

  const optouts = await loadEmailOptouts(env);
  const todayDate = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  let sent = 0;

  for (const user of results) {
    const email = String(user.email || "").trim().toLowerCase();
    if (!email) continue;
    if (challengeEmailStopped(optouts, email, "july-2026")) continue;

    const total = String(user.track || "").endsWith("-90") ? 90 : 31;
    const startStr = user.personal_start_date || "2026-07-01";
    const start = new Date(startStr + "T00:00:00");
    const day = Math.floor((todayDate - start) / 86400000) + 1;
    if (day > total) continue; // finished on time; the wrap-up fit them

    // once per person, no matter how many cron firings hit the window
    try {
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES (?)").bind(email).run();
      if (!ins.meta || ins.meta.changes === 0) continue;
    } catch (e) { continue; }

    const finish = new Date(start.getTime() + (total - 1) * 86400000);
    const finishLabel = finish.toLocaleDateString("en-US", { month: "long", day: "numeric" });
    const name = user.name || "friend";

    const body = `Good morning, ${name}.\n\nAn email went out from me saying the Bible challenge was over. It went to everyone by accident, no matter when they started. I am sorry about that.\n\nHere is your truth: based on your start date, your last day of reading is ${finishLabel}. Your daily emails keep coming as normal, and your real wrap-up note will arrive the morning after you finish.\n\nKeep going. I am cheering for you.\n\nHeather`;
    try {
      const dashToken = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
      const html = buildDripHtml(body, dashboardUrl, "the Bible Challenge at heatherlynwilson.com", unsubUrl);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email, name }],
          subject: "Please ignore that last email. You are not done.",
          htmlContent: html,
        }),
      });
      if (res.ok) sent++;
    } catch (e) {}
  }
  if (sent) console.log(`Apology emails sent: ${sent}.`);
}

// ─── One-time P.S. fix in DB-stored emails ───────────────────────────────────
// The day 28-31 emails for the Bible plans carried a P.S. anchored to August
// ("August starts in two days"), wrong for anyone finishing in another month.
// The packaged JSON is fixed; this rewrites the editable DB copies once.

const EVERGREEN_PS = {
  28: "P.S. I do not want you to lose this momentum when you finish. Whenever you are ready for what is next, One Book Deep is open: the book of James every day for a month, going deep instead of fast. heatherlynwilson.com/challenge-james",
  29: "P.S. Two days left. Start thinking about what comes next. One Book Deep is open, the book of James every day for a month: heatherlynwilson.com/challenge-james. Or see every challenge that is open at heatherlynwilson.com/challenge",
  30: "P.S. Tomorrow is your last day. It does not have to be the end. One Book Deep, the book of James every day for a month, is open whenever you are ready: heatherlynwilson.com/challenge-james",
  31: "P.S. And I am not done. Each time you read the Word, God can show you new things about Himself and about yourself. Whenever you are ready for the next step: One Book Deep, the book of James every day for a month, at heatherlynwilson.com/challenge-james. Or see everything that is open at heatherlynwilson.com/challenge",
};

// One-time repost, August 7 2026: the morning Facebook post for Do We
// Still Blush did not appear. This attempts the real photo post now and
// emails Heather the outcome either way, with Facebook's exact words on
// failure, since the earlier token check only proved read access.
async function fbRepostFridayOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  if (easternDate !== "2026-08-07") return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fb_friday_repost_2026_08_07__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let ok = false;
  let detail = "";
  if (!env.FB_PAGE_TOKEN) {
    detail = "No Facebook token is stored on the worker.";
  } else {
    try {
      const postUrl = SITE + "/blog/ezra-9-6.html";
      let imageUrl = SITE + "/images/blog-fb/ezra-9-6.png";
      try {
        const head = await fetch(imageUrl, { method: "HEAD" });
        if (!head.ok) imageUrl = SITE + "/images/fb-template-blog.png";
      } catch (e) { imageUrl = SITE + "/images/fb-template-blog.png"; }
      const msgText = "Do We Still Blush?\n\nEzra blushed in front of God. Most of us have gotten so good at managing the appearance of being okay that we forget what conviction even feels like.\n\nRead the full post:\n" + postUrl;
      const r = await fetch(`https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `message=${encodeURIComponent(msgText)}&url=${encodeURIComponent(imageUrl)}&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`,
      });
      const t = await r.text();
      ok = r.ok;
      detail = t.slice(0, 400);
    } catch (e) {
      detail = e.message;
    }
  }

  const body = ok
    ? "Friday's blog post is now on your Facebook page. I posted Do We Still Blush with the branded image and the link.\n\nThe morning attempt failed quietly, so keep an eye on Monday's post. If Monday also misses, the token likely lacks posting permission: regenerate it at developers.facebook.com/tools/explorer with BOTH pages_manage_posts and pages_read_engagement selected, then store it again."
    : "I tried posting Friday's blog to Facebook just now and it failed. Facebook said:\n\n" + detail + "\n\nMost likely the renewed token is missing posting permission. Fix: developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate the token, then store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: ok ? "Friday's Facebook post is up now" : "Facebook posting is failing: here is why",
        textContent: body,
      }),
    });
  } catch (e) {}
  console.log("FB Friday repost: " + (ok ? "posted" : "failed: " + detail));
}

// One-time recovery, August 2026: Wednesday Aug 12's blog (The Gracious
// Hand of God) published to the site on time but never appeared on the
// Facebook page - the second miss since the token renewal. This first READS
// the page's recent posts to see which blog posts actually made it, then
// reposts Wednesday's if it is missing, and emails Heather the full story
// including Facebook's exact reply if posting fails.
async function fbRepostWednesdayOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fb_wed_repost_2026_08_12__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const SLUG = "nehemiah-2-8";
  let recent = "";
  let alreadyUp = false;
  let posted = false;
  let detail = "";

  if (!env.FB_PAGE_TOKEN) {
    detail = "No Facebook token is stored on the worker.";
  } else {
    // What is actually on the page right now?
    try {
      const r = await fetch(
        `https://graph.facebook.com/v20.0/${FB_PAGE_ID}/posts?fields=created_time,message&limit=10&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`
      );
      const t = await r.text();
      if (r.ok) {
        const d = JSON.parse(t);
        const rows = (d.data || []).map((p) => {
          const first = String(p.message || "").split("\n")[0].slice(0, 60);
          return "- " + String(p.created_time || "").slice(0, 10) + ": " + first;
        });
        recent = rows.join("\n") || "(the page has no recent posts)";
        alreadyUp = (d.data || []).some((p) => String(p.message || "").includes(SLUG));
      } else {
        recent = "Could not read the page's posts. Facebook said: " + t.slice(0, 300);
      }
    } catch (e) {
      recent = "Could not read the page's posts: " + e.message;
    }

    if (!alreadyUp) {
      try {
        const postUrl = SITE + "/blog/" + SLUG + ".html";
        let imageUrl = SITE + "/images/blog-fb/" + SLUG + ".png";
        try {
          const head = await fetch(imageUrl, { method: "HEAD" });
          if (!head.ok) imageUrl = SITE + "/images/fb-template-blog.png";
        } catch (e) { imageUrl = SITE + "/images/fb-template-blog.png"; }
        const msgText = "The Gracious Hand of God\n\n\"And the king granted these requests, because the gracious hand of God was on me.\"\nNehemiah 2:8\n\nNehemiah could have walked out of that throne room patting himself on the back. Instead he walked out with his eyes on the One who had been moving in the background.\n\nRead the full post:\n" + postUrl;
        const r = await fetch(`https://graph.facebook.com/v20.0/${FB_PAGE_ID}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `message=${encodeURIComponent(msgText)}&url=${encodeURIComponent(imageUrl)}&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`,
        });
        const t = await r.text();
        posted = r.ok;
        detail = t.slice(0, 400);
      } catch (e) {
        detail = e.message;
      }
    }
  }

  let body;
  if (alreadyUp) {
    body = "Good news: Wednesday's post (The Gracious Hand of God) is actually on your Facebook page already, so nothing was missing. Here is what the page's last posts look like from where I sit:\n\n" + recent;
  } else if (posted) {
    body = "Wednesday's blog is now on your Facebook page. I posted The Gracious Hand of God with the branded image and the link.\n\nThe morning attempt failed quietly, and this is the second miss since the token renewal, so the token most likely cannot post, only read. To fix it for good: go to developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate a new token, and tell Claude or store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron\n\nFor reference, the page's recent posts before this one:\n\n" + recent;
  } else {
    body = "I tried posting Wednesday's blog (The Gracious Hand of God) to Facebook just now and it failed. Facebook said:\n\n" + detail + "\n\nThat message above is the real reason your posts are not appearing. Most likely the renewed token is missing posting permission. Fix: developers.facebook.com/tools/explorer, pick the HeatherLynWilson app and your page, add BOTH pages_manage_posts and pages_read_engagement, generate the token, then store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron\n\nWhat the page's recent posts look like right now:\n\n" + recent;
  }

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: alreadyUp ? "Wednesday's Facebook post was already up" : (posted ? "Wednesday's Facebook post is up now" : "Facebook posting is still failing: here is why"),
        textContent: body,
      }),
    });
  } catch (e) {}
  console.log("FB Wednesday repost: " + (alreadyUp ? "already up" : posted ? "posted" : "failed: " + detail));
}

// ─── X (Twitter) auto-posting ───────────────────────────────────────────────
// Dormant until the four X_ secrets are stored on the worker:
//   X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET
// X's API uses OAuth 1.0a request signing, implemented below with the
// Worker's own crypto. The moment the keys exist, MWF blog mornings post
// to X right after Facebook, and xSetupCheckOnce emails Heather a verdict.

function xConfigured(env) {
  return !!(env.X_API_KEY && env.X_API_SECRET && env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET);
}

// RFC 3986 strict percent-encoding, which OAuth 1.0a requires.
function xPct(s) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

async function xAuthHeader(env, method, url, extraParams, nonceOverride, timestampOverride) {
  const oauth = {
    oauth_consumer_key: env.X_API_KEY,
    oauth_nonce: nonceOverride || crypto.randomUUID().replace(/-/g, ""),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestampOverride || String(Math.floor(Date.now() / 1000)),
    oauth_token: env.X_ACCESS_TOKEN,
    oauth_version: "1.0",
  };
  // JSON request bodies stay out of the signature; only oauth_* fields and
  // any query/form params are signed.
  const all = Object.assign({}, oauth, extraParams || {});
  const paramStr = Object.keys(all).sort().map((k) => xPct(k) + "=" + xPct(all[k])).join("&");
  const baseStr = [method.toUpperCase(), xPct(url), xPct(paramStr)].join("&");
  const signingKey = xPct(env.X_API_SECRET) + "&" + xPct(env.X_ACCESS_SECRET);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(signingKey), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(baseStr));
  oauth.oauth_signature = btoa(String.fromCharCode.apply(null, new Uint8Array(sig)));
  return "OAuth " + Object.keys(oauth).sort().map((k) => xPct(k) + '="' + xPct(oauth[k]) + '"').join(", ");
}

async function xPostTweet(env, text) {
  const url = "https://api.x.com/2/tweets";
  const auth = await xAuthHeader(env, "POST", url, null);
  return fetch(url, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

// Title + as much excerpt as fits + link, always inside X's 280 characters.
// Links count as 23 characters on X no matter how long they really are.
function xTweetText(todayPost, postUrl) {
  const LINK = 23;
  const title = (todayPost.title || "").trim();
  let excerpt = (todayPost.excerpt || "").trim();
  const budget = 280 - LINK - 2 - (title ? title.length + 2 : 0);
  if (budget < 20) excerpt = "";
  else if (excerpt.length > budget) excerpt = excerpt.slice(0, budget - 3).replace(/\s+\S*$/, "") + "...";
  return (title ? title + "\n\n" : "") + (excerpt ? excerpt + "\n\n" : "") + postUrl;
}

// Trim a promo/gift message to fit X's 280-char limit, with optional link.
function xPromoText(message, link) {
  const LINK = 23;
  const text = (message || "").trim();
  if (!link) {
    return text.length <= 280 ? text : text.slice(0, 277).replace(/\s+\S*$/, "") + "...";
  }
  const budget = 280 - LINK - 2;
  const trimmed = text.length <= budget ? text : text.slice(0, budget - 3).replace(/\s+\S*$/, "") + "...";
  return trimmed + "\n\n" + link;
}

// Fires once, whenever the X keys finally land on the worker: asks X who
// the token belongs to and emails Heather the verdict, so she knows the
// setup worked without waiting for the next blog morning.
async function xSetupCheckOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  if (!xConfigured(env)) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__x_setup_check_2026_08__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let ok = false;
  let detail = "";
  let handle = "";
  try {
    const url = "https://api.x.com/2/users/me";
    const auth = await xAuthHeader(env, "GET", url, null);
    const r = await fetch(url, { headers: { Authorization: auth } });
    const t = await r.text();
    ok = r.ok;
    detail = t.slice(0, 300);
    if (ok) {
      try { handle = JSON.parse(t).data.username || ""; } catch (e) {}
    }
  } catch (e) {
    detail = e.message;
  }

  const body = ok
    ? "Your X connection works. The keys you stored belong to @" + handle + ", and the worker can post as that account.\n\nNothing else to do. The next blog morning (Monday, Wednesday, or Friday) will post to X automatically, right after Facebook.\n\nUnlike Facebook, these keys do not expire, so this should be a set-it-and-forget-it."
    : "I checked the X keys you stored and something is off. X said:\n\n" + detail + "\n\nMost common cause: the Access Token was generated before the app was set to Read and write. Fix: developer.x.com, open your app, confirm User authentication settings show Read and write, then on Keys and tokens REGENERATE the Access Token and Secret and store the new pair again.";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: ok ? "X is connected: auto-posting starts next blog morning" : "X setup check: something is off",
        textContent: body,
      }),
    });
  } catch (e) {}
  console.log("X setup check: " + (ok ? "connected as @" + handle : "failed: " + detail));
}

// ─── LinkedIn auto-posting ──────────────────────────────────────────────────
// Dormant until LINKEDIN_ACCESS_TOKEN and LINKEDIN_PERSON_ID are stored.
// Uses LinkedIn's Community Management API (REST Posts endpoint).
// Token expires every 60 days; renew via LinkedIn Developer Portal.

function liConfigured(env) {
  return !!(env.LINKEDIN_ACCESS_TOKEN && env.LINKEDIN_PERSON_ID);
}

// LinkedIn refuses posts whose author URN does not match the token's owner
// (a bare 403). Instead of trusting a hand-copied person ID, ask LinkedIn
// who the token belongs to and post as that member. Falls back to the
// stored LINKEDIN_PERSON_ID if the token lacks the openid scope.
let LI_MEMBER_ID = null;
async function liAuthorUrn(env) {
  if (!LI_MEMBER_ID) {
    try {
      const r = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN },
      });
      if (r.ok) {
        const d = await r.json();
        if (d && d.sub) LI_MEMBER_ID = d.sub;
      }
      // Report (no personal data) which author ID is being used, so a bare 403 can be explained.
      try {
        await diagPut(env, "li author", "userinfo HTTP " + r.status + (LI_MEMBER_ID ? ", author from token" : ", NO member id from token, falling back to stored LINKEDIN_PERSON_ID"));
      } catch (e) {}
    } catch (e) {}
  }
  return "urn:li:person:" + (LI_MEMBER_ID || env.LINKEDIN_PERSON_ID);
}

async function liPost(env, text, link, title) {
  const body = {
    author: await liAuthorUrn(env),
    commentary: text,
    visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    lifecycleState: "PUBLISHED",
  };
  if (link) {
    body.content = { article: { source: link, title: title || link } };
  }
  return fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "LinkedIn-Version": "202606",
    },
    body: JSON.stringify(body),
  });
}

async function liSetupCheckOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  if (!liConfigured(env)) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__li_setup_check_2026_08__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let ok = false;
  let detail = "";
  let name = "";
  try {
    const r = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + env.LINKEDIN_ACCESS_TOKEN },
    });
    const t = await r.text();
    ok = r.ok;
    detail = t.slice(0, 300);
    if (ok) {
      try { name = JSON.parse(t).name || ""; } catch (e) {}
    }
  } catch (e) {
    detail = e.message;
  }

  const emailBody = ok
    ? "Your LinkedIn connection works. The token belongs to " + name + " and the worker can post to your profile.\n\nNothing else to do. Blog posts, promo posts, and gift posts will auto-post to LinkedIn alongside Facebook and X.\n\nHeads up: LinkedIn tokens expire every 60 days. You will get an email when it stops working."
    : "I checked the LinkedIn token you stored and something is off. LinkedIn said:\n\n" + detail + "\n\nMost common cause: the token expired or the app does not have the w_member_social permission. Fix: go to your LinkedIn Developer app, generate a new token with w_member_social scope, and store it again.";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: ok ? "LinkedIn is connected: auto-posting starts now" : "LinkedIn setup check: something is off",
        textContent: emailBody,
      }),
    });
  } catch (e) {}
  console.log("LinkedIn setup check: " + (ok ? "connected as " + name : "failed: " + detail));
}

// One-time check, August 2026: Heather renewed the Facebook token after it
// expired. This asks Facebook whether the new token actually works and
// emails her the verdict, since the sandbox cannot reach Facebook directly.
async function fbTokenCheckOnce(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fb_token_check_2026_08_04__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let ok = false;
  let detail = "";
  if (!env.FB_PAGE_TOKEN) {
    detail = "No token is stored on the worker at all.";
  } else {
    try {
      const r = await fetch(
        `https://graph.facebook.com/v20.0/${FB_PAGE_ID}?fields=name&access_token=${encodeURIComponent(env.FB_PAGE_TOKEN)}`
      );
      const t = await r.text();
      ok = r.ok;
      detail = t.slice(0, 300);
    } catch (e) {
      detail = e.message;
    }
  }

  const body = ok
    ? "Good news. I asked Facebook directly and your new token works. Facebook answered with your page name, which means posting permission is live again.\n\nNothing else to do. The next automatic post is Wednesday morning's blog post, and the regular promo schedule continues from there.\n\nOne heads up: this token expires again in about 60 days, around early October. You will get this same expired-token email when it happens."
    : "I asked Facebook directly and the token is still not working.\n\nFacebook's reply: " + detail + "\n\nTo fix it: go to developers.facebook.com/tools/explorer, pick the HeatherLynWilson app, select your page, add the pages_manage_posts and pages_read_engagement permissions, generate a new token, and store it with: npx wrangler secret put FB_PAGE_TOKEN --name blog-publish-cron";

  try {
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "HeatherLynWilson.com", email: "heather@heatherlynwilson.com" },
        to: [{ email: "heather@givesendgo.com", name: "Heather Wilson" }],
        subject: ok ? "Facebook connection test: working" : "Facebook connection test: still broken",
        textContent: body,
      }),
    });
  } catch (e) {}
  console.log("FB token check: " + (ok ? "working" : "failed: " + detail));
}

// One-time recovery, August 2026: the very first blog comment ever (from
// Derrick on 2 Chronicles 33:13) hit a missing post_comments table and was
// lost to a crash. This restores his comment from the error screenshot and
// honors the get-new-posts checkbox he had ticked. Runs once via marker.
async function restoreDerrickCommentOnce(env) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
    const ins = await env.DB.prepare(
      "INSERT OR IGNORE INTO apology_log (email) VALUES ('__derrick_comment_2026_08__')"
    ).run();
    if (!ins.meta || ins.meta.changes === 0) return;
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS post_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT DEFAULT '',
        comment TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    await env.DB.prepare(
      "INSERT INTO post_comments (slug, name, email, comment) VALUES (?, ?, ?, ?)"
    ).bind("2-chronicles-33-13", "Derrick", "gratefulderrick@gmail.com", "Wowoow, thank you for the testimony").run();
    try {
      await env.DB.prepare("INSERT OR IGNORE INTO subscribers (email) VALUES (?)")
        .bind("gratefulderrick@gmail.com").run();
    } catch (e) {}
    console.log("Derrick's comment restored.");
  } catch (e) {}
}

// Second attempt at restoring Derrick's comment: the first ran against a
// table missing the email column, so its insert failed silently. This one
// migrates the table first, then inserts only if his comment is absent.
async function restoreDerrickCommentTake2(env) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
    const ins = await env.DB.prepare(
      "INSERT OR IGNORE INTO apology_log (email) VALUES ('__derrick_comment_2026_08b__')"
    ).run();
    if (!ins.meta || ins.meta.changes === 0) return;
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS post_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, name TEXT NOT NULL, email TEXT DEFAULT '', comment TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)").run();
    try { await env.DB.prepare("ALTER TABLE post_comments ADD COLUMN email TEXT DEFAULT ''").run(); } catch (e) {}
    try { await env.DB.prepare("ALTER TABLE post_comments ADD COLUMN created_at TEXT DEFAULT ''").run(); } catch (e) {}
    const has = await env.DB.prepare(
      "SELECT COUNT(*) as cnt FROM post_comments WHERE slug = '2-chronicles-33-13' AND name = 'Derrick'"
    ).first();
    if (has && has.cnt > 0) return;
    await env.DB.prepare(
      "INSERT INTO post_comments (slug, name, email, comment, created_at) VALUES (?, ?, ?, ?, datetime('now'))"
    ).bind("2-chronicles-33-13", "Derrick", "gratefulderrick@gmail.com", "Wowoow, thank you for the testimony").run();
    console.log("Derrick's comment restored, take 2.");
  } catch (e) {}
}

// One-time cleanup, August 2026: old test addresses (hlwtest1-3@ and
// hlw@givesendgo.com) were still subscribed, so Heather's GiveSendGo inbox
// got one blog email per test address every Monday. Removes them from every
// email-receiving table, keeping only heather@givesendgo.com. Runs once,
// guarded by a marker row.
async function cleanupTestEmailsOnce(env) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
    const ins = await env.DB.prepare(
      "INSERT OR IGNORE INTO apology_log (email) VALUES ('__test_email_cleanup_2026_08__')"
    ).run();
    if (!ins.meta || ins.meta.changes === 0) return;
    const tests = ["hlwtest1@givesendgo.com", "hlwtest2@givesendgo.com", "hlwtest3@givesendgo.com", "hlw@givesendgo.com"];
    for (const e of tests) {
      for (const sql of [
        "DELETE FROM subscribers WHERE LOWER(email) = ?",
        "DELETE FROM challenge_signups WHERE LOWER(email) = ?",
        "DELETE FROM challenge_checkins WHERE LOWER(email) = ?",
        "DELETE FROM challenge_journal WHERE LOWER(email) = ?",
        "DELETE FROM email_prefs WHERE LOWER(email) = ?",
        "DELETE FROM group_members WHERE LOWER(email) = ?",
      ]) {
        try { await env.DB.prepare(sql).bind(e).run(); } catch (err) {}
      }
    }
    console.log("Test email cleanup done.");
  } catch (e) {}
}

async function fixDbEmailPsOnce(env) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
    const marker = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES ('__ps_fix_2026_08__')").run();
    if (!marker.meta || marker.meta.changes === 0) return; // already done
  } catch (e) { return; }

  const STALE = ["August starts", "August 1st", "last day of July", "In August I am doing"];
  for (const plan of ["full-bible", "full-bible-v2", "new-testament"]) {
    for (const day of [28, 29, 30, 31]) {
      try {
        const row = await env.DB.prepare(
          "SELECT body FROM challenge_emails WHERE plan = ? AND day = ?"
        ).bind(plan, day).first();
        if (!row || !row.body) continue;
        if (!STALE.some(p => row.body.includes(p)) || !row.body.includes("P.S.")) continue;
        const psStart = row.body.indexOf("P.S.");
        const after = row.body.indexOf("\n\nHeather", psStart);
        const newBody = after >= 0
          ? row.body.slice(0, psStart) + EVERGREEN_PS[day] + row.body.slice(after)
          : row.body.slice(0, psStart) + EVERGREEN_PS[day];
        await env.DB.prepare("UPDATE challenge_emails SET body = ? WHERE plan = ? AND day = ?")
          .bind(newBody, plan, day).run();
        console.log(`Fixed stale P.S. in DB email ${plan} day ${day}.`);
      } catch (e) {}
    }
  }
}

// ─── Post-challenge follow-ups ───────────────────────────────────────────────
// One week and one month after someone's most recent challenge ends, if they
// have nothing else going or coming up, a short encouragement email with the
// open challenges. Two nudges, then we leave them alone.

const FOLLOWUP_TOTALS = { "july-2026": 31, "august-james-2026": 31, "september-beatitudes-2026": 30, "october-proverbs-2026": 31, "november-thanks-2026": 30, "december-gospels-2026": 31, "obd-first-peter": 28, "beginnings-genesis": 31, "abc-memory-2027": 56 };
const FOLLOWUP_OFFICIALS = { "july-2026": "2026-07-01", "august-james-2026": "2026-08-01", "september-beatitudes-2026": "2026-09-01", "october-proverbs-2026": "2026-10-01", "november-thanks-2026": "2026-11-01", "december-gospels-2026": "2026-12-01", "obd-first-peter": "2027-02-01", "beginnings-genesis": "2027-01-01", "abc-memory-2027": "2027-01-01" };

const FOLLOWUP_LIST = "The Bible Reading Challenge, the whole Bible or the New Testament, in 31 days or 3 months: heatherlynwilson.com/challenge-bible\n\nOne Book Deep, the book of James every day for a month: heatherlynwilson.com/challenge-james\n\nHide It In Your Heart, memorize the Beatitudes in 30 days: heatherlynwilson.com/challenge-beatitudes\n\nAround the Table, one Proverbs chapter a day as a family: heatherlynwilson.com/challenge-proverbs\n\nGive Thanks, 30 days in the Psalms with a growing gratitude list: heatherlynwilson.com/challenge-thanks\n\nGod With Us, all four Gospels in a month, or Luke by Christmas Eve: heatherlynwilson.com/challenge-gospels\n\nABC Bible Memory, 21 verses from A to Y in 8 weeks: heatherlynwilson.com/challenge-abc";

const FOLLOWUP_NAMES = {
  "july-2026": "the Bible Reading Challenge",
  "august-james-2026": "One Book Deep: James",
  "september-beatitudes-2026": "Hide It In Your Heart",
  "october-proverbs-2026": "Around the Table",
  "november-thanks-2026": "Give Thanks",
  "december-gospels-2026": "God With Us",
  "obd-first-peter": "Living Hope",
  "beginnings-genesis": "Beginnings",
  "abc-memory-2027": "ABC Memory Challenge",
};

// Month-by-month plug for the wrap-up email: whichever challenge is running
// when someone finishes is the one worth naming.
const MONTH_CHALLENGES = {
  8: ["One Book Deep: James, the book of James every day for a month", "heatherlynwilson.com/challenge-james"],
  9: ["Hide It In Your Heart, memorize the Beatitudes in 30 days", "heatherlynwilson.com/challenge-beatitudes"],
  10: ["Around the Table, one Proverbs chapter a day as a family", "heatherlynwilson.com/challenge-proverbs"],
  11: ["Give Thanks, 30 days in the Psalms with a growing gratitude list", "heatherlynwilson.com/challenge-thanks"],
  12: ["God With Us, all four Gospels by Christmas", "heatherlynwilson.com/challenge-gospels"],
};

const FOLLOWUPS = {
  1: {
    subject: "You made it. Look back for a second.",
    body: "Good morning, {{name}}.\n\nYesterday was the last day of {{challenge}}.\n\nThink about what just happened. You signed up to put God's Word in your days, and then you kept showing up. Day after day. Whether you checked off every single reading or not, that was real.\n\nIf you finished every day, your certificate is waiting on your dashboard. Screenshot it. Share it. You earned it.\n\nIf you missed some days, no guilt. Your dashboard stays open and the readings are all still there. Finish at your own pace.\n\nAnd hear me on this. Finishing does not mean you are done for the year. That is the amazing thing about the Bible. Each time you read it, God can show you new things about Himself and about yourself.\n\nSo whenever you are ready, here is what is open:\n\n{{next}}\n\nYou will also keep hearing from me on Mondays with my latest posts on faith, leadership, and following God in the middle of ordinary life.\n\nThank you for reading alongside me. It meant more than you know.\n\nWith love,\nHeather"
  },
  7: {
    subject: "It has been a week. Come back to the table.",
    body: "Good morning, {{name}}.\n\nIt has been about a week since your challenge ended, and I wanted to check in.\n\nThe hardest part of a daily habit is not building it. It is picking it back up after a break. A week off is nothing. The Word is right where you left it.\n\nHere is what is open right now:\n\n" + FOLLOWUP_LIST + "\n\nPick whichever one fits your life today and start whenever you want. I would love to have you back.\n\nHeather"
  },
  30: {
    subject: "A month later. The Word is still there.",
    body: "Good morning, {{name}}.\n\nIt has been about a month since your last challenge ended. No guilt in that. Life is full.\n\nBut I know something about you: you finished a challenge once, which means you can do it again. And the version of you that was in the Word every day is worth going back for.\n\nEverything is open, and you can start any day you like:\n\n" + FOLLOWUP_LIST + "\n\nThis is the last nudge from me. The door stays open either way.\n\nHeather"
  }
};

async function sendFollowUpEmails(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  let results;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, challenge, personal_start_date FROM challenge_signups"
    ).all();
    results = q.results || [];
  } catch (e) { return; }
  if (!results.length) return;

  const easternDate = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const todayDate = new Date(easternDate + "T00:00:00");
  const secret = env.NOTIFY_SECRET || "challenge-secret";

  // Group signups per person (lowercased, so case variants stay one person)
  // and work out where each stands
  const byEmail = {};
  for (const r of results) {
    const key = String(r.email || "").trim().toLowerCase();
    if (!key) continue;
    r.email = key;
    (byEmail[key] = byEmail[key] || []).push(r);
  }

  const fuOptouts = await loadEmailOptouts(env);
  const fuBlocked = await loadBlockedEmails(env);
  let sent = 0;
  for (const email of Object.keys(byEmail)) {
    // An archived challenge is set aside, so it says nothing about where
    // they stand. Leave it out rather than skipping the person.
    const signups = byEmail[email].filter(s => !challengeArchived(fuOptouts, email, s.challenge));
    if (!signups.length) continue;
    if (fuBlocked.has(email)) continue;
    // Skip follow-ups if they stopped emails globally or for any of
    // their challenges. If they said "less email", honor it.
    if (fuOptouts.challenge.has(email)) continue;
    if (signups.some(s => fuOptouts.pair.has(email + "|" + s.challenge))) continue;
    // Days past the end for each of their challenges (negative or zero means
    // upcoming or still going)
    let anyActive = false;
    let minSinceEnd = Infinity;
    let endedChallenge = "";
    let name = "friend";
    for (const s of signups) {
      if (s.name) name = s.name;
      const startStr = s.personal_start_date || FOLLOWUP_OFFICIALS[s.challenge] || easternDate;
      const total = String(s.track || "").endsWith("-90") ? 90 : (s.challenge === "obd-first-peter" ? firstPeterDays(startStr) : (FOLLOWUP_TOTALS[s.challenge] || 31));
      const start = new Date(startStr + "T00:00:00");
      const day = Math.floor((todayDate - start) / 86400000) + 1;
      const sinceEnd = day - total;
      if (sinceEnd <= 0) { anyActive = true; break; }
      if (sinceEnd < minSinceEnd) { minSinceEnd = sinceEnd; endedChallenge = s.challenge; }
    }
    if (anyActive) continue;

    const fu = FOLLOWUPS[minSinceEnd];
    if (!fu) continue;

    try {
      const dashToken = await hmacHex(secret, email + ":challenge:" + "2027-07-01");
      const dashboardUrl = `${SITE}/challenge/dashboard.html?email=${encodeURIComponent(email)}&token=${dashToken}`;
      const unsubToken = await hmacHex(secret, email);
      const unsubUrl = `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`;
      const month = parseInt(easternDate.slice(5, 7), 10);
      const mc = MONTH_CHALLENGES[month];
      let nextBlock = "";
      if (mc) nextBlock += mc[0] + " is going right now, and you can jump in today: " + mc[1] + "\n\n";
      nextBlock += "Or go through the Bible again a different way: the New Testament, the chronological order, or a gentler 3 month pace: heatherlynwilson.com/challenge-bible\n\nEvery challenge is open to start whenever you are ready. See them all at heatherlynwilson.com/challenge";
      const body = fu.body
        .replace(/\{\{name\}\}/g, name)
        .replace(/\{\{challenge\}\}/g, FOLLOWUP_NAMES[endedChallenge] || "your Bible challenge")
        .replace(/\{\{next\}\}/g, nextBlock);
      const html = buildDripHtml(body, dashboardUrl, "a Bible challenge at heatherlynwilson.com", unsubUrl);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email, name }],
          subject: fu.subject,
          htmlContent: html,
        }),
      });
      if (res.ok) sent++;
    } catch (e) {}
  }
  if (sent) console.log(`Follow-up emails sent: ${sent}.`);
}

function buildDripHtml(body, dashboardUrl, footer, unsubUrl) {
  const paragraphs = body.split("\n\n").map(p => {
    if (p === "Heather" || p.startsWith("With love,") || p.startsWith("Shine Brightly,") || p.startsWith("Your friend,")) {
      return `<p style="margin:12px 0 0;font-size:18px;color:#1f2937;font-style:italic;font-family:Georgia,serif;">${p.replace("\n", "<br>")}</p>`;
    }
    return `<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">${linkifyUrls(p)}</p>`;
  }).join("\n");

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#fff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span></td></tr>
<tr><td style="padding:36px 32px 24px;">${paragraphs}</td></tr>
<tr><td style="padding:0 32px 28px;" align="center">
<a href="${dashboardUrl}" style="display:inline-block;padding:14px 32px;background:#b85638;color:#fff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Open My Dashboard</a></td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;">
You are receiving this because you signed up for ${footer}.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Choose which emails you get</a>` : ""}</p></td></tr>
</table></td></tr></table></body></html>`);
}

// ─── Email Content (compressed) ──────────────────────────────────────────────
// Full Bible track
const EMAILS_FB=[{day:1,subject:"Day 1 \u2014 Here we go. Genesis.",reading:"Genesis 1\u201350",body:"Good morning.\n\nToday is the day. You signed up for this. I signed up for this. And right now, a group of us are opening to Genesis 1 together.\n\nYes, the whole book of Genesis today. Fifty chapters. I am not going to sugarcoat it. That is a lot. But here is what I want you to know. Genesis reads fast. It is all story. Creation, the flood, Abraham, Isaac, Jacob, Joseph. You will get pulled in.\n\nDo not worry about understanding every detail. Do not stop to study. Just read. Let the words wash over you. You are not writing a paper. You are meeting God in His Word.\n\nIf you cannot finish all 50 chapters today, that is okay. Read what you can. Mark where you stopped. Come back to it. The goal is not perfection. The goal is showing up.\n\nI am reading alongside you today.\n\nHeather"},{day:2,subject:"Day 2 \u2014 Slavery, plagues, and a God who shows up",reading:"Exodus 1\u201340",body:"Good morning.\n\nYesterday was Genesis. Today is Exodus. And the tone shifts fast.\n\nThe people of God go from favor to slavery in the first chapter. And then God raises up Moses, a man who did not want the job, to lead them out.\n\nHere is what stood out to me when I read this. God did not wait for Moses to be ready. He did not wait for the people to have it together. He showed up because He heard them crying. That was enough.\n\nToday you will read about plagues and Passover and the Red Sea and the Ten Commandments and the building of the tabernacle. It is a full book. Take it one chapter at a time.\n\nYou are on Day 2. You showed up again. That matters.\n\nHeather"},{day:3,subject:"Day 3 \u2014 The one nobody looks forward to",reading:"Leviticus 1\u201327",body:"Good morning.\n\nLeviticus. I know.\n\nThis is the book people quit on. All the rules about sacrifices and skin diseases and what to eat and what not to eat. It feels like reading a manual for a world that does not exist anymore.\n\nBut here is what I want you to see today. Every single rule in this book exists because God wanted to be close to His people. He was not trying to make their lives harder. He was teaching them how to live near a holy God and survive it.\n\nThe whole book is God saying, I want to dwell among you. Here is how.\n\nSo push through it. Read it fast if you need to. But do not skip it. There is something in there for you today.\n\nIf you are still going after Leviticus, you can handle anything this month throws at you.\n\nHeather"},{day:4,subject:"Day 4 \u2014 Wandering starts here",reading:"Numbers 1\u201336",body:"Good morning.\n\nNumbers starts with a census. Then it turns into the story of a people who could not stop complaining.\n\nGod had rescued them. Parted the sea. Fed them from the sky. And they still grumbled. They still wanted to go back to Egypt. They still doubted.\n\nAnd honestly, I see myself in them more than I want to admit.\n\nHow many times has God shown up in my life and I still doubted the next thing? How many times has He provided and I still worried about tomorrow?\n\nThat is the gift of reading the whole Bible like this. You start to see yourself in the story. Not always in the heroes. Sometimes in the people who could not stop looking back.\n\nKeep going. You are almost through the wilderness.\n\nHeather"},{day:5,subject:"Day 5 \u2014 Moses says goodbye",reading:"Deuteronomy 1\u201334",body:"Good morning.\n\nYou have read four books of the Bible this week. And woven through all of them is this idea of rest. In Genesis, God stopped on the seventh day. Not because He was tired. Because He was done, and what He made was good. In Exodus, He told the Israelites not to gather manna on the seventh day. He gave them a double portion on Friday so they would not have to work. Then He put rest right in the middle of the Ten Commandments. Remember the Sabbath. Keep it holy. In Leviticus, the rest went even further. Not just a day but a whole year every seven years. The land needed to breathe too.\n\nRest is not a reward for finishing your work. It is built into the rhythm God designed from the beginning.\n\nToday is Deuteronomy, and Moses is going to repeat the commandments again. Including the Sabbath. But this time he gives a different reason. In Exodus, God said rest because He rested at creation. In Deuteronomy, Moses says rest because you were slaves in Egypt, and slaves do not get to rest. Rest is what free people do.\n\nYou are free. Rest in that today.\n\nDeuteronomy is Moses giving his final speech. He knows he is not going into the Promised Land. He knows his time is almost up. And he spends his last days reminding the people of everything God has done.\n\nRemember. Do not forget. Tell your children. Remember.\n\nHe says it over and over. Because he knows what happens when people forget.\n\nPay attention to the heart behind this book. This is a man who walked with God for forty years, standing at the edge of something he will never see, and his last words are not about himself. They are about making sure the next generation does not lose what matters.\n\nFive days in. Five books down.\n\nHeather"},{day:6,subject:"Day 6 \u2014 They finally get there",reading:"Joshua 1\u201324",body:"Good morning.\n\nAfter forty years in the wilderness, they cross into the Promised Land. Joshua is in charge now. And the very first thing God says to him is be strong and courageous.\n\nHe does not say be smart. He does not say have a plan. He says be strong and do not be afraid.\n\nThey made it. Not because they were perfect. Because God kept His promise.\n\nYou are almost a week in. Be strong and keep going.\n\nHeather"},{day:7,subject:"Day 7 \u2014 One week done",reading:"Judges 1\u201321, Ruth 1\u20134",body:"Good morning.\n\nYou have been reading the Bible for a full week. Seven days. That is worth pausing on.\n\nToday is Judges and Ruth. Judges is the story of Israel falling apart. Over and over they turn away from God, things go badly, they cry out, God raises up a judge to save them, and then they do it all again.\n\nAnd then Ruth shows up. Right in the middle of all that chaos, this quiet little story about faithfulness and kindness and a woman who refused to leave.\n\nOne week down. I am proud of you.\n\nHeather"},{day:8,subject:"Day 8 \u2014 A boy in the temple hears God\u2019s voice",reading:"1 Samuel 1\u201331",body:"Good morning.\n\nToday is one of my favorite books. First Samuel. A woman named Hannah prays for a son. God gives her Samuel. She gives him back to God. And then this little boy lying in the temple hears the voice of God and does not even know what it is.\n\nThen you get Saul. Then David. The giant. The friendship with Jonathan. The jealousy. The running. The caves.\n\nFirst Samuel has everything. It reads like a novel. Enjoy it today.\n\nHeather"},{day:9,subject:"Day 9 \u2014 David at his best and worst",reading:"2 Samuel 1\u201324",body:"Good morning.\n\nSecond Samuel is David\u2019s reign. And it is complicated.\n\nThe thing that sets David apart is not that he never sinned. It is that he always came back. He repented. He grieved. He did not pretend.\n\nThat is the lesson I take from today. Not that I will get it right every time. But that when I do not, I can still come back.\n\nHeather"},{day:10,subject:"Day 10 \u2014 Solomon builds the temple and then loses his way",reading:"1 Kings 1\u201322",body:"Good morning.\n\nFirst Kings starts with Solomon building the most magnificent temple the world had ever seen. And it ends with him worshiping other gods.\n\nYou will also meet Elijah today. Standing alone against 450 prophets of Baal. And then running away and hiding under a tree the very next day.\n\nThe Bible is honest about people. That is one of the reasons I trust it.\n\nYou are ten days in. A third of the way through this challenge.\n\nHeather"},{day:11,subject:"Day 11 \u2014 Everything falls apart",reading:"2 Kings 1\u201325",body:"Good morning.\n\nSecond Kings is hard. You are watching two kingdoms fall. And then Babylon comes. Jerusalem falls. The temple gets destroyed. The people are carried into exile.\n\nIt is heavy. But do not rush past the grief of it. This matters.\n\nSome days the reading is going to be hard. Today is one of those days. But you are still here. And that matters.\n\nHeather"},{day:12,subject:"Day 12 \u2014 The same story, different angle",reading:"1 Chronicles 1\u201329",body:"Good morning.\n\nFirst Chronicles covers a lot of the same ground as Samuel and Kings. But it was written after the exile. When you lose everything and then look back, you see different things. You see the hand of God in places you missed the first time.\n\nAlmost two weeks in. You are doing this.\n\nHeather"},{day:13,subject:"Day 13 \u2014 The rise and fall, one more time",reading:"2 Chronicles 1\u201336",body:"Good morning.\n\nAnd notice the very last verse. Cyrus, king of Persia, lets the people go home. After seventy years of exile, someone opens the door.\n\nGod does not forget His promises. Even when it takes seventy years.\n\nThirteen days. You have read thirteen books of the Bible.\n\nHeather"},{day:14,subject:"Day 14 \u2014 They go home",reading:"Ezra 1\u201310, Nehemiah 1\u201313, Esther 1\u201310",body:"Good morning. Two weeks in.\n\nAll three books are about restoration. About going back to the rubble and building something again. About courage in hard places.\n\nIf you are feeling the weight of this challenge right now, these three books are for you today. Broken things get rebuilt. And it starts with one person who says I will go.\n\nHeather"},{day:15,subject:"Day 15 \u2014 The hardest question in the Bible",reading:"Job 1\u201342",body:"Good morning.\n\nJob. The whole thing. A man who did everything right loses everything. And then God speaks. And He does not answer the question. He just says, I am God and you are not.\n\nWe do not always get to know why. We just get to know who.\n\nYou are almost halfway through the Bible.\n\nHeather"},{day:16,subject:"Day 16 \u2014 Halfway. You made it to the Psalms.",reading:"Psalms 1\u201350",body:"Good morning.\n\nSixteen days in. You are officially past the halfway mark. And today you land in the Psalms. This is people talking to God. Crying out. Praising. Asking why.\n\nRead them out loud if you can. They were written to be spoken.\n\nHalfway there. I am so proud of you.\n\nHere is my one ask for the second half: tell someone.\n\nNot so you have a buddy to keep you accountable. Tell them because of what this has been for you. If reading the Word this way has meant something, if it has shifted how you see God or how you read the Bible, there is someone in your life who needs that too. Good things are meant to be handed to other people.\n\nYou do not even have to find the words. Here is something you can copy, change to sound like you, and post or text to a friend:\n\n\"Reading the whole Bible in a month has changed how I read it. Not as individual verses and stories, but the big picture. I am halfway through. You can start any day you want. Come do it with me. heatherlynwilson.com/challenge #31DayBibleChallenge\"\n\nPost it, text it, drop it in your group chat. Someone else meeting God in His Word could start with your one sentence.\n\nHeather"},{day:17,subject:"Day 17 \u2014 More Psalms. Stay with it.",reading:"Psalms 51\u2013100",body:"Good morning.\n\nPsalm 51. David after Bathsheba. Create in me a clean heart, O God.\n\nIf you are behind on reading, this is your Psalm 51 moment. Do not quit. Just come back. Read today. That is enough.\n\nHeather"},{day:18,subject:"Day 18 \u2014 The last of the Psalms",reading:"Psalms 101\u2013150",body:"Good morning.\n\nPsalm 150. Let everything that has breath praise the Lord. After all the crying, the questioning, the doubt, it ends with praise.\n\nYou just read the entire book of Psalms in three days. That is remarkable.\n\nEighteen days down. Thirteen to go.\n\nHeather"},{day:19,subject:"Day 19 \u2014 Wisdom for the rest of your life",reading:"Proverbs, Ecclesiastes, Song of Solomon",body:"Good morning.\n\nProverbs is practical. Ecclesiastes is honest. Song of Solomon is beautiful.\n\nEnjoy today. After the weight of Job and Psalms, this is a different kind of reading.\n\nHeather"},{day:20,subject:"Day 20 \u2014 The prophet nobody wanted to listen to",reading:"Isaiah 1\u201333",body:"Good morning.\n\nIsaiah is two things at once. Judgment is coming. But a savior is coming too. For unto us a child is born. That is Isaiah 9.\n\nTwenty days. You are almost there.\n\nHeather"},{day:21,subject:"Day 21 \u2014 Comfort, comfort my people",reading:"Isaiah 34\u201366",body:"Good morning. Three weeks in.\n\nComfort, comfort my people. Those who wait on the Lord shall renew their strength. He was wounded for our transgressions.\n\nIsaiah wrote these words hundreds of years before Jesus. This might be your favorite day of reading this entire month.\n\nThree weeks done. Ten days left.\n\nHeather"},{day:22,subject:"Day 22 \u2014 The prophet who did not want the job",reading:"Jeremiah 1\u201326",body:"Good morning.\n\nJeremiah spent his entire life preaching to people who would not listen. And he kept going.\n\nSometimes faithfulness does not look like success. Sometimes it just looks like showing up.\n\nNine days left. Keep showing up.\n\nHeather"},{day:23,subject:"Day 23 \u2014 Jerusalem falls. Jeremiah weeps.",reading:"Jeremiah 27\u201352, Lamentations 1\u20135",body:"Good morning.\n\nGreat is His faithfulness. His mercies are new every morning.\n\nThat verse was not written on a good day. It was written in the ruins. And that is what makes it so powerful.\n\nMercy is new this morning. For you too.\n\nHeather"},{day:24,subject:"Day 24 \u2014 Visions, bones, and a valley that comes alive",reading:"Ezekiel 1\u201348, Daniel 1\u201312",body:"Good morning.\n\nCan these bones live? And God says, watch me.\n\nOur God is able to deliver us, but even if He does not, we will not bow.\n\nOne week left.\n\nHeather"},{day:25,subject:"Day 25 \u2014 Twelve books in one day",reading:"Hosea through Malachi",body:"Good morning.\n\nMicah tells you what God requires. Do justice. Love mercy. Walk humbly.\n\nMalachi is the last word of the Old Testament. And then silence. Four hundred years of silence.\n\nYou just finished the Old Testament. Tomorrow you open to Matthew.\n\nHeather"},{day:26,subject:"Day 26 \u2014 Jesus is here",reading:"Matthew 1\u201328, Mark 1\u201316",body:"Good morning.\n\nAfter everything you have read, all the promises and prophecies and waiting, today you open to the New Testament. The whole story has been leading here.\n\nYou have spent 25 days reading about a God who promised He would come. Today He arrives.\n\nSix days left.\n\nHeather"},{day:27,subject:"Day 27 \u2014 Two more portraits of Jesus",reading:"Luke 1\u201324, John 1\u201321",body:"Good morning.\n\nLuke is the historian. John is the poet. Same Jesus. Completely different angles.\n\nYou have now read all four Gospels. Four witnesses. One story. Four days from the finish line.\n\nHeather"},{day:28,subject:"Day 28 \u2014 The church explodes and Paul changes everything",reading:"Acts 1\u201328, Romans 1\u201316",body:"Good morning.\n\nActs reads like an action movie. Shipwrecks. Prison breaks. Miracles. And through all of it, the gospel spreads.\n\nThen Romans. For all have sinned. Nothing can separate us from the love of God.\n\nThree more days.\n\nHeather"},{day:29,subject:"Day 29 \u2014 Letters to churches that sound like they were written yesterday",reading:"1 Corinthians through Colossians",body:"Good morning.\n\nLove is patient. Love is kind. Paul did not write it for weddings. He wrote it for a church that was tearing itself apart.\n\nGalatians is freedom. Ephesians is identity. Philippians is joy from a prison cell.\n\nTwo more days.\n\nHeather"},{day:30,subject:"Day 30 \u2014 One more day after this",reading:"1 Thessalonians through Hebrews",body:"Good morning.\n\nHebrews chapter 11 is the faith hall of fame. By faith Abraham. By faith Moses. By faith Rahab. These are your people now. You have read their stories.\n\nOne more day. You are going to finish this.\n\nHeather"},{day:31,subject:"Day 31 \u2014 You did it.",reading:"James through Revelation",body:"Good morning.\n\nThe Bible ends with a promise. He is making all things new. There will be no more tears. No more death. No more pain.\n\nThe story that started in a garden ends in a city. The story that started with God walking with two people ends with God dwelling among all His people forever.\n\nYou just read the entire Bible in 31 days.\n\nI am so proud of you. Thank you for reading alongside me.\n\nWith love,\nHeather"}];

// New Testament track
const EMAILS_NT=[{day:1,subject:"Day 1 \u2014 Here we go. The story of Jesus starts now.",reading:"Matthew 1\u20139",body:"Good morning.\n\nToday is the day. You are starting the New Testament and I am reading alongside you.\n\nMatthew opens with a genealogy. Do not skip it. Buried in that list are Rahab, Ruth, and Bathsheba. Women who should not be in the family tree of the Messiah. But they are.\n\nThe Sermon on the Mount begins in chapter 5 and it is some of the most powerful teaching you will ever read.\n\nNine chapters today. You can do this.\n\nHeather"},{day:2,subject:"Day 2 \u2014 Miracles and hard questions",reading:"Matthew 10\u201318",body:"Good morning.\n\nJesus asks the most important question in the entire Bible. Who do you say that I am?\n\nThat question is for you too.\n\nYou are on Day 2. You showed up again. That is what matters.\n\nHeather"},{day:3,subject:"Day 3 \u2014 The week that changed everything",reading:"Matthew 19\u201328",body:"Good morning.\n\nThe last supper. The garden. The betrayal. The cross. The tomb.\n\nAnd then chapter 28. He is not here. He has risen.\n\nYou just finished your first Gospel. Keep going.\n\nHeather"},{day:4,subject:"Day 4 \u2014 Mark does not slow down",reading:"Mark 1\u20138",body:"Good morning.\n\nMark writes like someone in a hurry to tell you the most important story in the world. Let him.\n\nDay 4. You are building momentum.\n\nHeather"},{day:5,subject:"Day 5 \u2014 The cross, again. It hits different the second time.",reading:"Mark 9\u201316",body:"Good morning.\n\nYou are reading the crucifixion story for the second time in five days. You notice things you missed.\n\nTwo Gospels done. You are almost a week in.\n\nHeather"},{day:6,subject:"Day 6 \u2014 Luke notices the people nobody else sees",reading:"Luke 1\u20136",body:"Good morning.\n\nLuke sees the margins. The overlooked. The forgotten. If you have ever felt invisible, Luke\u2019s Gospel is for you.\n\nSix days in. You are finding your rhythm.\n\nHeather"},{day:7,subject:"Day 7 \u2014 One week done",reading:"Luke 7\u201312",body:"Good morning. One full week.\n\nMartha and Mary. Martha is doing all the work. Mary is sitting at the feet of Jesus. And Jesus says Mary chose the better thing.\n\nYou have been reading for seven days straight. Take a breath. You are doing so well.\n\nHeather"},{day:8,subject:"Day 8 \u2014 Lost things and found things",reading:"Luke 13\u201318",body:"Good morning.\n\nThe prodigal son comes home expecting to be a servant. And the father runs to him. Does not wait. Does not lecture. Runs.\n\nThat is how God feels about you. Right now. Today.\n\nHeather"},{day:9,subject:"Day 9 \u2014 The cross, the third time. What do you see now?",reading:"Luke 19\u201324",body:"Good morning.\n\nLuke includes things the others do not. The thief on the cross. The road to Emmaus. Sometimes Jesus is right next to you and you do not see it until later.\n\nThree Gospels done.\n\nHeather"},{day:10,subject:"Day 10 \u2014 John sees something the others did not",reading:"John 1\u20137",body:"Good morning.\n\nIn the beginning was the Word, and the Word was with God, and the Word was God.\n\nJohn is not trying to tell you what Jesus did. He is trying to show you who Jesus is.\n\nTen days in. One third done.\n\nHeather"},{day:11,subject:"Day 11 \u2014 I am",reading:"John 8\u201314",body:"Good morning.\n\nI am the light of the world. I am the good shepherd. I am the resurrection and the life.\n\nJesus was not being subtle. He was saying exactly who He was.\n\nHeather"},{day:12,subject:"Day 12 \u2014 The upper room and the empty tomb",reading:"John 15\u201321",body:"Good morning.\n\nI am the vine. Abide in me. I call you friends. I am praying for you.\n\nFour Gospels done. Tomorrow the church begins.\n\nHeather"},{day:13,subject:"Day 13 \u2014 The Holy Spirit shows up and everything changes",reading:"Acts 1\u20137",body:"Good morning.\n\nPeter, the man who denied Jesus, stands up and preaches and three thousand people believe.\n\nActs is the most exciting book in the New Testament. It reads like an adventure story. Because it is one.\n\nHeather"},{day:14,subject:"Day 14 \u2014 Two weeks in. Paul enters the story.",reading:"Acts 8\u201314",body:"Good morning. Two weeks.\n\nSaul becomes Paul. Nobody is too far gone. The worst enemy of the church became its greatest champion.\n\nYou are halfway through the challenge.\n\nHeather"},{day:15,subject:"Day 15 \u2014 Missionary journeys and midnight worship",reading:"Acts 15\u201321",body:"Good morning.\n\nPaul and Silas singing in a jail cell at midnight. After being beaten. And an earthquake breaks the chains.\n\nThat is the power of worship in the dark places.\n\nFifteen days down.\n\nHeather"},{day:16,subject:"Day 16 \u2014 Paul will not stop",reading:"Acts 22\u201328",body:"Good morning.\n\nThe last word of Acts. Unhindered. The gospel cannot be stopped.\n\nTomorrow you start Paul\u2019s letters.\n\nHere is my one ask for the second half: tell someone.\n\nNot so you have a buddy to keep you accountable. Tell them because of what this has been for you. If reading the Word this way has meant something, if it has shifted how you see God or how you read the Bible, there is someone in your life who needs that too. Good things are meant to be handed to other people.\n\nYou do not even have to find the words. Here is something you can copy, change to sound like you, and post or text to a friend:\n\n\"Reading the New Testament in a month has changed how I read it. Not as individual verses and stories, but the big picture. I am halfway through. You can start any day you want. Come do it with me. heatherlynwilson.com/challenge #31DayBibleChallenge\"\n\nPost it, text it, drop it in your group chat. Someone else meeting God in His Word could start with your one sentence.\n\nHeather"},{day:17,subject:"Day 17 \u2014 The deepest theology Paul ever wrote",reading:"Romans 1\u20138",body:"Good morning.\n\nRomans 8 might be the single greatest chapter in the entire Bible.\n\nNothing can separate us from the love of God.\n\nIf you only remember one chapter from this entire challenge, make it Romans 8.\n\nHeather"},{day:18,subject:"Day 18 \u2014 Grace changes everything",reading:"Romans 9\u201316",body:"Good morning.\n\nLove sincerely. Hate evil. Be joyful in hope. Patient in affliction. Faithful in prayer.\n\nThat is what grace looks like when it hits the ground.\n\nEighteen down. Keep it.\n\nHeather"},{day:19,subject:"Day 19 \u2014 Paul writes to a messy church",reading:"1 Corinthians 1\u20138",body:"Good morning.\n\nPaul does not start by yelling at them. He starts by reminding them who they are.\n\nThat is always God\u2019s approach. Before He corrects you, He reminds you who you are.\n\nTwelve days left.\n\nHeather"},{day:20,subject:"Day 20 \u2014 Love and resurrection",reading:"1 Corinthians 9\u201316",body:"Good morning. Twenty days in.\n\nLove is patient. Love is kind. It is not a poem about romance. It is a mirror held up to a church that needed to hear it.\n\nEleven to go.\n\nHeather"},{day:21,subject:"Day 21 \u2014 Three weeks. Strength in weakness.",reading:"2 Corinthians 1\u20137",body:"Good morning. Three full weeks.\n\nWe have this treasure in jars of clay. Fragile. Cracked. Ordinary. But carrying something extraordinary.\n\nThe cracks are how the light gets out.\n\nHeather"},{day:22,subject:"Day 22 \u2014 Freedom",reading:"2 Corinthians 8\u201313, Galatians 1\u20136",body:"Good morning.\n\nIt is for freedom that Christ has set us free. Stand firm.\n\nThat verse changed my life. Because I am really good at putting chains back on myself that God already removed.\n\nNine days left.\n\nHeather"},{day:23,subject:"Day 23 \u2014 Who you are in Christ",reading:"Ephesians, Philippians, Colossians",body:"Good morning.\n\nPhilippians was written from prison. And it is the most joyful book in the New Testament.\n\nJoy is not about circumstances. It never has been.\n\nEight days left.\n\nHeather"},{day:24,subject:"Day 24 \u2014 Letters to friends and a young pastor",reading:"1\u20132 Thessalonians, 1 Timothy",body:"Good morning.\n\nDon\u2019t let anyone look down on you because you are young. Fight the good fight.\n\nOne week left.\n\nHeather"},{day:25,subject:"Day 25 \u2014 Paul\u2019s last letter and a one-page masterpiece",reading:"2 Timothy, Titus, Philemon",body:"Good morning.\n\nI have fought the good fight. I have finished the race. I have kept the faith.\n\nThat is how Paul says goodbye.\n\nSix days to go.\n\nHeather"},{day:26,subject:"Day 26 \u2014 The Old Testament finally makes sense",reading:"Hebrews 1\u201313",body:"Good morning.\n\nChapter 11 is the faith hall of fame. Chapter 12 says you are surrounded by this great cloud of witnesses cheering you on.\n\nFive days left.\n\nHeather"},{day:27,subject:"Day 27 \u2014 Faith that does something",reading:"James, 1 Peter, 2 Peter",body:"Good morning.\n\nFaith without works is dead. Do not just listen to the word. Do what it says.\n\nFour more days.\n\nHeather"},{day:28,subject:"Day 28 \u2014 Love. That is the whole thing.",reading:"1\u20133 John, Jude",body:"Good morning.\n\nGod is love. There is no fear in love. Perfect love drives out fear.\n\nThree days left.\n\nHeather"},{day:29,subject:"Day 29 \u2014 The beginning of the end",reading:"Revelation 1\u20138",body:"Good morning.\n\nHoly, holy, holy is the Lord God Almighty, who was and is and is to come.\n\nThe story is heading toward worship.\n\nTwo more days.\n\nHeather"},{day:30,subject:"Day 30 \u2014 Hold on. Almost there.",reading:"Revelation 9\u201316",body:"Good morning.\n\nThe kingdom of the world has become the kingdom of our Lord and of His Christ, and He shall reign forever and ever.\n\nOne more day. Tomorrow you finish.\n\nHeather"},{day:31,subject:"Day 31 \u2014 You did it.",reading:"Revelation 17\u201322",body:"Good morning.\n\nHe will wipe every tear from their eyes. There will be no more death or mourning or crying or pain. I am making everything new.\n\nYou just read the entire New Testament in 31 days.\n\nThank you for doing this with me. I am so proud of you.\n\nWith love,\nHeather"}];

// ─── Daily Traffic Digest ────────────────────────────────────────────────────

const DIGEST_TO = "heather@givesendgo.com";
const DIGEST_FROM = { name: "HLW Site", email: "heather@heatherlynwilson.com" };

async function sendTrafficDigest(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  try {
    const db = env.DB;

    async function bucket(rangeSql) {
      const counts = await db.prepare(
        "SELECT COUNT(*) as views, COUNT(DISTINCT visitor_id) as visitors FROM page_views WHERE " + rangeSql
      ).first();
      const dwell = await db.prepare(
        "SELECT AVG(dwell_seconds) as avg_seconds, " +
        "SUM(CASE WHEN dwell_seconds IS NOT NULL AND dwell_seconds < 10 THEN 1 ELSE 0 END) as bounced, " +
        "SUM(CASE WHEN dwell_seconds IS NOT NULL THEN 1 ELSE 0 END) as with_dwell " +
        "FROM page_views WHERE " + rangeSql
      ).first();
      const bouncePct = dwell && dwell.with_dwell
        ? Math.round((dwell.bounced / dwell.with_dwell) * 100)
        : null;
      return {
        views: (counts && counts.views) || 0,
        visitors: (counts && counts.visitors) || 0,
        avg_seconds: dwell && dwell.avg_seconds != null ? Math.round(dwell.avg_seconds) : null,
        bounce_pct: bouncePct,
      };
    }

    const yesterday = await bucket("date(created_at) = date('now', '-1 day')");
    const week = await bucket("date(created_at) >= date('now', '-7 days')");

    // Skip if yesterday had zero traffic
    if (yesterday.views === 0) {
      console.log("Skipping traffic digest: zero views yesterday.");
      return;
    }

    const topPagesRows = await db.prepare(
      "SELECT path, COUNT(*) as views FROM page_views " +
      "WHERE date(created_at) = date('now', '-1 day') " +
      "GROUP BY path ORDER BY views DESC LIMIT 5"
    ).all();
    const topPages = topPagesRows.results || [];

    const topRefsRows = await db.prepare(
      "SELECT referrer, COUNT(*) as views FROM page_views " +
      "WHERE date(created_at) = date('now', '-1 day') AND referrer != '' " +
      "GROUP BY referrer ORDER BY views DESC LIMIT 5"
    ).all();
    const topRefs = topRefsRows.results || [];

    const newSubsRow = await db.prepare(
      "SELECT COUNT(*) as c FROM subscribers WHERE date(created_at) = date('now', '-1 day')"
    ).first();
    const newSubs = (newSubsRow && newSubsRow.c) || 0;

    const newCommentsRow = await db.prepare(
      "SELECT COUNT(*) as c FROM post_comments WHERE date(created_at) = date('now', '-1 day')"
    ).first();
    const newComments = (newCommentsRow && newCommentsRow.c) || 0;

    const dateStr = new Date(Date.now() - 86400000).toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York",
    });

    const html = buildDigestEmail({
      dateStr, yesterday, week, topPages, topRefs, newSubs, newComments,
    });

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: DIGEST_FROM,
        to: [{ email: DIGEST_TO, name: "Heather Wilson" }],
        subject: `Yesterday on heatherlynwilson.com: ${yesterday.visitors} visitor${yesterday.visitors === 1 ? "" : "s"}, ${yesterday.views} view${yesterday.views === 1 ? "" : "s"}`,
        htmlContent: html,
      }),
    });
    console.log(`Traffic digest sent: ${res.status}`);
  } catch (e) {
    console.error("Traffic digest failed:", e);
  }
}

function fmtDwell(s) {
  if (s == null) return "-";
  if (s < 60) return s + "s";
  return Math.floor(s / 60) + "m " + (s % 60) + "s";
}

function htmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildDigestEmail({ dateStr, yesterday, week, topPages, topRefs, newSubs, newComments }) {
  const pageRows = topPages.map(p =>
    `<tr><td style="padding:6px 0;font-size:14px;color:#1f2937;">${htmlEscape(p.path)}</td><td style="padding:6px 0;font-size:14px;color:#1f2937;text-align:right;font-weight:600;">${p.views}</td></tr>`
  ).join("") || `<tr><td style="padding:6px 0;font-size:13px;color:#9ca3af;">No pages yet.</td><td></td></tr>`;
  const refRows = topRefs.map(r => {
    let host = r.referrer;
    try { host = new URL(r.referrer).host || r.referrer; } catch (e) {}
    return `<tr><td style="padding:6px 0;font-size:14px;color:#1f2937;">${htmlEscape(host)}</td><td style="padding:6px 0;font-size:14px;color:#1f2937;text-align:right;font-weight:600;">${r.views}</td></tr>`;
  }).join("") || `<tr><td style="padding:6px 0;font-size:13px;color:#9ca3af;">No external referrers yesterday.</td><td></td></tr>`;

  return tagEmailLinks(`<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:-apple-system,'Segoe UI',sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden;">

<tr><td style="background:#1f2937;padding:24px 28px;color:#fff;">
<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c8a365;font-weight:700;">Site Digest</div>
<div style="font-family:Georgia,serif;font-size:22px;margin-top:6px;">${dateStr}</div>
</td></tr>

<tr><td style="padding:28px 28px 8px;">
<table width="100%" cellpadding="0" cellspacing="0">
<tr>
<td width="50%" style="padding-bottom:18px;">
<div style="font-family:Georgia,serif;font-size:34px;color:#b85638;font-weight:600;line-height:1;">${yesterday.visitors}</div>
<div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Visitors</div>
</td>
<td width="50%" style="padding-bottom:18px;">
<div style="font-family:Georgia,serif;font-size:34px;color:#b85638;font-weight:600;line-height:1;">${yesterday.views}</div>
<div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Page Views</div>
</td>
</tr>
<tr>
<td style="padding-bottom:18px;">
<div style="font-family:Georgia,serif;font-size:22px;color:#1f2937;font-weight:600;line-height:1;">${fmtDwell(yesterday.avg_seconds)}</div>
<div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Avg Time on Page</div>
</td>
<td style="padding-bottom:18px;">
<div style="font-family:Georgia,serif;font-size:22px;color:#1f2937;font-weight:600;line-height:1;">${yesterday.bounce_pct != null ? yesterday.bounce_pct + "%" : "-"}</div>
<div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;margin-top:4px;">Bounce Rate</div>
</td>
</tr>
</table>
</td></tr>

<tr><td style="padding:8px 28px 8px;">
<h3 style="font-family:Georgia,serif;font-size:15px;margin:0 0 8px;color:#1f2937;">Top pages yesterday</h3>
<table width="100%" cellpadding="0" cellspacing="0">${pageRows}</table>
</td></tr>

<tr><td style="padding:18px 28px 8px;">
<h3 style="font-family:Georgia,serif;font-size:15px;margin:0 0 8px;color:#1f2937;">Coming from</h3>
<table width="100%" cellpadding="0" cellspacing="0">${refRows}</table>
</td></tr>

<tr><td style="padding:18px 28px 28px;border-top:1px solid #e5e0d5;margin-top:18px;">
<div style="font-size:13px;color:#4b5563;line-height:1.7;">
<strong style="color:#1f2937;">New subscribers yesterday:</strong> ${newSubs}<br>
<strong style="color:#1f2937;">New comments yesterday:</strong> ${newComments}<br>
<strong style="color:#1f2937;">Last 7 days:</strong> ${week.visitors} visitors · ${week.views} views
</div>
<div style="margin-top:18px;">
<a href="https://heatherlynwilson.com/admin.html" style="display:inline-block;padding:10px 22px;background:#b85638;color:#fff;text-decoration:none;border-radius:5px;font-size:13px;font-weight:600;">Open dashboard</a>
</div>
</td></tr>

</table>
</td></tr>
</table>
</body></html>`);
}

// One-time, September 2026: Replace Give Thanks email content in D1 with
// Heather's new writing for both tracks (thanks + psalms-150), all 30 days.
// One-time, 27 September 2026: Melissa asked for her Around the Table group to
// be renamed. She named it after her Bible study and people are now joining who
// are not from there, so "Ladies Table" no longer fits. She wants "Family
// Proverbs". There is no rename control on the dashboard yet, which is why she
// had to ask at all.
//
// Narrow on purpose: her email, that one challenge, and the name it has now.
// If the name has already been changed by hand this updates nothing and says so.
// The group id is not touched, so her invite link and code keep working and
// every member stays in. The name lives only in challenge_groups, and the
// dashboard, the daily emails and the join notices all read it live, so one
// update renames it everywhere.
//
// /api/diag is public, so this reports a row count and nothing else.
async function renameLadiesTableOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__rename_ladies_table_2026_09_27__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let note;
  try {
    const r = await env.DB.prepare(
      "UPDATE challenge_groups SET name = ? WHERE created_by_email = ? AND challenge = ? AND name = ?"
    ).bind("Family Proverbs", "mel.maskell@gmail.com", "october-proverbs-2026", "Ladies Table").run();
    const n = (r.meta && r.meta.changes) || 0;
    note = n === 1 ? "renamed 1 group" : "no match, changed " + n + " rows";
  } catch (e) {
    note = "failed: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "group rename sep27", note);
  console.log("Group rename: " + note);
}

// One-time, 28 September 2026: push the Beginnings bodies into challenge_emails.
//
// The plan was seeded into D1 while every body was still empty, because the
// readings and titles went in first so Heather could write into a plan that
// already knew Genesis 1 was day 1. She has the 31 encouragements now, but the
// dashboard and the worker both read D1 first and only fall back to the
// packaged JSON when the table has no rows for a plan. The table has 31 rows,
// so the writing was never reached.
//
// The admin Load button cannot fix this. It inserts (plan, day) pairs that are
// missing and never overwrites one that exists, which is the right behaviour
// and the reason it is useless here.
//
// Only the body column is written, and only where the stored body is empty. A
// day Heather has already edited herself is left exactly as she left it.
async function fillBeginningsBodiesOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__fill_beginnings_bodies_2026_09_28__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  let note;
  try {
    const plan = await fetchJsonSafe(SITE + "/challenge/emails-beginnings.json");
    if (!plan || !plan.length) { await diagPut(env, "beginnings bodies", "could not read the packaged plan"); return; }
    let filled = 0, kept = 0, blank = 0;
    for (const row of plan) {
      const body = (row.body || "").trim();
      if (!body) { blank++; continue; }
      const r = await env.DB.prepare(
        "UPDATE challenge_emails SET body = ?, updated_at = datetime('now') WHERE plan = 'beginnings' AND day = ? AND (body IS NULL OR trim(body) = '')"
      ).bind(row.body, row.day).run();
      if (r.meta && r.meta.changes) filled++; else kept++;
    }
    note = "filled " + filled + ", left alone " + kept + ", still blank in the file " + blank;
  } catch (e) {
    note = "failed: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "beginnings bodies", note);
  console.log("Beginnings bodies: " + note);
}

async function updateGiveThanksEmailsOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__give_thanks_email_update_2026_09_14__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const THANKS = [
    [1, "Day 1: Your first three thank-yous", "Psalm 100", "Begin with what's already in front of you.", "Good morning.\n\nYou don't need a perfect month to begin a gratitude practice. You just need a few quiet minutes and a willingness to notice.\n\nRead today's psalm slowly. Then start a list you can return to every day—on paper, in a journal, or on your phone.\n\nGive Thanks!\nHeather", "One person, one everyday provision, and one small joy."],
    [2, "Day 2: Don't let the good go unnoticed", "Psalm 103", "Today, gratitude begins with remembering.", "Good morning.\n\nSome gifts become so familiar that we stop noticing them. Today's psalm invites us to remember God's goodness.\n\nThink about what has sustained you lately. Include the ordinary things; they belong on this list, too.\n\nGive Thanks!\nHeather", "Three ways you've been cared for recently."],
    [3, "Day 3: Step outside and notice", "Psalm 19", "Let creation give you a place to begin.", "Good morning.\n\nThe sky doesn't need words to point us toward God. Neither does the morning light falling across your kitchen table.\n\nTake a moment to look beyond your to-do list. What beauty has been waiting for your attention?\n\nGive Thanks!\nHeather", "Three things in creation that made you pause."],
    [4, "Day 4: Thankful for enough", "Psalm 23", "Notice what has carried you through today.", "Good morning.\n\nGreen pastures and dark valleys appear in the same psalm. Gratitude can make room for both comfort and difficulty.\n\nYou don't have to pretend everything is easy. Start with the care you can recognize right where you are.\n\nGive Thanks!\nHeather", "Something that nourishes you, something that restores you, and someone who walks beside you."],
    [5, "Day 5: The kindness you still remember", "Psalm 107", "Some gifts stay with us for years.", "Good morning.\n\nThis psalm gathers stories of trouble, help, and thanksgiving. Your list can hold stories, too.\n\nRemember a time when help arrived through a person, an opportunity, or an unexpected kindness.\n\nGive Thanks!\nHeather", "Three moments of help you don't want to forget."],
    [6, "Day 6: A little wonder goes a long way", "Psalm 8", "You don't have to look far to find something remarkable.", "Good morning.\n\nA vast sky. A tiny hand. The surprising detail of a leaf.\n\nToday's psalm holds wonder at creation alongside wonder that God cares for people. Let yourself slow down enough to be amazed.\n\nGive Thanks!\nHeather", "Something vast, something small, and something wonderfully ordinary."],
    [7, "Day 7: One week, 21 reasons", "Psalm 92", "Take a moment to see what you've collected.", "Good morning.\n\nYou've reached the end of your first week. If you've missed a day, simply begin again here.\n\nRead through your list before adding today's entries. Which memory brings back a smile?\n\nGive Thanks!\nHeather", "A gift from this morning, a gift from this week, and a gift you're still enjoying."],
    [8, "Day 8: Goodness you can taste", "Psalm 34", "Today's gratitude might begin at your table.", "Good morning.\n\nSome reminders of goodness are wonderfully tangible: warm bread, cool water, a familiar meal, a seat beside someone you love.\n\nLet an ordinary moment become an invitation to give thanks.\n\nGive Thanks!\nHeather", "Something you've tasted, something you've enjoyed, and something you've shared."],
    [9, "Day 9: You weren't meant to do life alone", "Psalm 95", "Remember the people who help you belong.", "Good morning.\n\nToday's invitation to worship is shared: come, sing, bow down. There is something precious about turning toward God together.\n\nThink about the people who make room for you, encourage your faith, or help you feel at home.\n\nGive Thanks!\nHeather", "Three people or communities you're grateful for—and why."],
    [10, "Day 10: Mercy worth remembering", "Psalm 136", "Give thanks for the chance to begin again.", "Good morning.\n\nThe repeated refrain of this psalm keeps bringing us back to God's enduring love.\n\nOur memories sometimes need that repetition. Today, remember the kindness that has met you more than once.\n\nGive Thanks!\nHeather", "A fresh start, a patient person, and a mercy you've received."],
    [11, "Day 11: Look at what helped you grow", "Psalm 65", "There's a story behind what sustains you.", "Good morning.\n\nA harvest depends on much we cannot rush: rain, preparation, tending, and time.\n\nThink about the good things in your life that grew gradually. Who helped nurture them?\n\nGive Thanks!\nHeather", "Something that grew, someone who tended it, and a provision you received along the way."],
    [12, "Day 12: A thank-you with someone's name on it", "Psalm 145", "Gratitude gets richer when it gets specific.", "Good morning.\n\nThis psalm celebrates God's goodness and the telling of it from one generation to another.\n\nWhose words or example helped you recognize that goodness? Remember the people who gave you something worth carrying forward.\n\nGive Thanks!\nHeather", "Three things someone has taught you through their kindness, faith, or example."],
    [13, "Day 13: When gratitude includes relief", "Psalm 30", "Remember a burden that became lighter.", "Good morning.\n\nToday's psalm remembers distress and gives thanks for help. Some of our deepest gratitude comes with a long exhale.\n\nYou may still be waiting for relief in one part of life. You can honor that while remembering help elsewhere.\n\nGive Thanks!\nHeather", "A burden eased, a comfort received, and a moment of joy."],
    [14, "Day 14: Make room for a little joy", "Psalm 98", "Your list has room for delight.", "Good morning.\n\nThis psalm overflows with music and celebration. Today, let your gratitude include things that simply make you glad.\n\nA favorite song counts. So does a ridiculous joke or a happy memory that catches you by surprise.\n\nGive Thanks!\nHeather", "Something that makes you sing, something that makes you laugh, and something worth celebrating."],
    [15, "Day 15: Halfway—and already a keepsake", "Psalm 111", "Look back before you write today's three.", "Good morning.\n\nYou're halfway through the challenge. Your growing list is becoming a record of what you've noticed and remembered.\n\nRead a few earlier entries. What might you have forgotten if you hadn't written it down?\n\nGive Thanks!\nHeather", "Three gifts from this month you want your future self to remember."],
    [16, "Day 16: Thankful someone listened", "Psalm 116", "Being heard is a gift.", "Good morning.\n\nThe psalmist gives thanks for being heard in distress. Today, consider the comfort of bringing your honest voice to God.\n\nRemember, too, the people who have listened without rushing you or trying to fix everything.\n\nGive Thanks!\nHeather", "Someone who listened, a prayer you could speak honestly, and a comfort you received."],
    [17, "Day 17: Small psalm, meaningful pause", "Psalm 117", "Two verses can give you plenty to carry today.", "Good morning.\n\nToday's reading is short enough to read twice. Let its words about God's love and faithfulness settle in.\n\nYour gratitude entries can be simple, too. They don't need to impress anyone; they just need to be yours.\n\nGive Thanks!\nHeather", "Three small things that made today better."],
    [18, "Day 18: This day has something to notice", "Psalm 118", "Start with the day you actually have.", "Good morning.\n\nSome days invite celebration. Others ask for endurance.\n\nAs you read, look for a reason to thank God within the reality of today. A small kindness is worth recording even when the day is complicated.\n\nGive Thanks!\nHeather", "Something helpful, something hopeful, and something good about today."],
    [19, "Day 19: Where has help come from?", "Psalm 121", "Remember what supported your next step.", "Good morning.\n\nThis psalm turns our attention toward God's keeping care.\n\nThink about the support you've received along your own road: guidance, practical help, companionship, or strength for the next step.\n\nGive Thanks!\nHeather", "Help you received, guidance you were given, and someone who showed up."],
    [20, "Day 20: Remember when joy returned", "Psalm 126", "Some memories deserve to be written down.", "Good morning.\n\nTears and joy both have a place in this psalm. You can bring your whole story to today's reading.\n\nRemember a moment when laughter returned, hope stirred, or something good surprised you after a difficult season.\n\nGive Thanks!\nHeather", "A happy memory, a sign of hope, and a person who shared your joy."],
    [21, "Day 21: The gift of being together", "Psalm 133", "Notice the relationships that bring peace.", "Good morning.\n\nBeing together can be a gift, especially when there is kindness, patience, and room to be yourself.\n\nToday, notice the people who make connection feel possible—in your family, neighborhood, church, or circle of friends.\n\nGive Thanks!\nHeather", "A welcoming place, a peaceful interaction, and a relationship you treasure."],
    [22, "Day 22: Thanks for the strength to keep going", "Psalm 138", "Remember what helped you take another step.", "Good morning.\n\nToday's psalm includes thanksgiving for strength in response to prayer.\n\nThink about a day when you kept going with help you didn't manufacture alone. What steadied you?\n\nGive Thanks!\nHeather", "An encouraging word, practical support, and strength for something difficult."],
    [23, "Day 23: Known, seen, and wonderfully made", "Psalm 139", "Give thanks for the details that make a person unique.", "Good morning.\n\nThis psalm reflects on being deeply known by God. Let that invitation lead you toward care for the person you are.\n\nConsider the abilities, experiences, and distinctive qualities you can offer others.\n\nGive Thanks!\nHeather", "An ability you value, a part of your story that shaped you, and a quality you appreciate in someone else."],
    [24, "Day 24: Care that reaches the vulnerable", "Psalm 146", "Notice goodness expressed through action.", "Good morning.\n\nToday's psalm praises God's care for people who need help, food, freedom, and welcome.\n\nLook for the people who put compassion into practice around you. Their work may be quiet, but it matters.\n\nGive Thanks!\nHeather", "Someone who serves, a kindness you witnessed, and care you've received."],
    [25, "Day 25: There's room for a tender heart", "Psalm 147", "Gratitude doesn't require you to feel cheerful.", "Good morning.\n\nThe God praised in this psalm also attends to the brokenhearted.\n\nIf this season feels tender, let your list be gentle. Record what offers comfort without asking it to erase what hurts.\n\nGive Thanks!\nHeather", "A source of comfort, a safe person, and a small moment of peace."],
    [26, "Day 26: Let everything join the thank-you", "Psalm 148", "Look beyond your usual list.", "Good morning.\n\nThis psalm invites all creation into praise—from the heavens to the smallest creatures.\n\nLet it widen your attention. What have you walked past, relied upon, or enjoyed without really noticing?\n\nGive Thanks!\nHeather", "Something outdoors, something easily overlooked, and something that fills you with wonder."],
    [27, "Day 27: Your gratitude has a story", "Psalm 66", "Choose one thank-you you could share at the table.", "Good morning.\n\nThe psalmist invites others to hear what God has done. Your list holds stories someone else might love to hear.\n\nChoose one entry and add a sentence about why it matters. Save it to share over a meal or in a conversation.\n\nGive Thanks!\nHeather", "Three meaningful moments with a little story behind each."],
    [28, "Day 28: The ordinary things keeping us going", "Psalm 104", "Today, notice the gifts that sustain daily life.", "Good morning.\n\nToday's psalm pays attention to a world full of life, provision, and rhythms of work and rest.\n\nConsider how much supports an ordinary day. Let your thank-yous become specific.\n\nGive Thanks!\nHeather", "Something that feeds you, something that helps you work, and something that helps you rest."],
    [29, "Day 29: Who helped you learn gratitude?", "Psalm 105", "Remember the goodness passed down to you.", "Good morning.\n\nRemembering and telling are woven through this psalm. Gratitude can be something we receive from others and pass along.\n\nThink of a story, tradition, or example that taught you to notice goodness.\n\nGive Thanks!\nHeather", "A meaningful tradition, a story worth keeping, and a person whose example stays with you."],
    [30, "Day 30: Ninety reasons worth keeping", "Psalm 150", "Finish your list—and make a place for it.", "Good morning.\n\nToday's psalm closes the book with praise. Today, you close this challenge with a record of the gifts you've noticed.\n\nIf you wrote three things each day, you now have 90. If your list is shorter, it still holds something worth keeping.\n\nDate your list and save it. Read a few favorites aloud with someone you love.\n\nGive Thanks!\nHeather", "A gift from this month, something this practice helped you notice, and a blessing you want to carry forward."],
  ];

  const PSALMS150 = [
    [1, "Day 1: Start where you are", "Psalms 1-5", "Five psalms, three thank-yous, one simple beginning.", "Good morning.\n\nYour journey begins with wisdom, struggle, prayer, and trust. The Psalms make room for real life from the very first pages.\n\nRead all five together or spread them throughout your day. Then begin your gratitude list.\n\nGive Thanks!\nHeather", "Something that grounds you, someone who supports you, and a small gift from today."],
    [2, "Day 2: Bring your whole heart", "Psalms 6-10", "Wonder and worry can belong in the same prayer.", "Good morning.\n\nToday's readings move between distress, wonder, praise, and hard questions. You don't need to settle every feeling before giving thanks.\n\nNotice which psalm sounds most like your life today.\n\nGive Thanks!\nHeather", "Beauty you noticed, kindness you received, and something that brought comfort."],
    [3, "Day 3: Thankful while you're still waiting", "Psalms 11-15", "Your unfinished prayers have a place here.", "Good morning.\n\n\"How long?\" belongs in the language of faith. These psalms give us words for waiting and longing for things to be made right.\n\nLet your gratitude be honest and specific today.\n\nGive Thanks!\nHeather", "Someone you can trust, a word that steadied you, and a good thing present in the waiting."],
    [4, "Day 4: Look up for a moment", "Psalms 16-20", "Let today's reading draw your attention outward.", "Good morning.\n\nThese psalms include refuge, rescue, creation, and prayer for help. Psalm 19 invites you to notice what the heavens declare.\n\nTake a brief pause outdoors or by a window before writing today's list.\n\nGive Thanks!\nHeather", "Something beautiful, something dependable, and help you've received."],
    [5, "Day 5: Gratitude in the valley", "Psalms 21-25", "You can give thanks without pretending the road is easy.", "Good morning.\n\nToday's readings include deep anguish and the shepherd's care. Both belong in the Psalms; both may belong in your story.\n\nAs you read, notice words you can carry into your own prayers.\n\nGive Thanks!\nHeather", "Care you've received, a place of rest, and guidance for a next step."],
    [6, "Day 6: Remember a lighter moment", "Psalms 26-30", "Make room for the joy you've known.", "Good morning.\n\nToday's psalms include seeking God, asking for help, and celebrating relief.\n\nThink back to a moment when tension eased or joy returned. Write down enough detail to remember it later.\n\nGive Thanks!\nHeather", "A burden lightened, a prayer you could speak, and a moment that made you smile."],
    [7, "Day 7: A week of noticing", "Psalms 31-35", "Pause and read what you've already written.", "Good morning.\n\nRefuge, forgiveness, praise, and trouble all appear in today's readings. Gratitude grows within this full, complicated life.\n\nYou've reached your first week. Look back at your list and notice the people and gifts that keep appearing.\n\nGive Thanks!\nHeather", "A fresh start, a kindness, and a source of encouragement."],
    [8, "Day 8: The good that takes time", "Psalms 36-40", "Notice what has grown slowly.", "Good morning.\n\nToday's readings invite trust and patience while giving voice to weakness and need. Psalm 40 remembers waiting for help.\n\nConsider something good in your life that developed gradually.\n\nGive Thanks!\nHeather", "Someone patient, something you've learned over time, and support you received along the way."],
    [9, "Day 9: When your heart needs a reminder", "Psalms 41-45", "Let remembering become part of your prayer.", "Good morning.\n\nThese psalms include longing, sorrow, communal grief, and celebration. In Psalms 42-43, the speaker repeatedly turns a troubled heart toward hope.\n\nToday, remember goodness you can name without dismissing what feels hard.\n\nGive Thanks!\nHeather", "A comforting memory, a present kindness, and something that helps you hope."],
    [10, "Day 10: A quiet place in a busy month", "Psalms 46-50", "Take one unhurried breath before you begin.", "Good morning.\n\nToday's readings speak of refuge, worship, mortality, and thanksgiving. They invite us to consider what deserves our trust and attention.\n\nFind a quiet moment—even a brief one—to read and respond.\n\nGive Thanks!\nHeather", "A place to pause, something of lasting value, and an everyday provision."],
    [11, "Day 11: Thankful for another beginning", "Psalms 51-55", "Mercy gives us something worth remembering.", "Good morning.\n\nRepentance, betrayal, danger, and pleas for help run through these psalms. Psalm 51 offers language for an honest return to God.\n\nThink of the patience and mercy that have made new beginnings possible in your life.\n\nGive Thanks!\nHeather", "Forgiveness received, a lesson learned, and someone who has been patient with you."],
    [12, "Day 12: A thank-you for steady support", "Psalms 56-60", "Remember what helped when you felt afraid.", "Good morning.\n\nThese are prayers from places of pressure and conflict. Their trust does not depend on ignoring danger.\n\nYou may not share every circumstance, but you may recognize the need for help.\n\nGive Thanks!\nHeather", "Someone who reassured you, practical help you received, and a moment of courage."],
    [13, "Day 13: What restores you?", "Psalms 61-65", "Notice where you've found rest and nourishment.", "Good morning.\n\nToday's readings move through refuge, thirst for God, protection, and the abundance of a watered earth.\n\nPay attention to what restores you when you feel worn down.\n\nGive Thanks!\nHeather", "Something that refreshes you, something that nourishes you, and somewhere you can rest."],
    [14, "Day 14: Remember—and reach outward", "Psalms 66-70", "Gratitude can help us notice other people's needs.", "Good morning.\n\nPraise and pleas for rescue sit close together today. Psalm 67 looks outward, asking that God's ways become known among the nations.\n\nAs you give thanks, remember goodness that reaches beyond your own household.\n\nGive Thanks!\nHeather", "Someone serving others, a shared resource, and a kindness that crossed a boundary."],
    [15, "Day 15: Halfway through, with more to notice", "Psalms 71-75", "Your list is becoming a record of this season.", "Good morning.\n\nThese psalms wrestle with aging, justice, envy, and loss. They invite a longer view of faithfulness.\n\nYou're halfway through the month. Read a few earlier gratitude entries before adding today's three.\n\nGive Thanks!\nHeather", "Support across the years, wisdom from someone else, and a gift you might otherwise have forgotten."],
    [16, "Day 16: Borrow a little courage from memory", "Psalms 76-80", "Look back at what helped carry you.", "Good morning.\n\nRemembering plays an important role in these readings, especially when the present is painful or uncertain.\n\nToday, think about the stories that remind you help and goodness have been real in your life.\n\nGive Thanks!\nHeather", "A remembered kindness, a story that strengthens you, and someone who helped you through."],
    [17, "Day 17: Thankful for a place to belong", "Psalms 81-85", "Remember where you've been welcomed.", "Good morning.\n\nToday's readings include calls to listen, cries for justice, longing for God's dwelling, and prayer for restoration.\n\nPsalm 84 gives particular voice to the desire to be near God.\n\nGive Thanks!\nHeather", "A welcoming place, a person who makes room for you, and a moment of peace."],
    [18, "Day 18: When the reading feels heavy", "Psalms 86-90", "You don't have to force a cheerful ending.", "Good morning.\n\nSome of today's words are difficult. Psalm 88 ends in darkness; Psalm 90 reflects on life's brevity.\n\nLet these prayers make room for honesty. Your gratitude can be small and quiet today.\n\nGive Thanks!\nHeather", "A gentle comfort, someone safe to turn to, and one moment you're glad you had."],
    [19, "Day 19: Begin with this morning", "Psalms 91-95", "Give an ordinary part of the day your attention.", "Good morning.\n\nThese readings turn our attention toward refuge, praise, justice, and worship. Psalm 92 connects thanksgiving with the rhythms of morning and night.\n\nTry noticing one gift at the beginning, middle, and end of your day.\n\nGive Thanks!\nHeather", "A morning gift, an afternoon kindness, and an evening comfort."],
    [20, "Day 20: Let yourself celebrate", "Psalms 96-100", "There's plenty of room for joy today.", "Good morning.\n\nToday's readings overflow with invitations to sing and give thanks. Creation itself joins the celebration.\n\nLet your list include delight: music, laughter, good news, or a simple pleasure you love.\n\nGive Thanks!\nHeather", "Something joyful, something beautiful, and something worth celebrating with another person."],
    [21, "Day 21: Remember the gifts you live on", "Psalms 101-105", "Familiar blessings still deserve a place on your list.", "Good morning.\n\nToday's readings include personal commitments, suffering, mercy, creation, and remembered history.\n\nPsalms 103-105 offer many reasons to pause and give thanks. Notice which ones connect with your own life.\n\nGive Thanks!\nHeather", "Care for your daily needs, mercy you've received, and a memory of help."],
    [22, "Day 22: Your story can hold a thank-you", "Psalms 106-110", "Remember a turning point.", "Good morning.\n\nThese psalms include failure, rescue, praise, and fierce conflict. Psalm 107 gathers several stories of people crying out and receiving help.\n\nThink of a moment when your own circumstances changed or someone helped you move forward.\n\nGive Thanks!\nHeather", "Help in difficulty, an unexpected kindness, and a turning point you're grateful for."],
    [23, "Day 23: Small details, lasting gratitude", "Psalms 111-115", "Give today's thank-yous a little more detail.", "Good morning.\n\nToday's readings celebrate God's works, compassion, deliverance, and faithfulness.\n\nMake your gratitude entries specific enough to become memories. Instead of \"my friend,\" write what your friend did and why it mattered.\n\nGive Thanks!\nHeather", "A thoughtful action, an everyday provision, and something that inspired awe."],
    [24, "Day 24: Give today's longer reading some room", "Psalms 116-120", "Psalm 119 makes this a good day to read in portions.", "Good morning.\n\nToday includes Psalm 119, the longest psalm. Consider splitting the reading between morning, midday, and evening, or listening to it.\n\nNotice the repeated desire for guidance, understanding, and help.\n\nGive Thanks!\nHeather", "Wise guidance, something you're learning, and words that have encouraged you."],
    [25, "Day 25: Gratitude for the road you've traveled", "Psalms 121-125", "Remember who helped you along the way.", "Good morning.\n\nThese short Songs of Ascents include prayers for help, peace, mercy, and protection.\n\nThink about a journey in your own life—a literal trip or a season of change—and the care you received along it.\n\nGive Thanks!\nHeather", "A companion, help along the way, and a place that welcomed you."],
    [26, "Day 26: What you would bring to the table", "Psalms 126-130", "Choose a gratitude story worth sharing.", "Good morning.\n\nToday's psalms make room for joy, work, family, hardship, and waiting. These are also the things we often carry into gatherings.\n\nChoose one entry from your list to share with someone. Add the story behind it.\n\nGive Thanks!\nHeather", "A shared joy, someone you cherish, and a hope that sustains you."],
    [27, "Day 27: A quieter kind of gratitude", "Psalms 131-135", "Today's thanks can be simple and unhurried.", "Good morning.\n\nPsalm 131 offers an image of a quieted soul. The readings that follow include worship, unity, and remembrance.\n\nBefore writing, take a moment to settle. Which good things become easier to notice when you slow down?\n\nGive Thanks!\nHeather", "A peaceful moment, a connection with someone, and a familiar comfort."],
    [28, "Day 28: Bring both joy and sorrow", "Psalms 136-140", "The Psalms leave room for your whole experience.", "Good morning.\n\nToday places enduring love beside the grief and anger of exile, thanksgiving beside danger.\n\nIf a passage unsettles you, you can acknowledge that in prayer. Let your gratitude be equally honest.\n\nGive Thanks!\nHeather", "A kindness that has lasted, someone who knows you well, and comfort during a hard time."],
    [29, "Day 29: Who helped you keep going?", "Psalms 141-145", "Remember the support behind your next step.", "Good morning.\n\nThese readings move through pleas for protection and guidance toward the generous praise of Psalm 145.\n\nAs the challenge nears its end, remember the people and provisions that have supported you this month.\n\nGive Thanks!\nHeather", "Help you received, encouragement you needed, and goodness you want to pass along."],
    [30, "Day 30: All 150—and a list worth keeping", "Psalms 146-150", "Finish with praise, then save what you've gathered.", "Good morning.\n\nThe book ends with a chorus of praise. You've traveled through joy, anger, grief, confession, hope, and thanksgiving.\n\nIf you wrote three gratitudes each day, you now have 90. However many you recorded, take time to read them.\n\nDate your list and keep it somewhere meaningful. Choose a few entries to read aloud with someone you love.\n\nGive Thanks!\nHeather", "Something this journey helped you notice, a gift from this month, and a person you'd like to thank."],
  ];

  let done = 0;
  for (const [plan, rows] of [["thanks", THANKS], ["psalms-150", PSALMS150]]) {
    for (const [day, subject, reading, title, body, practice] of rows) {
      try {
        const r = await env.DB.prepare(
          "UPDATE challenge_emails SET subject = ?, reading = ?, title = ?, body = ?, practice = ?, updated_at = datetime('now') WHERE plan = ? AND day = ?"
        ).bind(subject, reading, title, body, practice, plan, day).run();
        if (r.meta && r.meta.changes > 0) done++;
      } catch (e) {}
    }
  }

  await diagPut(env, "give thanks email update", "updated " + done + "/60 rows");
  console.log("Give Thanks email update: " + done + "/60 rows updated");
}

// One-time, 28 September 2026: send Beth Matteson a corrected welcome email
// confirming her Proverbs track is now "Your Table" (solo questions), not family.
// She messaged Heather to opt out after getting the wrong welcome email.
async function sendBethCorrectedEmailOnce(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_beth_corrected_email_2026_09_28__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const email = "stylewithbeth@gmail.com";
  const secret = env.NOTIFY_SECRET || "";
  const unsubToken = secret ? await hmacHex(secret, email) : "";
  const unsubUrl = unsubToken ? `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}` : "";

  const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;">HeatherLynWilson.com</span>
</td></tr>
<tr><td style="padding:36px 32px 28px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">Beth, you are on the right track now.</h1>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">I am sorry about the confusion. There was a glitch on my end that put you on the family track when you signed up for the individual one. That is fixed. Starting October 1st, your daily emails will have questions written for someone reading on their own, not for families with kids at home.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Please don't opt out. Proverbs is worth a month of your mornings.</p>
<p style="margin:0;font-size:16px;color:#4b5563;line-height:1.7;font-family:Georgia,serif;font-style:italic;">Heather</p>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you signed up for Around the Table at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe</a>` : ""}
</p></td></tr>
</table></td></tr></table>
</body></html>`;

  let note;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
        to: [{ email, name: "Beth" }],
        subject: "Beth, you are on the right track now.",
        htmlContent: html,
      }),
    });
    note = r.ok ? "sent to Beth" : "failed HTTP " + r.status;
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs beth corrected", note);
  console.log("Proverbs Beth corrected email: " + note);
}

// One-time, 30 September 2026: put Beth Matteson on the Around the Table
// "your-table" (solo) track. The 28 September task emailed her that this was
// fixed, but nothing in the code ever changed her row, and on the eve of
// launch she wrote back that it was still coming as a family thing. The
// UPDATE is a no-op if her row is already your-table. The diag note is a
// count only, no name or address, because /api/diag is public.
async function setBethYourTableOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_beth_your_table_2026_09_30__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  const email = "stylewithbeth@gmail.com";
  let note;
  try {
    const before = await env.DB.prepare(
      "SELECT track FROM challenge_signups WHERE LOWER(email) = ? AND challenge = 'october-proverbs-2026'"
    ).bind(email).first();
    const r = await env.DB.prepare(
      "UPDATE challenge_signups SET track = 'your-table' WHERE LOWER(email) = ? AND challenge = 'october-proverbs-2026'"
    ).bind(email).run();
    note = !before ? "no signup row found" :
      ("was " + (before.track || "(empty)") + ", rows updated " + ((r.meta && r.meta.changes) || 0));
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs solo track fix", note);
  console.log("Proverbs solo track fix: " + note);
}

// One-time, 1 October 2026: put the Around the Table Your Table content into
// challenge_emails as plans "proverbs-solo" (31 days) and "proverbs-solo-drip"
// (lead-up emails), copied from challenge/email-seed.json, so Heather can edit
// it in /admin-emails.html. Only adds rows that are missing; never overwrites.
// Counts only in the diag.
async function seedProverbsSoloOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__seed_proverbs_solo_2026_10_01__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  let note;
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS challenge_emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT, plan TEXT NOT NULL, day INTEGER NOT NULL,
      subject TEXT DEFAULT '', reading TEXT DEFAULT '', title TEXT DEFAULT '', focus TEXT DEFAULT '',
      verse_ref TEXT DEFAULT '', beatitude INTEGER, hide_pct INTEGER, prayer_focus TEXT DEFAULT '',
      prayer_verse TEXT DEFAULT '', practice TEXT DEFAULT '', body TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now')), UNIQUE(plan, day))`).run();
    const seed = await fetchJsonSafe(SITE + "/challenge/email-seed.json");
    // If the site has not deployed the new seed file yet, undo the marker so
    // the next tick tries again instead of marking this done with nothing.
    if (!seed || !seed["proverbs-solo"] || !seed["proverbs-solo-drip"]) {
      await env.DB.prepare("DELETE FROM apology_log WHERE email = '__seed_proverbs_solo_2026_10_01__'").run();
      await diagPut(env, "proverbs solo seed", "waiting: seed file on the site does not have the new plans yet");
      return;
    }
    const out = [];
    for (const plan of ["proverbs-solo", "proverbs-solo-drip"]) {
      let added = 0, kept = 0;
      for (const row of (seed[plan] || [])) {
        const have = await env.DB.prepare("SELECT 1 AS x FROM challenge_emails WHERE plan = ? AND day = ?").bind(plan, row.day).first();
        if (have) { kept++; continue; }
        await env.DB.prepare(
          "INSERT INTO challenge_emails (plan, day, subject, reading, title, focus, prayer_focus, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(plan, row.day, row.subject || "", row.reading || "", row.title || "", row.focus || "", row.prayer_focus || "", row.body || "").run();
        added++;
      }
      out.push(plan + ": added " + added + ", already there " + kept);
    }
    note = out.join(" | ");
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs solo seed", note);
}

// Around the Table voice pass (October 1 2026): contractions where Heather
// would use them, and the little-ones verses in every family email. Writes
// one field at a time and only when it still holds the old wording, so an
// edit Heather made in the editor is never replaced. Counts only in diag.
async function proverbsVoiceOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_voice_2026_10_01__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  const ALLOWED = ["subject", "title", "focus", "prayer_focus", "prayer_verse", "practice", "body"];
  let note;
  try {
    let done = 0, already = 0, edited = 0;
    for (const [plan, day, field, oldText, newText] of PROVERBS_VOICE_EDITS) {
      if (!ALLOWED.includes(field)) continue;
      const r = await env.DB.prepare(
        `UPDATE challenge_emails SET ${field} = ?, updated_at = datetime('now') WHERE plan = ? AND day = ? AND ${field} = ?`
      ).bind(newText, plan, day, oldText).run();
      if (r.meta && r.meta.changes > 0) { done++; continue; }
      const cur = await env.DB.prepare(`SELECT ${field} AS v FROM challenge_emails WHERE plan = ? AND day = ?`).bind(plan, day).first();
      if (cur && cur.v === newText) already++; else edited++;
    }
    let littles = 0;
    for (const [day, ref] of PROVERBS_LITTLES) {
      const r = await env.DB.prepare(
        "UPDATE challenge_emails SET verse_ref = ?, updated_at = datetime('now') WHERE plan = 'proverbs' AND day = ? AND (verse_ref IS NULL OR TRIM(verse_ref) = '')"
      ).bind(ref, day).run();
      if (r.meta && r.meta.changes > 0) littles++;
    }
    note = "of " + PROVERBS_VOICE_EDITS.length + " wording edits: " + done + " applied, " + already + " already done, " + edited + " skipped because the text had been changed | little-ones verses filled: " + littles + " of 31";
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs voice", note);
}

// Why did 48 of 49 Around the Table readers get Day 1 on October 1 2026?
// Counts only, no names or addresses, because /api/diag is public.
async function proverbsDay1AuditOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_day1_audit_2026_10_01__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  let note;
  try {
    const q = await env.DB.prepare(
      "SELECT name, email, track, personal_start_date FROM challenge_signups WHERE challenge = 'october-proverbs-2026'"
    ).all();
    const rows = dedupeByEmail(q.results || [], await loadBlockedEmails(env));
    const optouts = await loadEmailOptouts(env);
    let later = 0, earlier = 0, today = 0, nullStart = 0, stopped = 0, logged = 0, todayNotLogged = 0;
    for (const r of rows) {
      const sd = r.personal_start_date || "";
      if (!sd) nullStart++;
      else if (sd > "2026-10-01") later++;
      else if (sd < "2026-10-01") earlier++;
      else today++;
      if (challengeEmailStopped(optouts, r.email, "october-proverbs-2026")) stopped++;
      const has = await env.DB.prepare("SELECT 1 AS x FROM challenge_send_log WHERE k = ?")
        .bind("october-proverbs-2026|" + r.email + "|2026-10-01").first();
      if (has) logged++;
      else if (sd === "2026-10-01" || !sd) todayNotLogged++;
    }
    note = "readers " + rows.length + " (raw rows " + (q.results || []).length + ") | start Oct 1: " + today +
      ", later: " + later + ", earlier: " + earlier + ", none: " + nullStart +
      " | emails stopped: " + stopped + " | Day 1 send logged: " + logged + ", starting today but not logged: " + todayNotLogged;
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs day1 audit", note);
}

// Heather did not see her own Around the Table email (October 1 2026). Her
// three addresses are labeled, never printed, because /api/diag is public.
async function heatherSignupCheckOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__heather_signup_check_2026_10_01__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  const ADDRS = [["gmail", "brieyasmom@gmail.com"], ["heatherlynwilson", "heather@heatherlynwilson.com"], ["givesendgo", "heather@givesendgo.com"]];
  try {
    const blocked = await loadBlockedEmails(env);
    for (const [label, addr] of ADDRS) {
      const rows = (await env.DB.prepare(
        "SELECT track, personal_start_date, created_at FROM challenge_signups WHERE LOWER(TRIM(email)) = ? AND challenge = 'october-proverbs-2026'"
      ).bind(addr).all()).results || [];
      let pair = null, glob = null;
      try { pair = await env.DB.prepare("SELECT created_at FROM challenge_email_optouts WHERE LOWER(email) = ? AND challenge = 'october-proverbs-2026'").bind(addr).first(); } catch (e) {}
      try { glob = await env.DB.prepare("SELECT challenge_optout, updated_at FROM email_prefs WHERE LOWER(email) = ?").bind(addr).first(); } catch (e) {}
      let mine = null;
      try { mine = await env.DB.prepare("SELECT sent_at FROM challenge_send_log WHERE LOWER(k) = ?").bind("october-proverbs-2026|" + addr + "|2026-10-01").first(); } catch (e) {}
      await diagPut(env, "heather signup check " + label, "signups " + rows.length +
        (rows[0] ? " (track " + rows[0].track + ", start " + rows[0].personal_start_date + ", signed up " + rows[0].created_at + ")" : "") +
        ", ATT emails off " + (pair ? "yes since " + pair.created_at : "no") +
        ", all challenge emails off " + (glob && glob.challenge_optout ? "yes" : "no") +
        ", Brevo blocked " + (blocked.has(addr) ? "yes" : "no") +
        ", Day 1 sent " + (mine ? mine.sent_at : "no"));
    }
  } catch (e) {
    await diagPut(env, "heather signup check", "exception: " + String(e.message || e).slice(0, 100));
  }
}

// ─── Built to Shine preorder announcement (Heather's copy, Sept 30 2026) ────
// One email to everyone on a challenge or the blog/book list (the Built to
// Shine list included), one per address, minus anyone who unsubscribed from
// anything or is on Brevo's block list, and minus the launch team.
//
// BTS_TEST_TO gets one test copy on the next tick. The real send does nothing
// until BTS_SEND_AT is set to a time and deployed. It then sends up to
// BTS_BATCH per cron tick, logging each address in bts_announce_log first, so
// it resumes where it left off and can never send anyone two.
const BTS_SEND_AT = "";   // Sent Sept 30 2026 from 4:05pm ET: 816 of 822 delivered to Brevo, 6 failed. Off again so new signups do not get it. Empty = real send off.
const BTS_BATCH = 250;
const BTS_TEST_TO = ["heather@heatherlynwilson.com", "heather@givesendgo.com"];

function btsAnnouncementHtml(unsubUrl) {
  const preorder = SITE + "/preorder?s=email";
  const p = (t) => `<p style="margin:0 0 18px;font-size:16px;line-height:1.7;color:#1f2937;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;">${t}</p>`;
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#faf6ef;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">The Kindle preorder is live today, and preorders matter!</div>
<table width="100%" cellpadding="0" cellspacing="0" style="background:#faf6ef;padding:36px 0;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:6px;">
<tr><td style="padding:40px 40px 8px;" align="center">
<img src="${SITE}/images/built-to-shine-cover-email.jpg" width="200" alt="Built to Shine by Heather Lyn Wilson" style="display:block;width:200px;max-width:60%;height:auto;border:0;">
</td></tr>
<tr><td style="padding:24px 40px 0;" align="center">
<div style="width:48px;height:2px;background:#c8a365;margin:0 auto 20px;"></div>
<h1 style="margin:0 0 24px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.25;font-weight:normal;color:#1B2F4A;">My book is coming October 15</h1>
</td></tr>
<tr><td style="padding:0 40px;">
${p("Hi friend,")}
${p("I have news I've been waiting to share with you. My book, <strong>Built to Shine</strong>, releases October 15, and the Kindle preorder is live today.")}
${p("I wrote it for women leading with faith in the business world. It walks through ten lies we quietly believe (about permission, scarcity, likability, balance, and more) and replaces each one with truth from God's Word.")}
${p("Here's why I'm telling you now: preorders matter more than almost anything for a new book. They tell Amazon this book is worth noticing, and they put it in front of women who need it. If you'd grab a preorder, I'd be so grateful.")}
</td></tr>
<tr><td style="padding:8px 40px 28px;" align="center">
<a href="${preorder}" style="display:inline-block;padding:16px 34px;background:#1B2F4A;color:#ffffff;text-decoration:none;border-radius:4px;font-size:16px;font-weight:600;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;">Preorder the Kindle edition</a>
</td></tr>
<tr><td style="padding:0 40px;">
${p("One more thing. When the book releases on October 15, an Amazon review from you would mean the world. Even a sentence or two will help with getting the book seen.")}
${p("Thank you for being part of this community. I don't take it for granted.")}
<p style="margin:0 0 4px;font-size:16px;line-height:1.7;color:#1f2937;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;">Blessings,</p>
<p style="margin:0 0 28px;font-size:20px;color:#1B2F4A;font-family:Georgia,'Times New Roman',serif;">Heather</p>
<div style="height:1px;background:#c8a365;opacity:0.5;margin:0 0 20px;"></div>
<p style="margin:0 0 32px;font-size:14px;line-height:1.7;color:#4b5563;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;"><strong>P.S.</strong> I'm booking speaking engagements for churches, women's groups, and retreats. If your church or group might be a fit, just reply to this email and I'll connect you with Harmony, my booking coordinator.</p>
</td></tr>
</table>
<p style="margin:20px 24px 0;font-size:12px;line-height:1.6;color:#6b7280;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;text-align:center;">You are getting this because you joined one of my Bible challenges or my email list at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe or choose which emails you get</a>` : ""}</p>
</td></tr></table>
</body></html>`;
}

async function btsSendOne(env, email, unsubUrl) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
      replyTo: { email: "heather@heatherlynwilson.com", name: "Heather Lyn Wilson" },
      to: [{ email }],
      subject: "I wrote a book for you",
      htmlContent: btsAnnouncementHtml(unsubUrl),
    }),
  });
  return res.ok;
}

// The launch team Heather listed on Sept 30 2026, stored as fingerprints
// (first 24 hex of SHA-256 of "bts-lt:" + address) so the addresses are not
// in the code. Anyone in the launch_team table is left out as well.
const BTS_LAUNCH_TEAM_FP = new Set([
  "3a3269b508d1d65668de9c2f",
  "529df815f6807aa0a09ddcc3",
  "d9200637f37bbed688a4995b",
  "1e2718e756397c0a15f888bf",
  "82dca3e8a2855a4e736bf4d9",
  "c9e34c7c1f1c6ba977fd7744",
  "5bdbbb64800c4943605c4673",
  "71ec87d1b74218508bae34de",
  "07b7290958ce6a4c8c50f9fa",
  "413ede7dd5b5d7827140539b",
  "6c3c39f31309c8900730e4f8",
  "3e7ece75b865051d95646df8",
  "68b6b39645ff6dfb4e627aa4",
  "4c10e7cec420845428a3048b",
  "73feb011528c71529c1005ea",
  "3ba4dd655e13b3d8f2ebb487",
  "14939a27be5cfba0e99685ee",
  "50c78969453c8580a8f6d4fa",
  "4659d50f5ede2364581f21c1",
  "ee1f793aed87d19c0fa56f45",
  "36e941b6a0e07ec6edde00c7",
  "50f265d9eeb76ac9cf780a37",
  "4de107d9c6e5acc6eeb8fed5",
  "9d9eefcca141aa42b9149236",
  "701ce7c21344f6e5e32ccc51",
  "0fee5680a4cda216d6f76be6",
  "c82e5370dc9a6bed2b19b45f",
  "bde76bfcfcf3bb7bdfa549b5",
  "104f0a3420513235bbd20d84",
  "6996bb7fc918536209339f8b",
  "0270dadf2aa2bd97af6b7b42",
  "0b6915b5920891d89e7ceb93",
  "5ac59f9cacc7f045fd2e8386",
  "08105b29a96d267cbda0afba",
  "97770c12220e507c4d385774",
  "fb1216ffdbcd659cc7c8e3b7",
  "4f7036af0be43a584396050b"
]);

async function btsFingerprint(email) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bts-lt:" + email));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

// Everyone the announcement goes to. Shared by the count and the send.
// Challenge signups and the blog/book list (Built to Shine list included),
// minus unsubscribes, Brevo's block list and the launch team.
async function btsRecipients(env) {
  const norm = (e) => String(e || "").trim().toLowerCase();
  const rows = async (sql) => { try { return (await env.DB.prepare(sql).all()).results || []; } catch (e) { return []; } };
  const challenge = (await rows("SELECT email FROM challenge_signups")).map(r => norm(r.email));
  const subsAll = await rows("SELECT email, unsubscribed_at FROM subscribers");
  const subsActive = subsAll.filter(r => !r.unsubscribed_at).map(r => norm(r.email));
  const blocked = new Set([
    ...subsAll.filter(r => r.unsubscribed_at).map(r => norm(r.email)),
    ...(await rows("SELECT email FROM email_prefs WHERE challenge_optout = 1")).map(r => norm(r.email)),
    ...(await rows("SELECT email FROM challenge_email_optouts")).map(r => norm(r.email)),
    ...(await loadBlockedEmails(env)),
  ]);
  const launchTable = new Set((await rows("SELECT email FROM launch_team")).map(r => norm(r.email)));
  const everyone = [...new Set([...challenge, ...subsActive])].filter(e => e && e.includes("@") && !blocked.has(e));
  const list = [];
  let launchOut = 0;
  for (const e of everyone) {
    if (launchTable.has(e) || BTS_LAUNCH_TEAM_FP.has(await btsFingerprint(e))) { launchOut++; continue; }
    list.push(e);
  }
  return { list, launchOut };
}

async function btsAnnouncementTick(env) {
  if (!env.DB || !env.BREVO_API_KEY) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const secret = env.NOTIFY_SECRET || "challenge-secret";
  const unsubFor = async (email) => `${SITE}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${await hmacHex(secret, email)}`;

  // 1. Test copy to Heather, once, plus the final count so she sees both.
  const t = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES ('__bts_announce_test2_2026_09_30__')").run();
  if (t.meta && t.meta.changes === 1) {
    let ok = 0;
    for (const to of BTS_TEST_TO) { try { if (await btsSendOne(env, to, await unsubFor(to))) ok++; } catch (e) {} }
    let n = "?", x = "?";
    try { const r = await btsRecipients(env); n = r.list.length; x = r.launchOut; } catch (e) {}
    await diagPut(env, "bts announcement test", "test sent " + ok + "/" + BTS_TEST_TO.length + "; real send would go to " + n + " (launch team left out: " + x + ")");
  }

  // Recount once after Heather's Sept 30 change: Built to Shine list in,
  // launch team out.
  const rc = await env.DB.prepare("INSERT OR IGNORE INTO apology_log (email) VALUES ('__bts_announce_recount_2026_09_30__')").run();
  if (rc.meta && rc.meta.changes === 1) {
    try {
      const r = await btsRecipients(env);
      await diagPut(env, "bts announcement recount", "real send would go to " + r.list.length + " (launch team left out: " + r.launchOut + ")");
    } catch (e) { await diagPut(env, "bts announcement recount", "exception: " + String(e.message || e).slice(0, 120)); }
  }

  // 2. The real send, only once Heather has picked the time.
  if (!BTS_SEND_AT || Date.now() < Date.parse(BTS_SEND_AT)) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS bts_announce_log (email TEXT PRIMARY KEY, ok INTEGER, at TEXT DEFAULT (datetime('now')))").run();
  const done = await env.DB.prepare("SELECT email FROM bts_announce_log").all();
  const already = new Set((done.results || []).map(r => r.email));
  const { list } = await btsRecipients(env);
  const todo = list.filter(e => !already.has(e)).slice(0, BTS_BATCH);
  let sent = 0, failed = 0;
  const progress = async (label) => {
    const tot = await env.DB.prepare("SELECT SUM(ok) AS good, COUNT(*) AS n FROM bts_announce_log").first();
    await diagPut(env, "bts announcement progress", label + " " + new Date().toISOString().slice(11, 19) +
      " | this tick sent " + sent + ", failed " + failed + " | total sent " + ((tot && tot.good) || 0) +
      " of " + list.length + ", logged " + ((tot && tot.n) || 0));
  };
  await progress("tick start, " + todo.length + " to send");
  for (const email of todo) {
    // Claim the address first; if another tick got it, skip.
    const c = await env.DB.prepare("INSERT OR IGNORE INTO bts_announce_log (email, ok) VALUES (?, 0)").bind(email).run();
    if (!c.meta || c.meta.changes === 0) continue;
    let ok = false;
    try { ok = await btsSendOne(env, email, await unsubFor(email)); } catch (e) {}
    await env.DB.prepare("UPDATE bts_announce_log SET ok = ? WHERE email = ?").bind(ok ? 1 : 0, email).run();
    if (ok) sent++; else failed++;
    if ((sent + failed) % 25 === 0) await progress("sending");
  }
  if (todo.length) {
    const tot = await env.DB.prepare("SELECT SUM(ok) AS good, COUNT(*) AS n FROM bts_announce_log").first();
    await diagPut(env, "bts announcement send", "this tick sent " + sent + ", failed " + failed +
      " | total sent " + ((tot && tot.good) || 0) + " of " + list.length + ", failed total " + (((tot && tot.n) || 0) - ((tot && tot.good) || 0)));
  }
}

// One-time, 30 September 2026, read only: who a Built to Shine announcement
// would reach. Everyone who ever joined a challenge or the blog/book list,
// one per address, minus anyone who unsubscribed from anything: the blog
// (subscribers.unsubscribed_at), all challenge emails (email_prefs), any
// single challenge (challenge_email_optouts), or Brevo's own block list
// (unsubscribes from an email link, hard bounces, spam reports). Counts
// only, because /api/diag is public. Nothing is sent.
async function countBookAnnouncementOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__bts_announce_count_2026_09_30__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  const norm = (e) => String(e || "").trim().toLowerCase();
  const rows = async (sql) => { try { return (await env.DB.prepare(sql).all()).results || []; } catch (e) { return []; } };
  let note;
  try {
    const challenge = new Set((await rows("SELECT email FROM challenge_signups")).map(r => norm(r.email)).filter(Boolean));
    const subsAll = await rows("SELECT email, unsubscribed_at FROM subscribers");
    const subsActive = new Set(subsAll.filter(r => !r.unsubscribed_at).map(r => norm(r.email)).filter(Boolean));
    const launch = new Set((await rows("SELECT email FROM launch_team")).map(r => norm(r.email)).filter(Boolean));
    const out = {
      blog: new Set(subsAll.filter(r => r.unsubscribed_at).map(r => norm(r.email))),
      allChallenges: new Set((await rows("SELECT email FROM email_prefs WHERE challenge_optout = 1")).map(r => norm(r.email))),
      oneChallenge: new Set((await rows("SELECT email FROM challenge_email_optouts")).map(r => norm(r.email))),
      brevo: await loadBlockedEmails(env),
    };
    const everyone = new Set([...challenge, ...subsActive, ...launch]);
    const blocked = new Set([...out.blog, ...out.allChallenges, ...out.oneChallenge, ...out.brevo]);
    const reach = [...everyone].filter(e => e.includes("@") && !blocked.has(e));
    const cnt = (s) => [...everyone].filter(e => s.has(e)).length;
    note = "would send to " + reach.length +
      " | unique before removals " + everyone.size +
      " (challenge " + challenge.size + ", blog/book " + subsActive.size + ", launch team " + launch.size + ")" +
      " | removed: blog unsub " + cnt(out.blog) +
      ", all challenges off " + cnt(out.allChallenges) +
      ", one challenge off " + cnt(out.oneChallenge) +
      ", Brevo blocked " + cnt(out.brevo) + " (list " + out.brevo.size + ")";
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "bts announcement count", note);
  console.log("BTS announcement count: " + note);
}

// One-time, 30 September 2026, read only: how many Around the Table readers
// could still be on the wrong track. Until the 28 September fix
// (commit f9098d2, 12:11 UTC) the signup API stored everyone as family, so a
// family row from before then may be someone who picked Your Table. The
// database cannot tell which. Counts only, because /api/diag is public.
async function countProverbsTracksOnce(env) {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_track_count_2026_09_30__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;
  let note;
  try {
    const r = await env.DB.prepare(
      "SELECT " +
      "SUM(CASE WHEN track = 'family' AND created_at < '2026-09-28 12:11:00' THEN 1 ELSE 0 END) AS fam_before, " +
      "SUM(CASE WHEN track = 'family' AND created_at >= '2026-09-28 12:11:00' THEN 1 ELSE 0 END) AS fam_after, " +
      "SUM(CASE WHEN track = 'your-table' THEN 1 ELSE 0 END) AS solo, " +
      "SUM(CASE WHEN track NOT IN ('family', 'your-table') OR track IS NULL THEN 1 ELSE 0 END) AS other, " +
      "COUNT(*) AS total " +
      "FROM challenge_signups WHERE challenge = 'october-proverbs-2026'"
    ).first();
    note = "total " + (r.total || 0) + "; family signed up before fix " + (r.fam_before || 0) +
      "; family after fix " + (r.fam_after || 0) + "; your-table " + (r.solo || 0) + "; other " + (r.other || 0);
  } catch (e) {
    note = "exception: " + String(e.message || e).slice(0, 120);
  }
  await diagPut(env, "proverbs track count", note);
  console.log("Proverbs track count: " + note);
}

// One-time, 28 September 2026: email all family-track Proverbs signups to let
// them know there was a glitch and confirm which track they are on. Anyone who
// meant to sign up as "Your Table" (individual) but got stored as family can
// re-signup at /challenge-proverbs to switch.
async function sendProverbsTrackConfirmOnce(env) {
  if (!env.BREVO_API_KEY || !env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS apology_log (email TEXT PRIMARY KEY)").run();
  const ins = await env.DB.prepare(
    "INSERT OR IGNORE INTO apology_log (email) VALUES ('__proverbs_track_confirm_2026_09_28__')"
  ).run();
  if (!ins.meta || ins.meta.changes === 0) return;

  const rows = await env.DB.prepare(
    "SELECT email, name FROM challenge_signups WHERE challenge = 'october-proverbs-2026' AND track = 'family'"
  ).all();
  if (!rows.results || !rows.results.length) {
    await diagPut(env, "proverbs track confirm", "no family signups found");
    return;
  }

  const secret = env.NOTIFY_SECRET || "";
  let sent = 0, failed = 0;

  for (const row of rows.results) {
    const name = (row.name || "").split(" ")[0] || "friend";
    const unsubToken = secret ? await hmacHex(secret, row.email) : "";
    const unsubUrl = unsubToken ? `${SITE}/api/unsubscribe?email=${encodeURIComponent(row.email)}&token=${unsubToken}` : "";

    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;">Around the Table</span>
</td></tr>
<tr><td style="padding:36px 32px 28px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">Quick note before October 1st</h1>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Hey ${name},</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">I want to make sure you are signed up for the right track before your first email arrives on October 1st. There was a glitch on the signup page and I want to make sure everyone is where they meant to be.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Right now you are on the <strong style="color:#1f2937;">Family Table</strong> track. That means your daily emails will include questions for kids at different ages, a family challenge, and tips for reading with littles.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">If that is what you signed up for, you are all set. Nothing to do.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">If you meant to sign up for the <strong style="color:#1f2937;">Your Table</strong> track (for adults reading on their own, without young kids at home), just head back to the signup page and choose "Your Table." It will update your track right away.</p>
</td></tr>
<tr><td style="padding:0 32px 28px;">
<a href="${SITE}/challenge-proverbs" style="display:inline-block;padding:14px 32px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Switch to Your Table</a>
</td></tr>
<tr><td style="padding:0 32px 28px;">
<p style="margin:0;font-size:16px;color:#4b5563;line-height:1.7;font-family:Georgia,serif;font-style:italic;">Heather</p>
</td></tr>
<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you signed up for Around the Table at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe</a>` : ""}
</p></td></tr>
</table></td></tr></table>
</body></html>`;

    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email: row.email, name }],
          subject: "Quick note before October 1st — Around the Table",
          htmlContent: html,
        }),
      });
      if (r.ok) sent++; else failed++;
    } catch (e) { failed++; }
  }

  const note = "sent " + sent + ", failed " + failed + " of " + rows.results.length + " family signups";
  await diagPut(env, "proverbs track confirm", note);
  console.log("Proverbs track confirm: " + note);
}
