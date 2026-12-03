// XMAS-2026: December 2026 Christmas layer for every page except the homepage
// (the homepage carries its own copy inline, marked XMAS-2026 in index.html).
//
// Does three things, only between Dec 1 and Dec 31, 2026 (Eastern time):
//   1. a pine garland band under the header
//   2. a pine band with "Merry Christmas" above the footer
//   3. a small gold star before each section eyebrow
//
// It switches itself off on January 1. To remove it for good: delete this file,
// delete the <script src="/js/xmas-2026.js"> line (marked XMAS-2026) from the
// pages, scripts/publish_queue.py and functions/blog/[[path]].js.
(function () {
  try {
    var today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
    if (today < '2026-12-01' || today > '2026-12-31') return;
  } catch (e) { return; }

  // The homepage has its own static copy of this layer.
  if (document.getElementById('xmas-2026')) return;
  if (document.getElementById('xmas-2026-js')) return;

  var tile = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='34'%3E%3Cpath d='M0 8Q18 28 36 8Q54 28 72 8' fill='none' stroke='%23c8a365' stroke-width='1.6'/%3E%3Ccircle cx='18' cy='17' r='3' fill='%23b85638'/%3E%3Ccircle cx='54' cy='17' r='3' fill='%23b85638'/%3E%3Ccircle cx='0' cy='8' r='3' fill='%23c8a365'/%3E%3Ccircle cx='72' cy='8' r='3' fill='%23c8a365'/%3E%3Cpath d='M36 1L38 6L43 8L38 10L36 15L34 10L29 8L34 6Z' fill='%23c8a365'/%3E%3C/svg%3E";

  function flakes(dots, r) {
    return dots.map(function (d) {
      return 'radial-gradient(circle at ' + d[0] + 'px ' + d[1] + 'px,rgba(200,163,101,.7) 0 ' + r + 'px,rgba(200,163,101,0) ' + (r + 1) + 'px)';
    }).join(',');
  }

  var css = [
    '.xmas-band{height:34px;background:#2f5d3a url("' + tile + '") repeat-x center;}',
    '.xmas-greeting{position:relative;background:#2f5d3a;text-align:center;padding:64px 20px 56px;}',
    '.xmas-greeting::before{content:"";position:absolute;left:0;right:0;top:0;height:34px;background:url("' + tile + '") repeat-x center;}',
    ".xmas-greeting p{margin:0;font-family:'Lora',serif;font-size:clamp(20px,3vw,26px);line-height:1.5;color:#faf6ef;}",
    '.xmas-greeting p::before,.xmas-greeting p::after{content:"✦";color:#c8a365;font-size:.7em;margin:0 14px;vertical-align:middle;}',
    '.section-eyebrow::before{content:"✦ ";color:#c8a365;}',
    // Dashboard: a quiet personal line under "Hey [name]."
    ".xmas-dash-line{margin:2px 0 8px;font-family:'Lora',serif;font-style:italic;font-size:18px;color:#2f5d3a;}",
    '.xmas-dash-line::before{content:"✦";color:#c8a365;font-size:.75em;margin-right:10px;}',
    '.xmas-dash-line::after{content:"✦";color:#c8a365;font-size:.75em;margin-left:10px;}',
    // Built to Shine page: slow gold flakes over the cream hero (white would not show)
    '.bts-hero{position:relative;overflow:hidden;}',
    '.bts-hero>.wrap{position:relative;z-index:2;}',
    '.bts-hero::before,.bts-hero::after{content:"";position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none;z-index:1;}',
    '.bts-hero::before{background-image:' + flakes([[40, 30], [130, 150], [220, 60], [310, 210], [90, 280], [260, 340], [370, 110], [180, 250]], 3) + ';background-size:400px 400px;animation:xmasGoldA 22s linear infinite;}',
    '.bts-hero::after{background-image:' + flakes([[30, 60], [110, 200], [200, 20], [260, 140], [70, 260], [160, 120], [240, 280]], 2) + ';background-size:300px 300px;opacity:.8;animation:xmasGoldB 13s linear infinite;}',
    '@keyframes xmasGoldA{to{background-position:0 400px;}}',
    '@keyframes xmasGoldB{to{background-position:0 300px;}}',
    '@media (prefers-reduced-motion:reduce){.bts-hero::before,.bts-hero::after{animation:none!important;}}'
  ].join('\n');

  var style = document.createElement('style');
  style.id = 'xmas-2026-js';
  style.textContent = css;
  document.head.appendChild(style);

  function build() {
    var head = document.querySelector('header.masthead');
    if (head && !document.querySelector('.xmas-band')) {
      var band = document.createElement('div');
      band.className = 'xmas-band';
      band.setAttribute('aria-hidden', 'true');
      head.parentNode.insertBefore(band, head.nextSibling);
    }
    var foot = document.querySelector('footer.site-foot');
    if (foot && !document.querySelector('.xmas-greeting')) {
      var g = document.createElement('div');
      g.className = 'xmas-greeting';
      var p = document.createElement('p');
      p.textContent = 'Merry Christmas from my house to yours. — Heather';
      g.appendChild(p);
      foot.parentNode.insertBefore(g, foot);
    }
  }
  // Dashboard: "Merry Christmas, [name]." under each "Hey [name]." heading.
  // The name is filled in later by the dashboard, so follow the heading's name.
  function dashLines() {
    ['homeGreeting', 'bgUserName'].forEach(function (id) {
      var em = document.getElementById(id);
      if (!em || !em.parentNode || em.parentNode.nextElementSibling && em.parentNode.nextElementSibling.className === 'xmas-dash-line') return;
      var line = document.createElement('p');
      line.className = 'xmas-dash-line';
      function sync() {
        var n = (em.textContent || '').trim();
        line.textContent = (n && n !== 'friend') ? 'Merry Christmas, ' + n + '.' : 'Merry Christmas.';
      }
      sync();
      em.parentNode.parentNode.insertBefore(line, em.parentNode.nextSibling);
      new MutationObserver(sync).observe(em, { childList: true, characterData: true, subtree: true });
    });
  }
  var buildBase = build;
  build = function () { buildBase(); dashLines(); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
