/* Email signup protection (December 29, 2026).
 *
 * Every email signup form on the site sends through hlwSubscribe(payload, form)
 * instead of calling fetch('/api/subscribe') itself. It:
 *   - gets a fresh Cloudflare Turnstile token just before sending (the widget
 *     stays hidden unless Cloudflare needs the reader to tick a box),
 *   - adds a hidden "website" field to the form that people never see; bots
 *     that fill in every field give themselves away,
 *   - sends the page path so signups can be traced to the form they came from.
 * It returns the fetch Response, so existing .then(r => r.json()) chains keep
 * working. If the server turns the signup down it shows a short note and the
 * promise rejects, so a page never says "Sent!" for a signup that didn't go.
 */
(function () {
  var SITEKEY = '0x4AAAAAADWH0XKiWPSwgeOy';
  var apiPromise = null;

  function loadTurnstile() {
    if (window.turnstile && window.turnstile.render) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve) {
      var existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
      var waited = 0;
      function poll() {
        if (window.turnstile && window.turnstile.render) return resolve();
        waited += 100;
        if (waited > 10000) return resolve();
        setTimeout(poll, 100);
      }
      if (!existing) {
        var s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        document.head.appendChild(s);
      }
      poll();
    });
    return apiPromise;
  }

  var box = null;
  function widgetBox() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'hlw-captcha-box';
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99999;';
    document.body.appendChild(box);
    return box;
  }

  function getToken() {
    return loadTurnstile().then(function () {
      return new Promise(function (resolve) {
        if (!window.turnstile || !window.turnstile.render) return resolve('');
        var settled = false;
        var id = null;
        function finish(t) {
          if (settled) return;
          settled = true;
          setTimeout(function () { try { if (id !== null) turnstile.remove(id); } catch (e) {} }, 0);
          resolve(t || '');
        }
        try {
          id = turnstile.render(widgetBox(), {
            sitekey: SITEKEY,
            appearance: 'interaction-only',
            callback: finish,
            'error-callback': function () { finish(''); },
            'timeout-callback': function () { finish(''); }
          });
        } catch (e) { finish(''); return; }
        // Leave time for a reader who has to tick the box, then send anyway.
        // The server has the final say.
        setTimeout(function () { finish(''); }, 30000);
      });
    });
  }

  function trapFor(form) {
    if (!form || !form.querySelector) return null;
    var trap = form.querySelector('input[name="website"]');
    if (trap) return trap;
    var wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = 'position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden;';
    wrap.innerHTML = '<label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(wrap);
    return wrap.querySelector('input');
  }

  function note(msg) {
    var el = document.getElementById('hlwSignupNote');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hlwSignupNote';
      el.setAttribute('role', 'alert');
      el.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:99999;' +
        'background:#1f2937;color:#fff;padding:12px 18px;border-radius:6px;font:14px/1.4 -apple-system,sans-serif;' +
        'max-width:90%;box-shadow:0 4px 14px rgba(0,0,0,.2);';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.display = 'none'; }, 7000);
  }

  window.hlwSubscribe = function (payload, form) {
    var data = {};
    for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) data[k] = payload[k];
    var trap = trapFor(form);
    data.website = trap ? trap.value : '';
    data.page = location.pathname;
    return getToken().then(function (token) {
      data['cf-turnstile-response'] = token;
      return fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    }).then(function (r) {
      if (r.ok) return r;
      return r.json().catch(function () { return {}; }).then(function (d) {
        var msg = (d && d.error) || 'Something went wrong. Please try again.';
        note(msg);
        throw new Error(msg);
      });
    });
  };

  // Challenge signup pages (December 31, 2026): a fresh token for each try,
  // because a page's own widget token is used up after one try and the top
  // form on most challenge pages has no widget of its own. Falls back to the
  // page widget's token if a fresh one can't be had.
  window.hlwChallengeToken = function (fallback) {
    return getToken().then(function (t) { return t || fallback || ''; });
  };

  // Put the hidden field in every signup form as soon as the page is ready,
  // so a bot driving the page sees it before it submits.
  function addTraps() {
    var forms = document.querySelectorAll('form');
    for (var i = 0; i < forms.length; i++) {
      if (forms[i].querySelector('input[type="email"]')) trapFor(forms[i]);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addTraps);
  else addTraps();
})();
