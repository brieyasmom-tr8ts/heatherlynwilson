// Admin-only endpoint to list (and remove) blog subscribers.
// Auth: pass ?key=<ADMIN_KEY> matching the env var.

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const key = url.searchParams.get("key");

  if (key !== context.env.ADMIN_KEY) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  // Speed (Dec 24, 2026): ask Brevo for blocked addresses at the same time
  // as the database instead of after it, and give up after 8 seconds so a
  // slow Brevo can't hold up the dashboard. If it gives up, the bad-email
  // list is empty for that load, as it already was whenever Brevo failed.
  const blockedPromise = context.env.BREVO_API_KEY
    ? fetch("https://api.brevo.com/v3/smtp/blockedContacts?limit=100&offset=0", {
        headers: { "api-key": context.env.BREVO_API_KEY, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
      }).then(res => (res.ok ? res.json() : null)).catch(() => null)
    : Promise.resolve(null);

  const { results } = await context.env.DB.prepare(
    "SELECT id, email, created_at, unsubscribed_at FROM subscribers ORDER BY created_at DESC"
  ).all();

  const all = results || [];

  // Which lists each person joined (Built to Shine, the home page list, a
  // lead magnet). Missing table just means no one has signed up since the
  // tracking went in, so an empty map is a fine answer.
  const lists = {};
  try {
    const lr = await context.env.DB.prepare(
      "SELECT email, list FROM subscriber_lists"
    ).all();
    (lr.results || []).forEach((row) => {
      const k = String(row.email || "").trim().toLowerCase();
      if (!k || !row.list) return;
      if (!lists[k]) lists[k] = [];
      if (lists[k].indexOf(row.list) === -1) lists[k].push(row.list);
    });
  } catch (e) {}
  all.forEach((r) => {
    r.lists = lists[String(r.email || "").trim().toLowerCase()] || [];
  });
  const active = all.filter(r => !r.unsubscribed_at);
  const unsubscribed = all.filter(r => r.unsubscribed_at);

  // Addresses Brevo has blocked: hard bounces and spam complaints. These
  // are the bad emails worth cleaning out of the list.
  let badEmails = [];
  const data = await blockedPromise;
  if (data) {
    const activeSet = new Set(active.map(r => String(r.email || "").toLowerCase()));
    badEmails = (data.contacts || [])
      .map(c => ({ email: c.email, reason: c.reason && c.reason.code ? c.reason.code : "blocked", blocked_at: c.blockedAt || "" }))
      .filter(c => c.email && activeSet.has(String(c.email).toLowerCase()));
  }

  return new Response(JSON.stringify({
    total: all.length,
    active_count: active.length,
    unsubscribed_count: unsubscribed.length,
    bad_count: badEmails.length,
    bad_emails: badEmails,
    subscribers: all,
  }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestDelete(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");
  const key = url.searchParams.get("key");

  if (!id || key !== context.env.ADMIN_KEY) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  await context.env.DB.prepare("DELETE FROM subscribers WHERE id = ?").bind(id).run();

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

// Re-activate an unsubscribed person (clear unsubscribed_at)
export async function onRequestPost(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");
  const key = url.searchParams.get("key");
  const action = url.searchParams.get("action");

  if (!id || action !== "reactivate" || key !== context.env.ADMIN_KEY) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  await context.env.DB.prepare(
    "UPDATE subscribers SET unsubscribed_at = NULL WHERE id = ?"
  ).bind(id).run();

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
