import { senderInfo, trippedTrap, checkTurnstile, logSignup } from "../_lib/signup-guard.js";

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

const LIST_TABLE_SQL =
  "CREATE TABLE IF NOT EXISTS subscriber_lists (" +
  "email TEXT NOT NULL, list TEXT NOT NULL, " +
  "created_at TEXT DEFAULT (datetime('now')), UNIQUE(email, list))";

// Writes one row per person per list. If the table is not there yet it
// creates it and tries again, so a signup is never lost waiting on a
// migration to run.
async function recordListMembership(env, email, list) {
  const insert = "INSERT OR IGNORE INTO subscriber_lists (email, list) VALUES (?, ?)";
  try {
    await env.DB.prepare(insert).bind(email, list).run();
  } catch (e) {
    try {
      await env.DB.prepare(LIST_TABLE_SQL).run();
      await env.DB.prepare(insert).bind(email, list).run();
    } catch (e2) {}
  }
}

export async function onRequestPost(context) {
  const body = await context.request.json();
  const email = (body.email || "").trim().toLowerCase();
  const source = body.source || "general";
  // Blog email rhythm: 'every-post' (MWF) or 'weekly' (Monday digest).
  // Only forms that offer the choice send this; other forms leave prefs alone.
  const frequency = body.frequency === "every-post" ? "every-post"
    : body.frequency === "weekly" ? "weekly" : "";

  // UTM attribution
  const utm = body.utm || {};
  const utmLast = utm.last || {};
  const utmFirst = utm.first || {};

  if (!email || !email.includes("@")) {
    return new Response(JSON.stringify({ error: "Invalid email" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Bot protection (December 29, 2026). See functions/_lib/signup-guard.js.
  const info = await senderInfo(context, body);
  const logBase = { endpoint: "subscribe", source, email };

  // A filled-in hidden field means a script, not a person. Answer as if it
  // worked so the script learns nothing, but store and send nothing.
  if (trippedTrap(body)) {
    await logSignup(context.env, info, { ...logBase, outcome: "trap" });
    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const token = body["cf-turnstile-response"] || "";
  const captcha = await checkTurnstile(context, token, info.ip);
  // Until TURNSTILE_SECRET is set in Cloudflare, Turnstile can't be verified,
  // so the least we can require is that the page's widget produced a token.
  // The December bot posted straight to this endpoint with no token at all.
  const passes = captcha.ok || (captcha.reason === "no-secret" && token.length >= 20);
  if (!passes) {
    const why = captcha.reason === "no-secret" ? "no-token" : captcha.reason;
    await logSignup(context.env, info, { ...logBase, outcome: "captcha-" + why });
    return new Response(JSON.stringify({ error: "We couldn't confirm you're not a robot. Please refresh the page and try again." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Save to D1 (skip subscriber list if they didn't opt in, e.g. download-only)
  const wantsSubscribe = body.subscribe !== false;
  let isNew = true;
  try {
    const existing = await context.env.DB.prepare(
      "SELECT email FROM subscribers WHERE email = ?"
    ).bind(email).first();
    if (existing) isNew = false;

    if (wantsSubscribe) {
      await context.env.DB.prepare(
        "INSERT OR IGNORE INTO subscribers (email, utm_source, utm_medium, utm_campaign, utm_content, utm_term, utm_first_source, utm_first_medium, utm_first_campaign, utm_first_content, utm_first_term, utm_landing_page, utm_last_landing_page, utm_referrer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(
        email,
        (utmLast.utm_source || "").slice(0, 100),
        (utmLast.utm_medium || "").slice(0, 100),
        (utmLast.utm_campaign || "").slice(0, 100),
        (utmLast.utm_content || "").slice(0, 100),
        (utmLast.utm_term || "").slice(0, 100),
        (utmFirst.utm_source || "").slice(0, 100),
        (utmFirst.utm_medium || "").slice(0, 100),
        (utmFirst.utm_campaign || "").slice(0, 100),
        (utmFirst.utm_content || "").slice(0, 100),
        (utmFirst.utm_term || "").slice(0, 100),
        (utmFirst.page || "").slice(0, 200),
        (utmLast.page || "").slice(0, 200),
        (utm.referrer || "").slice(0, 200)
      ).run();
    }

    // Remember which list this signup came from. One row per person per
    // list, so someone who joins the Built to Shine list and later the blog
    // shows up on both instead of the second one overwriting the first.
    if (wantsSubscribe) {
      await recordListMembership(context.env, email, source);
    }

    // Track downloads separately
    if (source === "ai-prompts") {
      await context.env.DB.prepare(
        "INSERT OR IGNORE INTO download_leads (email, resource) VALUES (?, ?)"
      ).bind(email, "10-ai-prompts").run();
    }
  } catch (e) {
    // already subscribed, that's fine
  }

  await logSignup(context.env, info, {
    ...logBase,
    outcome: isNew ? "ok" : "existing",
    source: captcha.ok ? source : source + " (token unchecked)",
  });

  // The chosen rhythm controls which blog emails the worker sends:
  // blog_daily = 1 gets each MWF post, 0 gets the Monday digest.
  if (wantsSubscribe && frequency) {
    try {
      const blogDaily = frequency === "every-post" ? 1 : 0;
      await context.env.DB.prepare(
        "INSERT INTO email_prefs (email, blog_daily) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET blog_daily = ?, updated_at = datetime('now')"
      ).bind(email, blogDaily, blogDaily).run();
    } catch (e) {}
  }

  if (context.env.BREVO_API_KEY) {
    // Build unsubscribe URL for this subscriber
    const origin = new URL(context.request.url).origin;
    const notifySecret = context.env.NOTIFY_SECRET || "";
    const unsubToken = notifySecret ? await hmacHex(notifySecret, email) : "";
    const unsubUrl = unsubToken
      ? `${origin}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubToken}`
      : "";

    // Send welcome email with PDF to the subscriber
    const wantsGuide = source === "lead-magnet" || source === "general";
    const emailContent = source === "ai-prompts"
      ? { subject: "Your free PDF: 10 AI Prompts I Actually Use", html: buildAiPromptsEmail(unsubUrl) }
      : source === "built-to-shine"
      ? { subject: "Here is your first chapter — Built to Shine", html: buildBuiltToShineEmail(unsubUrl) }
      : { subject: wantsGuide ? "Your free guide: Reading the Bible in a Month" : "You're on the list", html: buildWelcomeEmail(source, unsubUrl, frequency) };
    try {
      await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": context.env.BREVO_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: "Heather Lyn Wilson", email: "heather@heatherlynwilson.com" },
          to: [{ email: email }],
          subject: emailContent.subject,
          htmlContent: emailContent.html,
        }),
      });
    } catch (e) {}

    // No per-subscriber notification - daily digest covers this
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

function buildWelcomeEmail(source, unsubUrl, frequency) {
  const showGuide = source === "lead-magnet" || source === "general";
  const listLine = frequency === "every-post"
    ? "You asked for every new post, and you are on the list. Each new post will land in your inbox Monday, Wednesday, and Friday mornings."
    : "You asked for new posts in your inbox, and you are on the list. Each Monday I will send you the week&rsquo;s posts in one email, so nothing gets buried and nothing floods your inbox.";
  const guideBlock = showGuide ? `
<tr><td style="padding:0 32px 28px;">
<a href="https://heatherlynwilson.com/downloads/31-days-in-the-word.pdf" style="display:inline-block;padding:14px 32px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Download Your Free Guide</a>
</td></tr>` : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">

<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">HeatherLynWilson.com</span>
</td></tr>

<tr><td style="padding:36px 32px 12px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">Welcome, friend!</h1>
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">I am so glad you are here. Thank you for subscribing.</p>
${showGuide ? `<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Here is your free copy of <strong style="color:#1f2937;">Reading the Bible in a Month</strong>, my personal guide to reading the entire Bible in a month. It includes the lessons I learned, the mistakes to avoid, the tips that helped me finish, and the reading plan I used.</p>
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">One tip before you start: if you are going to be intentional about this, you might as well pick a month with 31 days. Just saying.</p>` : `<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">${listLine}</p>`}
</td></tr>

${guideBlock}

<tr><td style="padding:8px 32px 28px;">
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Every Monday, Wednesday, and Friday, I share Scripture reflections and real-life lessons on faith, leadership, and learning to follow God in the middle of it all. You will hear from me soon.</p>
<p style="margin:0;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;font-style:italic;font-family:Georgia,serif;">Heather</p>
</td></tr>

<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you subscribed at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe</a>` : ""}
</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

function buildAiPromptsEmail(unsubUrl) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">

<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">HeatherLynWilson.com</span>
</td></tr>

<tr><td style="padding:36px 32px 12px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">Here are your 10 prompts.</h1>
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Thanks for grabbing this. These are the AI prompts I actually use to build products, sharpen my thinking, and grow in my leadership. Not theory. Real ones I type in.</p>
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">Click below to download your copy.</p>
</td></tr>

<tr><td style="padding:0 32px 28px;">
<a href="https://heatherlynwilson.com/downloads/10-ai-prompts.pdf" style="display:inline-block;padding:14px 32px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Download the PDF</a>
</td></tr>

<tr><td style="padding:8px 32px 28px;">
<p style="margin:0 0 20px;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;">I also send Scripture reflections and real-life lessons on faith and leadership every Monday, Wednesday, and Friday. You will hear from me soon.</p>
<p style="margin:0;font-size:16px;color:#4b5563;line-height:1.6;font-family:-apple-system,sans-serif;font-style:italic;font-family:Georgia,serif;">Heather</p>
</td></tr>

<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you downloaded a resource at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe</a>` : ""}
</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

function buildBuiltToShineEmail(unsubUrl) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f7f4ee;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:40px 0;">
<tr><td align="center">
<table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">

<tr><td style="background:#1f2937;padding:28px 32px;">
<span style="color:#ffffff;font-size:20px;font-family:Georgia,serif;letter-spacing:0.5px;">Built to Shine</span>
<span style="float:right;color:#c8a365;font-size:13px;font-family:-apple-system,sans-serif;font-weight:600;padding-top:4px;">HEATHER WILSON</span>
</td></tr>

<tr><td style="padding:36px 32px 8px;">
<h1 style="margin:0 0 16px;font-size:24px;color:#1f2937;font-family:Georgia,serif;line-height:1.3;">Here is Chapter One.</h1>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">I am glad you are here.</p>
<p style="margin:0 0 16px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">Chapter One is called <strong style="color:#1f2937;">The Lie of Permission</strong>. It is the one I had to write first because it is the one I lived the longest. If you have ever carried responsibility without the title, waited for someone to make it official, or wondered why faithfulness wasn't enough to open the door you kept knocking on, this chapter is for you.</p>
<p style="margin:0 0 24px;font-size:16px;color:#4b5563;line-height:1.7;font-family:-apple-system,sans-serif;">The full book releases October 15th. I will be in touch before then with more updates.</p>
</td></tr>

<tr><td style="padding:0 32px 28px;">
<a href="https://heatherlynwilson.com/chapter-one-free" style="display:inline-block;padding:16px 36px;background:#b85638;color:#ffffff;text-decoration:none;border-radius:6px;font-size:15px;font-family:-apple-system,sans-serif;font-weight:600;">Read Chapter One</a>
</td></tr>

<tr><td style="padding:0 32px 32px;">
<p style="margin:0;font-size:16px;color:#4b5563;line-height:1.7;font-family:Georgia,serif;font-style:italic;">Heather</p>
</td></tr>

<tr><td style="padding:24px 32px 32px;border-top:1px solid #e5e0d5;">
<p style="margin:0;font-size:12px;color:#6b7280;font-family:-apple-system,sans-serif;line-height:1.5;">
You are receiving this because you joined the Built to Shine list at heatherlynwilson.com.${unsubUrl ? `<br><a href="${unsubUrl}" style="color:#6b7280;">Unsubscribe</a>` : ""}
</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
