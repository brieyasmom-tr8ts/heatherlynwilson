// Admin endpoint for challenge signups
// GET /api/challenge-admin?key=ADMIN_KEY - list all signups with stats
// DELETE /api/challenge-admin?key=ADMIN_KEY&id=123 - remove a signup

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const key = url.searchParams.get("key");
  if (key !== context.env.ADMIN_KEY) {
    return json({ error: "Unauthorized" }, 401);
  }

  try {
    // Speed (Dec 24, 2026): every query below used to wait for the one
    // before it, and groups cost two more queries each. They don't depend
    // on each other, so they all start at once now, groups take two queries
    // in total, and the per-person check-in tally (read twice before) is
    // read once. The numbers are worked out exactly as before.
    const DB = context.env.DB;
    // Each query resolves to its rows (or row), or null if it failed, so one
    // missing table never blanks the rest, as with the old try/catch blocks.
    const rows = (sql, ...binds) => DB.prepare(sql).bind(...binds).all().then(r => r.results || [], () => null);
    const row = (sql, ...binds) => DB.prepare(sql).bind(...binds).first().then(r => r, () => null);

    const easternToday = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const todayCutoff = new Date(easternToday + "T00:00:00-04:00").toISOString().slice(0, 19).replace("T", " ");

    // Exact counts for whatever window the dashboard is showing. Distinct
    // people, so someone who reads five days in the window counts once.
    const qFrom = url.searchParams.get("from");
    const qTo = url.searchParams.get("to");
    const hasRange = !!(qFrom && qTo && /^\d{4}-\d{2}-\d{2}$/.test(qFrom) && /^\d{4}-\d{2}-\d{2}$/.test(qTo));
    let startUtc = "", endUtc = "";
    if (hasRange) {
      startUtc = new Date(qFrom + "T00:00:00-04:00").toISOString().slice(0, 19).replace("T", " ");
      const endDate = new Date(qTo + "T00:00:00-04:00");
      endDate.setUTCDate(endDate.getUTCDate() + 1);
      endUtc = endDate.toISOString().slice(0, 19).replace("T", " ");
    }

    const origin = new URL(context.request.url).origin;
    const queuePromise = fetch(origin + "/content-queue/schedule.json", { headers: { "User-Agent": "hlw-admin" } })
      .then(qr => (qr.ok ? qr.json() : null))
      .then(qd => ((qd && qd.posts) || []).sort((a, b) => (a.publish_date || "").localeCompare(b.publish_date || "")))
      .catch(() => []);

    const JOURNAL_WORDS = "(COALESCE(stood_out,'') != '' OR COALESCE(god_speaking,'') != '' OR COALESCE(prayer,'') != '' OR COALESCE(yesterday_reflection,'') != '')";

    const [
      signupRes, groupRows, memberRows, contactRows, contentQueue, pvRow, countryRows, stateRows,
      stateWeekRows, firstSeenRows, journalRows, checkinsTodayRow, rangeDeviceRows, rangeCheckinRow,
      rangeJournalRow, perPersonRows, funnelViewRows, deviceRows, loginRows,
    ] = await Promise.all([
      DB.prepare(
        "SELECT id, name, email, track, prayer, challenge, created_at, source, region, personal_start_date FROM challenge_signups ORDER BY created_at DESC"
      ).all(),
      rows("SELECT g.id, g.name, g.challenge, g.track, g.created_by_email, g.created_at, (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count FROM challenge_groups g ORDER BY g.created_at DESC"),
      rows("SELECT group_id, name, email, joined_at FROM group_members ORDER BY joined_at ASC"),
      rows("SELECT id, name, email, reason, organization, message, created_at FROM contact_submissions ORDER BY created_at DESC LIMIT 50"),
      queuePromise,
      row("SELECT COUNT(DISTINCT visitor_id) as cnt FROM page_views WHERE path LIKE '%challenge%' AND created_at >= datetime('now', '-30 days')"),
      rows("SELECT country, COUNT(*) as cnt FROM page_views WHERE country != '' AND created_at >= datetime('now', '-30 days') GROUP BY country ORDER BY cnt DESC LIMIT 10"),
      rows("SELECT region, COUNT(*) as cnt FROM page_views WHERE country = 'US' AND region != '' AND created_at >= datetime('now', '-30 days') GROUP BY region ORDER BY cnt DESC LIMIT 60"),
      rows("SELECT region, COUNT(*) as cnt FROM page_views WHERE country = 'US' AND region != '' AND created_at >= datetime('now', '-7 days') GROUP BY region ORDER BY cnt DESC LIMIT 60"),
      rows("SELECT region, MIN(created_at) as first_seen FROM page_views WHERE country = 'US' AND region != '' GROUP BY region"),
      // How many people actually wrote in a journal today (words, not just
      // the read checkbox). Eastern midnight expressed in UTC, summer offset.
      rows("SELECT challenge, COUNT(DISTINCT email) as cnt FROM challenge_journal WHERE updated_at >= ? AND " + JOURNAL_WORDS + " GROUP BY challenge", todayCutoff),
      // How many people checked off a reading today, across every challenge
      row("SELECT COUNT(DISTINCT email) as cnt FROM challenge_checkins WHERE checked_at >= ?", todayCutoff),
      hasRange ? rows("SELECT device, COUNT(*) as cnt FROM page_views WHERE created_at >= ? AND created_at < ? GROUP BY device", startUtc, endUtc) : null,
      hasRange ? row("SELECT COUNT(*) as total, COUNT(DISTINCT email) as people FROM challenge_checkins WHERE checked_at >= ? AND checked_at < ?", startUtc, endUtc) : null,
      hasRange ? row("SELECT COUNT(DISTINCT email) as cnt FROM challenge_journal WHERE updated_at >= ? AND updated_at < ? AND " + JOURNAL_WORDS, startUtc, endUtc) : null,
      // One row per person per challenge: how many days and when they last read
      rows("SELECT challenge, email, COUNT(*) as days, MAX(checked_at) as last FROM challenge_checkins GROUP BY challenge, email"),
      rows("SELECT path, COUNT(DISTINCT visitor_id) as cnt FROM page_views WHERE path LIKE '%challenge%' AND created_at >= datetime('now', '-30 days') GROUP BY path"),
      rows("SELECT device, COUNT(DISTINCT visitor_id) as cnt FROM page_views WHERE device != '' AND created_at >= datetime('now', '-30 days') GROUP BY device"),
      // Dashboard link requests that did not result in an email. A reader
      // saying "I never got it" shows up here with the reason. The table only
      // exists once someone has tried to log in, so missing means empty.
      rows("SELECT email, outcome, created_at FROM login_log WHERE outcome != 'sent' ORDER BY created_at DESC LIMIT 50"),
    ]);

    const all = signupRes.results || [];

    // Per-challenge breakdown
    const byCh = {};
    for (const r of all) {
      const ch = r.challenge || "july-2026";
      if (!byCh[ch]) byCh[ch] = { total: 0, full_bible: 0, new_testament: 0, prayer: 0 };
      byCh[ch].total++;
      if (r.track === "full-bible") byCh[ch].full_bible++;
      if (r.track === "new-testament") byCh[ch].new_testament++;
      if (r.prayer === 1) byCh[ch].prayer++;
    }

    // Groups and their members. The creator's start date comes from their
    // own signup row (same email and challenge), already loaded above.
    let groups = [];
    if (groupRows && memberRows) {
      const membersByGroup = {};
      for (const m of memberRows) (membersByGroup[m.group_id] = membersByGroup[m.group_id] || []).push(m);
      const startByKey = {};
      for (const s of all) {
        const k = s.email + "\u0000" + s.challenge;
        if (!(k in startByKey)) startByKey[k] = s.personal_start_date;
      }
      for (const g of groupRows) {
        const k = g.created_by_email + "\u0000" + (g.challenge || "july-2026");
        groups.push({
          id: g.id,
          name: g.name,
          challenge: g.challenge,
          track: g.track || "",
          created_by: g.created_by_email,
          created_at: g.created_at,
          challenge_start: k in startByKey ? startByKey[k] : null,
          member_count: g.member_count,
          members: (membersByGroup[g.id] || []).map(m => ({ name: m.name, email: m.email, joined: m.joined_at })),
        });
      }
    }

    // Add group info to each signup
    const memberGroupMap = {};
    for (const g of groups) {
      for (const m of g.members) {
        if (!memberGroupMap[m.email + ":" + g.challenge]) {
          memberGroupMap[m.email + ":" + g.challenge] = g.name;
        }
      }
    }
    const signupsWithGroups = all.map(s => ({
      ...s,
      group_name: memberGroupMap[s.email + ":" + (s.challenge || "july-2026")] || "",
    }));

    const contacts = contactRows || [];

    // Page views for challenge pages (for conversion funnel)
    const challengePageViews = pvRow ? pvRow.cnt : 0;

    // Signup hours distribution (for best times)
    let signupHours = {};
    for (const s of all) {
      if (s.created_at) {
        let h;
        try { h = new Date(s.created_at + (s.created_at.includes("Z") ? "" : "Z")).getUTCHours(); } catch (e) { continue; }
        // Convert UTC to approximate Eastern (UTC-4 in summer)
        h = (h - 4 + 24) % 24;
        signupHours[h] = (signupHours[h] || 0) + 1;
      }
    }

    const countries = countryRows || [];
    const states = stateRows || [];

    // Top states this week, plus states seen for the very first time this week
    const statesWeek = stateWeekRows || [];
    let newStates = [];
    let statesAllTime = 0;
    if (firstSeenRows) {
      statesAllTime = firstSeenRows.length;
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      newStates = firstSeenRows
        .filter(r => {
          const t = Date.parse(String(r.first_seen).replace(" ", "T") + (String(r.first_seen).includes("Z") ? "" : "Z"));
          return !isNaN(t) && t >= cutoff;
        })
        .sort((a, b) => (a.first_seen < b.first_seen ? 1 : -1));
    }

    let journalToday = 0;
    let journalTodayByCh = {};
    for (const r of (journalRows || [])) {
      journalTodayByCh[r.challenge] = r.cnt;
      journalToday += r.cnt;
    }

    const checkinsToday = checkinsTodayRow ? checkinsTodayRow.cnt : 0;

    let rangeStats = null;
    if (hasRange) {
      rangeStats = { from: qFrom, to: qTo, checkins: 0, checkin_days: 0, journaled: 0, finished: 0, devices: null };
      if (rangeDeviceRows) {
        rangeStats.devices = {};
        for (const r of rangeDeviceRows) rangeStats.devices[r.device || "desktop"] = r.cnt;
      }
      if (rangeCheckinRow !== undefined) {
        rangeStats.checkins = rangeCheckinRow ? rangeCheckinRow.people : 0;
        rangeStats.checkin_days = rangeCheckinRow ? rangeCheckinRow.total : 0;
      }
      rangeStats.journaled = rangeJournalRow ? rangeJournalRow.cnt : 0;
      // Finished in this window: their last check-in landed here and they
      // have at least as many days as their plan requires.
      if (perPersonRows) {
        const TOT = { "july-2026": 31, "august-james-2026": 31, "september-beatitudes-2026": 30, "october-proverbs-2026": 31, "november-thanks-2026": 30, "december-gospels-2026": 31 };
        const trackByKey = {};
        for (const s of all) trackByKey[(s.challenge || "july-2026") + "|" + String(s.email).toLowerCase()] = s.track || "";
        let done = 0;
        for (const r of perPersonRows) {
          const last = String(r.last || "");
          if (!(last >= startUtc && last < endUtc)) continue;
          const track = trackByKey[(r.challenge || "july-2026") + "|" + String(r.email).toLowerCase()] || "";
          const need = String(track).endsWith("-90") ? 90 : (TOT[r.challenge] || 31);
          if (r.days >= need) done++;
        }
        rangeStats.finished = done;
      }
    }

    // Per-challenge funnel: visitors, signups, who actually started, who is
    // still going, who finished. All on the same 30-day window so the
    // percentages mean something.
    let funnel = {};
    if (funnelViewRows && perPersonRows) {
      const PATH_MAP = [
        [/challenge-james/i, "august-james-2026"],
        [/challenge-beatitudes/i, "september-beatitudes-2026"],
        [/challenge-proverbs/i, "october-proverbs-2026"],
        [/challenge-thanks/i, "november-thanks-2026"],
        [/challenge-gospels/i, "december-gospels-2026"],
        [/challenge-bible|^\/challenge\/?$|^\/challenge\.html/i, "july-2026"],
      ];
      const viewsByCh = {};
      for (const r of funnelViewRows) {
        for (const [re, ch] of PATH_MAP) {
          if (re.test(r.path || "")) { viewsByCh[ch] = (viewsByCh[ch] || 0) + r.cnt; break; }
        }
      }

      const ckByCh = {};
      for (const r of perPersonRows) {
        const c = r.challenge || "july-2026";
        (ckByCh[c] = ckByCh[c] || {})[String(r.email).toLowerCase()] = { days: r.days, last_checkin: r.last };
      }

      const TOTALS = { "july-2026": 31, "august-james-2026": 31, "september-beatitudes-2026": 30, "october-proverbs-2026": 31, "november-thanks-2026": 30, "december-gospels-2026": 31 };
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      for (const s of all) {
        const chId = s.challenge || "july-2026";
        const f = funnel[chId] || (funnel[chId] = { visitors: 0, signups: 0, started: 0, active: 0, completed: 0, never_started: 0 });
        f.signups++;
        const rec = ckByCh[chId] && ckByCh[chId][String(s.email).toLowerCase()];
        if (!rec || !rec.days) { f.never_started++; continue; }
        f.started++;
        const total = String(s.track || "").endsWith("-90") ? 90 : (TOTALS[chId] || 31);
        if (rec.days >= total) f.completed++;
        const t = Date.parse(String(rec.last_checkin).replace(" ", "T") + (String(rec.last_checkin).includes("Z") ? "" : "Z"));
        if (!isNaN(t) && t >= weekAgo) f.active++;
      }
      for (const chId of Object.keys(funnel)) funnel[chId].visitors = viewsByCh[chId] || 0;
    }

    // Device breakdown from page_views (last 30 days)
    let devices = { mobile: 0, desktop: 0, tablet: 0 };
    for (const r of (deviceRows || [])) {
      if (r.device === "mobile" || r.device === "desktop" || r.device === "tablet") {
        devices[r.device] = r.cnt;
      }
    }

    // States from signups (more meaningful for Heather)
    let signupStates = {};
    for (const s of all) {
      if (s.region) {
        signupStates[s.region] = (signupStates[s.region] || 0) + 1;
      }
    }

    // People starting today
    const today = new Date().toISOString().slice(0, 10);
    const startingToday = all.filter(r => r.personal_start_date === today);
    const startingByTrack = {};
    for (const s of startingToday) {
      const t = s.track || 'full-bible';
      startingByTrack[t] = (startingByTrack[t] || 0) + 1;
    }

    const loginIssues = loginRows || [];

    return json({
      total: all.length,
      full_bible_count: all.filter(r => r.track === "full-bible").length,
      new_testament_count: all.filter(r => r.track === "new-testament").length,
      prayer_count: all.filter(r => r.prayer === 1).length,
      by_challenge: byCh,
      starting_today: startingToday.length,
      starting_today_by_track: startingByTrack,
      starting_today_names: startingToday.map(s => ({ name: s.name, track: s.track || 'full-bible', challenge: s.challenge || 'july-2026' })),
      signups: signupsWithGroups,
      groups: groups,
      contacts: contacts,
      content_queue: contentQueue,
      challenge_page_views: challengePageViews,
      signup_hours: signupHours,
      countries: countries,
      states: states,
      states_week: statesWeek,
      new_states: newStates,
      states_all_time: statesAllTime,
      checkins_today: checkinsToday,
      range_stats: rangeStats,
      journal_today: journalToday,
      journal_today_by_challenge: journalTodayByCh,
      funnel: funnel,
      signup_states: signupStates,
      devices: devices,
      login_issues: loginIssues,
    });
  } catch (e) {
    return json({ total: 0, full_bible_count: 0, new_testament_count: 0, prayer_count: 0, signups: [] });
  }
}

// POST: admin edits a signup's start date. This is Heather's override, so
// any valid date is allowed, including the past, for syncing someone onto
// the same start date as their group.
export async function onRequestPost(context) {
  const url = new URL(context.request.url);
  const key = url.searchParams.get("key");
  if (key !== context.env.ADMIN_KEY) {
    return json({ error: "Unauthorized" }, 401);
  }
  const body = await context.request.json();
  const id = body.id;
  const startDate = body.start_date || "";
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return json({ error: "Need a signup id and a date like 2026-07-20." }, 400);
  }
  await context.env.DB.prepare(
    "UPDATE challenge_signups SET personal_start_date = ? WHERE id = ?"
  ).bind(startDate, id).run();
  return json({ success: true });
}

export async function onRequestDelete(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");
  const key = url.searchParams.get("key");

  if (!id || key !== context.env.ADMIN_KEY) {
    return json({ error: "Unauthorized" }, 401);
  }

  const type = url.searchParams.get("type") || "signup";
  if (type === "contact") {
    await context.env.DB.prepare("DELETE FROM contact_submissions WHERE id = ?").bind(id).run();
  } else if (type === "group-member") {
    const email = url.searchParams.get("email") || "";
    if (!email) return json({ error: "Missing email." }, 400);
    await context.env.DB.prepare("DELETE FROM group_members WHERE group_id = ? AND email = ?").bind(id, email).run();
  } else {
    await context.env.DB.prepare("DELETE FROM challenge_signups WHERE id = ?").bind(id).run();
  }
  return json({ success: true });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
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
