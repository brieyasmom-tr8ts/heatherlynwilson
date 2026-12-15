// The story timeline for Beginnings: a winding trail from Eden to Egypt.
//
// Markers come from the registry, never from the email content. Content fields
// that are not columns of challenge_emails get dropped the moment a plan is
// seeded into D1, which is how 1 Peter's "chapters" key quietly stopped
// existing. check_site fails the build if a marker stops landing on a real
// reading day.
//
// Heather asked for this on December 11, 2026, in place of the flat list of
// dots: a path that winds through the story, draws itself as the reader
// scrolls, footprints behind her, a glowing marker where she is today, scenes
// that stay faint until she reaches them, and stars at the night scenes.
//
// These per-challenge files load before the main script, so they only declare
// functions; check_site fails the build on anything that runs at load. The
// trail's state lives in tlTrail, declared in dashboard.html.

function tlMarkers(challengeId) {
  var reg = (typeof CHALLENGE_REGISTRY !== 'undefined' && CHALLENGE_REGISTRY) || null;
  if (!reg || !reg.challenges) return [];
  var c = reg.challenges.filter(function(x) { return x.id === challengeId; })[0];
  return (c && c.timeline) || [];
}

// A small line drawing for each moment, keyed by the marker's name in the
// registry. A name with no drawing gets a plain ring, so renaming a marker
// never breaks the trail, it only loses its picture.
function tlIcon(name) {
  var P = {
    'Creation': '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1l2.1-2.1M17 7l2.1-2.1"/>',
    'The Fall': '<path d="M12 7.5c-3-2-7-1-7 4 0 5 3 9 5 9 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-9 0-5-4-6-7-4z"/><path d="M12 7.5c0-2 1-3.5 2.5-4.5"/><path d="M13.2 5.2c1.6-.6 3.3-.2 3.9.9-1.6.7-3.3.3-3.9-.9z"/>',
    'The Flood': '<path d="M3 13h18l-2.5 4h-13z"/><path d="M8 13v-3h8v3"/><path d="M7 10l5-3 5 3"/><path d="M2 21c2 0 2-1.5 4-1.5S8 21 10 21s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
    'Babel': '<path d="M6 21h12M8 21v-5h8v5M9 16v-4h6v4M10 12V8h4v4M11 8V4h2v4"/>',
    'Abraham Called': '<path d="M3 20L12 5l9 15z"/><path d="M9.5 20L12 15l2.5 5"/>',
    'The Promise': '<path d="M12 4l2 4.3 4.7.5-3.5 3.2 1 4.6L12 14.3 7.8 16.6l1-4.6-3.5-3.2 4.7-.5z"/><path d="M4.5 19.5h.01M19.5 19h.01M12 21h.01M3.5 5h.01M20.5 4.5h.01"/>',
    'Isaac Born': '<circle cx="12" cy="6.5" r="2.5"/><path d="M7 12c0-1.5 2-2.5 5-2.5s5 1 5 2.5c0 4-2 8.5-5 8.5s-5-4.5-5-8.5z"/><path d="M8 14.5h8"/>',
    'The Mountain': '<path d="M2 20l7-11 4 6 3-4 6 9z"/><path d="M9 6.5c-.9-1.1-.5-2.4.4-3.3.2 1 .9 1.4.9 2.3 0 .6-.4 1-1.3 1z"/>',
    'The Ladder at Bethel': '<path d="M8 21V3M16 21V3M8 6h8M8 10h8M8 14h8M8 18h8"/>',
    'Jacob Becomes Israel': '<path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 6.5v3M5.8 9.8l1.8 1.8M18.2 9.8l-1.8 1.8M7 21h10"/>',
    'Joseph Sold': '<path d="M9 3L4 6l2 4 2-1v12h8V9l2 1 2-4-5-3c-.5 1.5-1.7 2.5-3 2.5S9.5 4.5 9 3z"/><path d="M8 13h8M8 17h8"/>',
    'Joseph Raised Up': '<path d="M4 17L3 7l5 4 4-6 4 6 5-4-1 10z"/><path d="M4 20.5h16"/>',
    'The Family Comes to Egypt': '<path d="M2 20h20M4 20l8-14 8 14M12 6l3 14"/>',
    'You Meant Evil, God Meant Good': '<path d="M12 21V8"/><path d="M12 8c-1.8-1-2.8-2.8-2.8-4.8 1.9 0 2.8 2 2.8 4.8zM12 8c1.8-1 2.8-2.8 2.8-4.8-1.9 0-2.8 2-2.8 4.8z"/><path d="M12 12.5c-2-.8-3.7-2.3-4.2-4.3 2 0 3.8 1.8 4.2 4.3zM12 12.5c2-.8 3.7-2.3 4.2-4.3-2 0-3.8 1.8-4.2 4.3z"/><path d="M12 17c-2-.8-3.7-2.3-4.2-4.3 2 0 3.8 1.8 4.2 4.3zM12 17c2-.8 3.7-2.3 4.2-4.3-2 0-3.8 1.8-4.2 4.3z"/>'
  };
  var body = P[name] || '<circle cx="12" cy="12" r="5"/>';
  return '<svg viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
}

// The scenes that happen at night: Abraham counting the stars, Jacob's dream
// at Bethel, and Jacob wrestling until daybreak. They get stars around them.
function tlIsNight(name) {
  return name === 'The Promise' || name === 'The Ladder at Bethel' || name === 'Jacob Becomes Israel';
}

// Where the reader is on the trail as a number of marker steps: 6 means she is
// standing on the seventh marker, 6.5 means halfway between it and the next.
// Between markers she moves by days, so day 12 sits partway from The Promise
// (day 10) to Isaac Born (day 14), not on either.
function tlPosition(marks, day) {
  if (!marks.length || day < marks[0].day) return -1;
  for (var i = 0; i < marks.length - 1; i++) {
    if (day < marks[i + 1].day) {
      return i + (day - marks[i].day) / (marks[i + 1].day - marks[i].day);
    }
  }
  return marks.length - 1;
}

// The trail's path through a list of points: in from the top, then an S-bend
// between each pair of scenes.
function tlPathD(pts, rowH, upto) {
  var d = 'M' + pts[0].x + ' 0 C' + pts[0].x + ' ' + (pts[0].y * 0.5) + ' ' +
    pts[0].x + ' ' + (pts[0].y * 0.5) + ' ' + pts[0].x + ' ' + pts[0].y;
  for (var j = 0; j < upto; j++) {
    var a = pts[j], b = pts[j + 1];
    var k = (b.y - a.y) * 0.62;
    d += ' C' + a.x + ' ' + (a.y + k) + ' ' + b.x + ' ' + (b.y - k) + ' ' + b.x + ' ' + b.y;
  }
  return d;
}

function tlRender(challengeId, day, total) {
  var host = document.getElementById('tlCard');
  if (!host) return;
  tlLast = { challengeId: challengeId, day: day, total: total };
  var marks = tlMarkers(challengeId);
  if (!marks.length) { host.style.display = 'none'; return; }
  host.style.display = 'block';

  // Days read, not markers reached. Seven of fourteen markers would claim half
  // the story on day 14 of 31, which is not true.
  var pct = Math.max(0, Math.min(100, Math.round((Math.min(day, total) / total) * 100)));
  document.getElementById('tlFill').style.width = pct + '%';
  document.getElementById('tlPct').textContent = pct + '%';

  var pos = tlPosition(marks, day);
  var html = '<svg class="tl-svg" aria-hidden="true"></svg>';
  for (var i = 0; i < marks.length; i++) {
    var m = marks[i];
    var done = day >= m.day;
    var here = m.day === day;
    // A sealed marker keeps its name back. Not knowing what day 15 is called
    // is a small pull forward, and this is a story.
    var name = done ? m.name : 'Day ' + m.day;
    var night = tlIsNight(m.name);
    var stars = night ? '<span class="tl-stars">' +
      '<i style="left:-12px;top:-8px"></i><i style="left:56px;top:-4px"></i>' +
      '<i style="left:-18px;top:32px"></i><i style="left:58px;top:40px"></i>' +
      '<i style="left:22px;top:-18px"></i></span>' : '';
    html += '<div class="tl-stop' + (done ? ' done' : '') + (here ? ' here' : '') +
      (night ? ' night' : '') + '" data-i="' + i + '">' +
      (done
        ? '<button type="button" class="tl-medal" onclick="tlOpen(' + i + ')" aria-expanded="false" aria-label="' +
          escapeText(m.name) + ': see what you wrote">' + stars + tlIcon(m.name) + '</button>'
        : '<div class="tl-medal">' + stars + tlIcon(m.name) + '</div>') +
      '<div class="tl-label">' +
      (here ? '<span class="tl-here-tag">You are here</span>' : '') +
      '<p class="tl-name">' + escapeText(name) + '</p>' +
      (done ? '<p class="tl-when">Day ' + m.day + '</p>' : '') +
      '</div></div>';
  }
  // Stepping stones: one small stop for every day that falls between two
  // scenes, and for the days after the last one, so every day of the month
  // has its own place on the trail (Heather, December 12, 2026). A stone she
  // has reached opens that day's line, like a scene does.
  var sceneDay = {};
  for (var sd = 0; sd < marks.length; sd++) sceneDay[marks[sd].day] = true;
  for (var d = marks[0].day + 1; d <= total; d++) {
    if (sceneDay[d]) continue;
    html += d <= day
      ? '<button type="button" class="tl-stone done" data-d="' + d + '" onclick="tlOpenDay(' + d +
        ')" aria-expanded="false" aria-label="Day ' + d + ': see what you wrote"><i></i></button>'
      : '<div class="tl-stone" data-d="' + d + '"><i></i></div>';
  }
  // The walker: the glowing marker for a day that is a stone, not a scene.
  var between = !sceneDay[day];
  html += '<div class="tl-walker' + (between ? '' : ' off') + '"><span>Day ' + day + '</span></div>';

  var stops = document.getElementById('tlStops');
  stops.innerHTML = html;
  stops.setAttribute('aria-label', 'The story so far: ' +
    marks.filter(function(m) { return day >= m.day; }).map(function(m) { return m.name; }).join(', '));

  if (!tlTrail) tlTrail = { bound: false, drawn: 0 };
  tlTrail.marks = marks;
  tlTrail.pos = pos;
  tlTrail.day = day;
  tlTrail.totalDays = total;
  tlTrail.open = null;
  tlTrail.total = null;
  tlLayout();
  tlBind();
}

// Lays the scenes out and draws the trail through them. On a phone the trail
// winds down a lane on the left with the names to its right, so no line ever
// runs through the words. On a wide screen it winds down the middle with the
// names on alternate sides.
function tlLayout() {
  var box = document.getElementById('tlStops');
  if (!box || !tlTrail || !tlTrail.marks) return;
  var marks = tlTrail.marks;
  var W = box.clientWidth;
  // Hidden (another challenge open): lay out once it is on screen.
  if (!W) { tlTrail.total = null; return; }
  var wide = W >= 620;
  var rowH = wide ? 112 : 104;
  var top = 34;
  var R = 26;
  var pts = [];
  var stops = box.querySelectorAll('.tl-stop');
  // A stretch with more stepping stones gets a little more trail, so three
  // stones between two scenes have room to breathe.
  var y = top + rowH / 2;
  for (var i = 0; i < marks.length; i++) {
    if (i > 0) y += rowH + Math.max(0, marks[i].day - marks[i - 1].day - 2) * 18;
    var x = wide ? (i % 2 ? W / 2 + 70 : W / 2 - 70) : (i % 2 ? 84 : 34);
    pts.push({ x: x, y: y });
    var el = stops[i];
    if (!el) continue;
    el.style.top = (y - R) + 'px';
    el.querySelector('.tl-medal').style.left = (x - R) + 'px';
    var label = el.querySelector('.tl-label');
    if (wide && i % 2 === 0) {
      label.style.left = '0px';
      label.style.width = Math.max(80, x - R - 18) + 'px';
      label.style.textAlign = 'right';
    } else {
      var lx = wide ? x + R + 18 : 132;
      label.style.left = lx + 'px';
      label.style.width = Math.max(80, W - lx) + 'px';
      label.style.textAlign = 'left';
    }
  }
  var H = y + rowH / 2 + 30;
  box.style.height = H + 'px';

  // The trail starts above the first scene (the garden) and runs on below the
  // last (Egypt), so it reads as a road, not a chain of dots.
  var last = pts[pts.length - 1];
  var endX = last.x + (wide ? 40 : 14);
  var d = tlPathD(pts, rowH, pts.length - 1) +
    ' C' + last.x + ' ' + (last.y + 30) + ' ' + endX + ' ' + (H - 10) + ' ' + endX + ' ' + H;

  var NS = 'http://www.w3.org/2000/svg';
  var svg = box.querySelector('.tl-svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.innerHTML =
    '<defs><mask id="tlWalkMask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' +
    '<path class="tl-mask" d="' + d + '" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="butt"/></mask></defs>' +
    '<path class="tl-road" d="' + d + '"/>' +
    '<g mask="url(#tlWalkMask)"><path class="tl-glow" d="' + d + '"/><path class="tl-walked" d="' + d + '"/></g>' +
    '<g class="tl-feet"></g>';

  var road = svg.querySelector('.tl-road');
  var total = road.getTotalLength();

  // Length along the trail at each scene, so the walker can be placed by days.
  var stopLen = [];
  for (var s = 0; s < pts.length; s++) {
    var tmp = document.createElementNS(NS, 'path');
    tmp.setAttribute('d', tlPathD(pts, rowH, s));
    svg.appendChild(tmp);
    stopLen.push(tmp.getTotalLength());
    svg.removeChild(tmp);
  }

  // Where each day sits along the trail. A scene's day is the scene. The
  // days between two scenes are spread over the clear stretch of trail between
  // the two medals, so a stone never touches a medal; the days after the last
  // scene go on the trail's tail below it.
  var dayLen = {};
  var lastI = marks.length - 1;
  for (var mi = 0; mi < marks.length; mi++) dayLen[marks[mi].day] = stopLen[mi];
  var spread = function(days, a, z) {
    var n = days.length;
    for (var k = 0; k < n; k++) dayLen[days[k]] = n === 1 ? (a + z) / 2 : a + (z - a) * k / (n - 1);
  };
  for (var si = 0; si < lastI; si++) {
    var gap = [];
    for (var gd = marks[si].day + 1; gd < marks[si + 1].day; gd++) gap.push(gd);
    if (!gap.length) continue;
    var a = stopLen[si] + R + 11, z = stopLen[si + 1] - R - 11;
    if (z < a) { a = stopLen[si] + R; z = stopLen[si + 1] - R; }
    spread(gap, a, z);
  }
  var tail = [];
  for (var td = marks[lastI].day + 1; td <= (tlTrail.totalDays || 0); td++) tail.push(td);
  if (tail.length) {
    var ta = stopLen[lastI] + R + 14, tz = total - 10;
    if (tail.length === 1) dayLen[tail[0]] = Math.min(tz, ta + 14);
    else spread(tail, ta, Math.max(ta, tz));
  }
  var stoneEls = box.querySelectorAll('.tl-stone');
  var stoneLens = [];
  for (var se = 0; se < stoneEls.length; se++) {
    var sdy = +stoneEls[se].getAttribute('data-d');
    var sl = dayLen[sdy];
    if (sl == null) { stoneEls[se].style.display = 'none'; continue; }
    var sp = road.getPointAtLength(sl);
    stoneEls[se].style.left = sp.x + 'px';
    stoneEls[se].style.top = sp.y + 'px';
    stoneEls[se].setAttribute('data-len', sl.toFixed(1));
    stoneLens.push(sl);
  }

  // Where the walker stands, as a length along the trail.
  var hereLen = dayLen[Math.min(tlTrail.day, tlTrail.totalDays || tlTrail.day)];
  if (hereLen == null) hereLen = 0;

  // The trail's height every few pixels of length, so scrolling can be turned
  // into how far the trail has drawn.
  var samples = [];
  for (var L = 0; L <= total; L += 6) samples.push({ len: L, y: road.getPointAtLength(L).y });

  // Footprints along the walked part, left and right in turn, kept clear of
  // the scenes themselves.
  var feet = '';
  var n = 0;
  for (var f = 14; f < hereLen - 10; f += 20) {
    var p = road.getPointAtLength(f);
    var q = road.getPointAtLength(Math.min(total, f + 1));
    var near = false;
    for (var c = 0; c < pts.length; c++) {
      if (Math.abs(p.x - pts[c].x) < R + 8 && Math.abs(p.y - pts[c].y) < R + 8) { near = true; break; }
    }
    for (var st = 0; st < stoneLens.length && !near; st++) {
      if (Math.abs(f - stoneLens[st]) < 11) near = true;
    }
    if (near) continue;
    var ang = Math.atan2(q.y - p.y, q.x - p.x);
    var side = (n % 2 ? 1 : -1) * 10;
    var fx = p.x + Math.cos(ang + Math.PI / 2) * side;
    var fy = p.y + Math.sin(ang + Math.PI / 2) * side;
    var deg = ang * 180 / Math.PI + 90;
    feet += '<g class="tl-foot" data-len="' + f.toFixed(1) + '" transform="translate(' +
      fx.toFixed(1) + ' ' + fy.toFixed(1) + ') rotate(' + deg.toFixed(1) + ')">' +
      '<ellipse cx="0" cy="1.2" rx="1.9" ry="2.9"/><ellipse cx="0" cy="-3.3" rx="1.5" ry="1.3"/></g>';
    n++;
  }
  svg.querySelector('.tl-feet').innerHTML = feet;

  var walker = box.querySelector('.tl-walker');
  if (walker) {
    var wp = road.getPointAtLength(hereLen);
    walker.style.left = wp.x + 'px';
    walker.style.top = wp.y + 'px';
  }

  tlTrail.total = total;
  tlTrail.pts = pts;
  tlTrail.W = W;
  tlTrail.H = H;
  tlTrail.R = R;
  tlTrail.wide = wide;
  tlTrail.hereLen = hereLen;
  tlTrail.stopLen = stopLen;
  tlTrail.dayLen = dayLen;
  tlTrail.samples = samples;
  // A tick or a day change redraws the card, but the footprints already
  // walked stay walked.
  tlTrail.drawn = Math.min(tlTrail.drawn || 0, hereLen);
  tlTrail.goal = tlTrail.drawn;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.requestAnimationFrame) tlTrail.drawn = tlTrail.goal = hereLen;
  tlPaint();
  if (tlTrail.open != null) tlPlacePop();
  tlOnScroll();
}

// Shows the trail drawn up to tlTrail.drawn: the gold path, the footprints and
// the scenes it has reached.
function tlPaint() {
  var box = document.getElementById('tlStops');
  if (!box || !tlTrail || tlTrail.total == null) return;
  var total = tlTrail.total, drawn = tlTrail.drawn;
  var mask = box.querySelector('.tl-mask');
  if (mask) {
    mask.setAttribute('stroke-dasharray', total + ' ' + total);
    mask.setAttribute('stroke-dashoffset', String(total - drawn));
  }
  var feet = box.querySelectorAll('.tl-foot');
  for (var i = 0; i < feet.length; i++) {
    if (parseFloat(feet[i].getAttribute('data-len')) <= drawn) feet[i].classList.add('on');
  }
  var stops = box.querySelectorAll('.tl-stop.done');
  for (var j = 0; j < stops.length; j++) {
    var idx = +stops[j].getAttribute('data-i');
    if (tlTrail.stopLen[idx] <= drawn + 2) stops[j].classList.add('lit');
  }
  var stones = box.querySelectorAll('.tl-stone.done');
  for (var k = 0; k < stones.length; k++) {
    var len = parseFloat(stones[k].getAttribute('data-len'));
    if (!isNaN(len) && len <= drawn + 2) stones[k].classList.add('lit');
  }
  var walker = box.querySelector('.tl-walker');
  if (walker && drawn >= tlTrail.hereLen - 2) walker.classList.add('arrived');
}

// As the card scrolls up the screen, the trail draws down to a line about two
// thirds of the way down the screen, and never past where she is. It only ever
// draws forward: scrolling back up does not take her footprints away.
function tlOnScroll() {
  if (!tlTrail) return;
  var box = document.getElementById('tlStops');
  if (!box || !box.clientWidth) return;
  if (tlTrail.total == null) { tlLayout(); return; }
  var rect = box.getBoundingClientRect();
  var vh = window.innerHeight || document.documentElement.clientHeight;
  var lineY = vh * 0.68 - rect.top;
  var s = tlTrail.samples, target = 0;
  if (lineY >= s[s.length - 1].y) target = tlTrail.total;
  else {
    for (var i = 0; i < s.length; i++) { if (s[i].y > lineY) break; target = s[i].len; }
  }
  target = Math.min(target, tlTrail.hereLen);
  if (target > tlTrail.goal) tlTrail.goal = target;
  tlAnimate();
}

function tlAnimate() {
  if (!tlTrail || tlTrail.running) return;
  if (tlTrail.goal <= tlTrail.drawn + 0.5) return;
  tlTrail.running = true;
  var tick = function() {
    var gap = tlTrail.goal - tlTrail.drawn;
    if (gap <= 0.5) { tlTrail.drawn = tlTrail.goal; tlPaint(); tlTrail.running = false; return; }
    // A steady walk, a little quicker over a long stretch.
    tlTrail.drawn += Math.max(3, Math.min(gap, 4 + gap * 0.05));
    tlPaint();
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

function tlBind() {
  if (tlTrail.bound) return;
  tlTrail.bound = true;
  window.addEventListener('scroll', tlOnScroll, { passive: true });
  document.addEventListener('click', function(e) {
    if (!tlTrail || tlTrail.open == null) return;
    var t = e.target;
    if (t.closest && (t.closest('.tl-pop') || t.closest('.tl-medal') || t.closest('.tl-stone'))) return;
    tlClose();
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && tlTrail && tlTrail.open != null) tlClose();
  });
  var t = null;
  window.addEventListener('resize', function() {
    clearTimeout(t);
    t = setTimeout(function() { if (tlTrail && tlTrail.marks) tlLayout(); }, 150);
  });
  // The names are in Lora, which can arrive after the first layout.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function() { if (tlTrail && tlTrail.marks) tlLayout(); });
  }
}

// Tapping a scene she has reached opens what she wrote about who God is on
// the days that scene covers (Heather, December 11, 2026). A scene covers its
// own day up to the day before the next scene: The Fall is days 3 to 5. Only
// days she has reached are listed, and a day with no line offers to take her
// there to write one. The lines come from the page through tlJournalDay, so
// this file never reads a challenge's own variables.
function tlDays(i) {
  var marks = tlTrail.marks, from = marks[i].day;
  var to = i < marks.length - 1 ? marks[i + 1].day - 1
    : Math.max(from, (tlTrail.totalDays || from) - 1);
  to = Math.min(to, tlTrail.day);
  var out = [];
  for (var d = from; d <= to; d++) out.push(d);
  return out;
}

function tlDayRow(d, withWhen) {
  var j = typeof tlJournalDay === 'function' ? tlJournalDay(d) : { reading: '', line: '' };
  var when = withWhen ? '<p class="tl-pop-when">Day ' + d + (j.reading ? ' &middot; ' + escapeText(j.reading) : '') + '</p>' : '';
  var body;
  if (j.line) body = '<p class="tl-pop-line">' + escapeText(j.line) + '</p>';
  else if (j.noBox) body = '<p class="tl-pop-empty">The last day. Read your lines back. <button type="button" class="tl-pop-write" onclick="tlGoTo(' + d + ')">Open Day ' + d + '</button></p>';
  else body = '<p class="tl-pop-empty">No line yet. <button type="button" class="tl-pop-write" onclick="tlWrite(' + d + ')">Write one</button></p>';
  return { html: '<div class="tl-pop-day">' + when + body + '</div>', reading: j.reading, noBox: j.noBox };
}

// Opens the card of lines under a scene or a stone. key is the scene's index
// or 's' and the stone's day; el is what was tapped.
function tlShowPop(key, el, at, label, eyebrow, title, rows) {
  var pop = document.createElement('div');
  pop.className = 'tl-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', label);
  pop.innerHTML = '<span class="tl-pop-caret"></span>' +
    '<button type="button" class="tl-pop-x" onclick="tlClose()" aria-label="Close">&times;</button>' +
    '<p class="tl-pop-eyebrow">' + eyebrow + '</p>' +
    '<h4 class="tl-pop-title">' + escapeText(title) + '</h4>' + rows;
  document.getElementById('tlStops').appendChild(pop);
  tlTrail.open = key;
  tlTrail.popAt = at;
  if (el) {
    el.classList.add('open');
    var b = el.matches && el.matches('button') ? el : el.querySelector('.tl-medal');
    if (b) b.setAttribute('aria-expanded', 'true');
  }
  tlPlacePop();
  // Let the browser draw it closed first, so it eases open.
  window.requestAnimationFrame(function() { pop.classList.add('show'); });
  if (pop.scrollIntoView) {
    setTimeout(function() {
      try { pop.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      catch (e) { pop.scrollIntoView(false); }
    }, 60);
  }
}

function tlOpen(i) {
  if (!tlTrail || !tlTrail.marks) return;
  if (tlTrail.open === i) { tlClose(); return; }
  tlClose();
  var m = tlTrail.marks[i];
  var days = tlDays(i);
  var rows = days.map(function(d) { return tlDayRow(d, true).html; }).join('');
  var span = days.length > 1 ? 'Days ' + days[0] + ' to ' + days[days.length - 1] : 'Day ' + days[0];
  var p = tlTrail.pts[i];
  tlShowPop(i, document.querySelector('#tlStops .tl-stop[data-i="' + i + '"]'),
    { x: p.x, y: p.y, r: tlTrail.R }, m.name + ', what you wrote',
    span + ' &middot; Who God is', m.name, rows);
}

// A stepping stone: just that day.
function tlOpenDay(d) {
  if (!tlTrail || !tlTrail.dayLen) return;
  var key = 's' + d;
  if (tlTrail.open === key) { tlClose(); return; }
  tlClose();
  var el = document.querySelector('#tlStops .tl-stone[data-d="' + d + '"]');
  if (!el) return;
  var row = tlDayRow(d, false);
  var x = parseFloat(el.style.left) || 0, y = parseFloat(el.style.top) || 0;
  tlShowPop(key, el, { x: x, y: y, r: 9 }, 'Day ' + d + ', what you wrote',
    'Day ' + d + (row.noBox ? '' : ' &middot; Who God is'),
    row.noBox ? 'The whole story' : (row.reading || 'Day ' + d), row.html);
}

// Under the scene, or above it when there is no room left at the bottom of
// the trail. Full width on a phone, a card beside the trail on a wide screen.
function tlPlacePop() {
  var pop = document.querySelector('#tlStops .tl-pop');
  if (!pop || !tlTrail || !tlTrail.popAt) return;
  if (typeof tlTrail.open === 'number' && tlTrail.pts) {
    var sp = tlTrail.pts[tlTrail.open];
    tlTrail.popAt = { x: sp.x, y: sp.y, r: tlTrail.R };
  } else if (typeof tlTrail.open === 'string') {
    var se = document.querySelector('#tlStops .tl-stone[data-d="' + tlTrail.open.slice(1) + '"]');
    if (se) tlTrail.popAt = { x: parseFloat(se.style.left) || 0, y: parseFloat(se.style.top) || 0, r: 9 };
  }
  var p = tlTrail.popAt, R = p.r, W = tlTrail.W;
  var w = tlTrail.wide ? Math.min(420, W) : W;
  var left = tlTrail.wide ? Math.max(0, Math.min(W - w, p.x - w / 2)) : 0;
  pop.style.width = w + 'px';
  pop.style.left = left + 'px';
  var caret = pop.querySelector('.tl-pop-caret');
  if (caret) caret.style.left = (p.x - left - 8) + 'px';
  var h = pop.offsetHeight;
  var below = p.y + R + 14;
  if (below + h > tlTrail.H + 20 && p.y - R - 14 - h > 0) {
    pop.style.top = (p.y - R - 14 - h) + 'px';
    pop.classList.add('above');
  } else {
    pop.style.top = below + 'px';
    pop.classList.remove('above');
  }
}

function tlClose() {
  var pop = document.querySelector('#tlStops .tl-pop');
  if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
  var open = document.querySelectorAll('#tlStops .tl-stop.open, #tlStops .tl-stone.open');
  for (var k = 0; k < open.length; k++) {
    open[k].classList.remove('open');
    var b = open[k].matches('button') ? open[k] : open[k].querySelector('.tl-medal');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  if (tlTrail) tlTrail.open = null;
}

// "Write one": go to that day and put her in the box.
function tlWrite(d) {
  tlClose();
  if (typeof tlGoWrite === 'function') tlGoWrite(d);
}

// The closing day's stone: go to that day's letter.
function tlGoTo(d) {
  tlClose();
  if (typeof tlGoDay === 'function') tlGoDay(d);
}

// The old card had a button to open the full path. The trail always shows the
// whole story now; this stays so a cached page that still has the button does
// not throw.
function tlToggle() {}
