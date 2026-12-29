// Shared protection for the email signup endpoints (December 29, 2026).
//
// In December 2026 a bot posted hundreds of other people's addresses straight
// to /api/subscribe, which sent each of them the free guide. Nothing about the
// sender was recorded, so the wave could not be traced. This module:
//   1. requires a Turnstile token and checks it with Cloudflare,
//   2. quietly drops posts that fill the hidden "website" trap field,
//   3. writes one row per signup attempt to signup_log with a hashed IP, a
//      hashed /24 subnet, the browser string, country, network and page, so a
//      future wave can be tallied by sender.
// The IP itself is never stored. Hashes use NOTIFY_SECRET as the key, so they
// stay the same from day to day and can be grouped, but can't be reversed by
// someone without the secret.

const LOG_SQL =
  "CREATE TABLE IF NOT EXISTS signup_log (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
  "endpoint TEXT, source TEXT, outcome TEXT, email TEXT, " +
  "ip_hash TEXT, subnet_hash TEXT, user_agent TEXT, country TEXT, asn TEXT, " +
  "page TEXT, created_at TEXT DEFAULT (datetime('now')))";

async function hmacShort(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret || "hlw-signup"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

function subnetOf(ip) {
  if (!ip) return "";
  if (ip.includes(".")) return ip.split(".").slice(0, 3).join(".") + ".0/24";
  return ip.split(":").slice(0, 4).join(":") + "::/64";
}

// What we know about who sent this request, with the IP already hashed.
export async function senderInfo(context, body) {
  const req = context.request;
  const ip = req.headers.get("CF-Connecting-IP") || "";
  const secret = context.env.NOTIFY_SECRET || "";
  const cf = req.cf || {};
  let page = (body && typeof body.page === "string") ? body.page : "";
  if (!page) {
    try { page = new URL(req.headers.get("Referer") || "").pathname; } catch (e) { page = ""; }
  }
  return {
    ip,
    ip_hash: ip ? await hmacShort(secret, "ip:" + ip) : "",
    subnet_hash: ip ? await hmacShort(secret, "net:" + subnetOf(ip)) : "",
    user_agent: (req.headers.get("User-Agent") || "").slice(0, 200),
    country: String(cf.country || "").slice(0, 8),
    asn: String(cf.asn || "").slice(0, 16),
    page: String(page).slice(0, 200),
  };
}

// The hidden "website" field is invisible to people. Anything in it means a
// script filled the form in.
export function trippedTrap(body) {
  const v = body && (body.website ?? body.hp_website);
  return typeof v === "string" && v.trim() !== "";
}

// Returns { ok, reason }. A missing secret fails closed so a settings slip
// can't silently reopen the form; reason "no-secret" lets the caller tell.
export async function checkTurnstile(context, token, ip) {
  const secret = context.env.TURNSTILE_SECRET;
  if (!secret) return { ok: false, reason: "no-secret" };
  if (!token) return { ok: false, reason: "no-token" };
  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    if (ip) form.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const result = await res.json();
    return result.success ? { ok: true, reason: "" } : { ok: false, reason: "failed" };
  } catch (e) {
    return { ok: false, reason: "unreachable" };
  }
}

// One row per attempt. Rejected attempts keep no email address, because the
// address in a bot's post usually belongs to someone who never asked.
export async function logSignup(env, info, fields) {
  if (!env || !env.DB) return;
  const keepEmail = fields.outcome === "ok" || fields.outcome === "existing";
  const insert =
    "INSERT INTO signup_log (endpoint, source, outcome, email, ip_hash, subnet_hash, user_agent, country, asn, page) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
  const args = [
    String(fields.endpoint || "").slice(0, 40),
    String(fields.source || "").slice(0, 60),
    String(fields.outcome || "").slice(0, 30),
    keepEmail ? String(fields.email || "").slice(0, 200) : "",
    info.ip_hash, info.subnet_hash, info.user_agent, info.country, info.asn, info.page,
  ];
  try {
    await env.DB.prepare(insert).bind(...args).run();
  } catch (e) {
    try {
      await env.DB.prepare(LOG_SQL).run();
      await env.DB.prepare(insert).bind(...args).run();
    } catch (e2) {}
  }
}
