(function () {
  if (window.__waHook) return;
  window.__waHook = true;

  /* ===== 1. Dark theme by default, first run only ===== */
  try {
    if (!localStorage.getItem('__wa_theme_init')) {
      localStorage.setItem('theme', '"dark"');
      localStorage.setItem('__wa_theme_init', '1');
    }
  } catch (e) {}

  /* ===== 2. Android notifications ===== */
  function send(title, opts) {
    opts = opts || {};
    try { AndroidBridge.showNotification(String(title), String(opts.body || ''), String(opts.tag || '')); } catch (e) {}
  }
  function FakeNotification(title, opts) {
    send(title, opts);
    this.title = title;
    this.onclick = null; this.onclose = null; this.onerror = null; this.onshow = null;
  }
  FakeNotification.permission = 'granted';
  FakeNotification.requestPermission = function (cb) {
    if (typeof cb === 'function') cb('granted');
    return Promise.resolve('granted');
  };
  FakeNotification.prototype.close = function () {};
  FakeNotification.prototype.addEventListener = function () {};
  FakeNotification.prototype.removeEventListener = function () {};
  try { Object.defineProperty(window, 'Notification', { value: FakeNotification, configurable: true, writable: true }); }
  catch (e) { window.Notification = FakeNotification; }
  try {
    ServiceWorkerRegistration.prototype.showNotification = function (t, o) { send(t, o); return Promise.resolve(); };
  } catch (e) {}
  try {
    var origQuery = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = function (d) {
      if (d && d.name === 'notifications') return Promise.resolve({ state: 'granted', onchange: null });
      return origQuery(d);
    };
  } catch (e) {}

  /* ===== 3. CSS (only active after login: html.wa-on) ===== */
  var CSS = `
    html.wa-on, html.wa-on body {
      overflow: hidden !important; width: 100% !important; height: 100% !important;
      overscroll-behavior: none; -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%;
    }
    html.wa-on ::-webkit-scrollbar { display: none !important; }
    html.wa-on #app {
      width: 100vw !important; max-width: 100vw !important; min-width: 0 !important;
      height: 100% !important; overflow: hidden !important;
    }

    /* panes on the path to the open view fill the screen */
    html.wa-on [data-wa-path] {
      width: 100% !important; max-width: none !important; min-width: 0 !important;
      flex: 1 1 0% !important;
    }
    /* everything else side-by-side is hidden */
    html.wa-on [data-wa-hide] { display: none !important; }
    /* right-hand panels (contact info etc.) become full-screen overlays */
    html.wa-on [data-wa-drawer] {
      position: fixed !important; top: 0; left: 0; right: 0; bottom: 0;
      width: 100vw !important; max-width: 100vw !important; min-width: 0 !important;
      z-index: 50 !important; flex: none !important;
      background: var(--app-background, #0f1419);
    }

    /* our back button */
    #wa-back {
      flex: 0 0 auto; width: 40px; height: 40px; margin: 0 2px 0 -4px; border: 0; border-radius: 50%;
      background: transparent; color: inherit; display: flex; align-items: center; justify-content: center;
    }
    #wa-back:active { background: rgba(128,128,128,.28); }
    #wa-back svg { width: 24px; height: 24px; fill: currentColor; }

    /* speed */
    html.wa-on * {
      backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
      box-shadow: none !important; transition-duration: 0ms !important; animation-duration: 0ms !important;
    }
    html.wa-on .message-in [data-testid="msg-container"],
    html.wa-on .message-out [data-testid="msg-container"] { border-radius: 16px !important; }

    /* ---- dark theme ---- */
    html[data-wa-theme="dark"], html[data-wa-theme="dark"] body,
    html[data-wa-theme="dark"] #app, html[data-wa-theme="dark"] .dark {
      --app-background: #0f1419 !important; --background-default: #0f1419 !important;
      --background-default-hover: #1a222c !important; --background-default-active: #1f2935 !important;
      --panel-background: #0f1419 !important; --panel-background-colored: #161c24 !important;
      --panel-header-background: #161c24 !important; --rich-text-panel-background: #161c24 !important;
      --conversation-panel-background: #0b1015 !important; --compose-panel-background: #161c24 !important;
      --compose-input-background: #232d3a !important; --input-background: #232d3a !important;
      --search-container-background: #161c24 !important; --drawer-background: #0f1419 !important;
      --startup-background: #0f1419 !important;
      --incoming-background: #1c2530 !important; --outgoing-background: #0f6b55 !important;
      --teal: #22c58b !important; --unread-marker-background: #22c58b !important;
    }
    html.wa-on[data-wa-theme="dark"] #app { background: #0f1419 !important; }
    html.wa-on[data-wa-theme="dark"] header, html.wa-on[data-wa-theme="dark"] footer { background-color: #161c24 !important; }
    html.wa-on[data-wa-theme="dark"] [data-wa-rail] { background-color: #0f1419 !important; border-right: 1px solid #1d2630; }

    /* ---- light theme ---- */
    html[data-wa-theme="light"], html[data-wa-theme="light"] body,
    html[data-wa-theme="light"] #app, html[data-wa-theme="light"] .light {
      --app-background: #f4f6f8 !important; --background-default: #ffffff !important;
      --panel-header-background: #ffffff !important; --conversation-panel-background: #eef1f4 !important;
      --compose-panel-background: #ffffff !important; --incoming-background: #ffffff !important;
      --outgoing-background: #d3f5e4 !important; --teal: #12a672 !important;
      --unread-marker-background: #12a672 !important;
    }
    html.wa-on[data-wa-theme="light"] header, html.wa-on[data-wa-theme="light"] footer { background-color: #ffffff !important; }
  `;

  function injectStyle() {
    if (document.getElementById('wa-mobile-style')) return;
    var st = document.createElement('style');
    st.id = 'wa-mobile-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ===== 4. Structure detection (no reliance on WhatsApp's ids) =====
     Chat open  = a message box (footer contenteditable) exists.
     Chat list  = #pane-side / chat-list / grid.
     From that "anchor" we climb the DOM; at the level where full-height panes sit
     side by side (rail | list | chat | drawer) we hide the ones we don't want. */
  var BACK_SVG = '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
  var state = { mode: null, anchor: null, branch: null, force: false, themeAt: 0 };

  function composeEl() {
    return document.querySelector('footer [contenteditable="true"], [contenteditable="true"][data-tab="10"]');
  }
  function listEl() {
    return document.querySelector('#pane-side, [data-testid="chat-list"], [role="grid"]');
  }

  function clearMarks() {
    var els = document.querySelectorAll('[data-wa-path],[data-wa-hide],[data-wa-drawer],[data-wa-rail]');
    for (var i = 0; i < els.length; i++) {
      els[i].removeAttribute('data-wa-path'); els[i].removeAttribute('data-wa-hide');
      els[i].removeAttribute('data-wa-drawer'); els[i].removeAttribute('data-wa-rail');
    }
  }

  function bigPane(r) { return r.height >= window.innerHeight * 0.6 && r.width >= 40; }

  function markFrom(anchor, mode) {
    var appEl = document.getElementById('app') || document.body;
    var A = anchor, started = false;
    state.branch = null;
    while (A && A !== appEl && A.parentElement && A.parentElement !== document.body) {
      var P = A.parentElement;
      var ar = A.getBoundingClientRect();
      var sides = [];
      for (var i = 0; i < P.children.length; i++) {
        var S = P.children[i];
        if (S === A) continue;
        var sr = S.getBoundingClientRect();
        if (!bigPane(sr)) continue;
        var before = sr.right <= ar.left + 1;
        var after = sr.left >= ar.right - 1;
        if (before || after) sides.push({ el: S, before: before });
      }
      if (sides.length) started = true;
      if (started) {
        A.setAttribute('data-wa-path', '');
        if (!state.branch) state.branch = A;
        for (var j = 0; j < sides.length; j++) {
          var s = sides[j];
          if (mode === 'chat') {
            if (s.before) s.el.setAttribute('data-wa-hide', '');
            else if (s.el.querySelector('header')) s.el.setAttribute('data-wa-drawer', '');
            else s.el.setAttribute('data-wa-hide', '');
          } else {
            if (s.before) s.el.setAttribute('data-wa-rail', '');
            else s.el.setAttribute('data-wa-hide', '');
          }
        }
      }
      A = P;
    }
  }

  function relayout(mode, anchor) {
    clearMarks();
    void document.body.offsetHeight;           // force natural layout, then measure
    markFrom(anchor, mode);
    state.mode = mode; state.anchor = anchor;
  }

  function detectTheme() {
    var root = document.documentElement, cls = (root.className + ' ' + (document.body ? document.body.className : '')) + '';
    var dark;
    if (/\bdark\b/.test(cls)) dark = true;
    else if (/\blight\b/.test(cls)) dark = false;
    else {
      try {
        var t = JSON.parse(localStorage.getItem('theme') || 'null');
        if (t === 'dark') dark = true; else if (t === 'light') dark = false;
      } catch (e) {}
      if (dark === undefined) dark = !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    }
    root.setAttribute('data-wa-theme', dark ? 'dark' : 'light');
  }

  function ensureBackButton() {
    if (state.mode !== 'chat' || !state.branch) return;
    var header = state.branch.querySelector('header');
    if (!header) return;
    if (header.querySelector('[data-icon*="back"]')) return;   // WhatsApp already shows its own
    if (header.querySelector('#wa-back')) return;
    var b = document.createElement('button');
    b.id = 'wa-back';
    b.setAttribute('aria-label', 'Back');
    b.innerHTML = BACK_SVG;
    b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); window.__waBack(); });
    header.insertBefore(b, header.firstChild);
  }

  function sync() {
    if (!document.body) return;
    var root = document.documentElement;
    var comp = composeEl(), lst = listEl();
    if (!comp && !lst) {                       // QR / loading screen: leave WhatsApp untouched
      if (state.mode !== null) { clearMarks(); state.mode = null; state.anchor = null; }
      root.classList.remove('wa-on');
      return;
    }
    root.classList.add('wa-on');
    if (!comp) state.force = false;

    var mode = (comp && !state.force) ? 'chat' : 'list';
    var anchor = mode === 'chat' ? comp : (lst || comp);
    if (state.mode !== mode || state.anchor !== anchor || !anchor.isConnected) {
      relayout(mode, anchor);
      detectTheme();
    } else if (Date.now() - state.themeAt > 3000) {
      state.themeAt = Date.now();
      detectTheme();
    }
    ensureBackButton();
  }

  /* Android back button calls this. Returns true if it handled the press. */
  window.__waBack = function () {
    if (state.mode !== 'chat') return false;
    var icon = state.branch && state.branch.querySelector('header [data-icon*="back"]');
    if (icon) {
      (icon.closest('button,[role="button"]') || icon).click();
    } else {
      var init = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
      var t = document.activeElement || document.body;
      t.dispatchEvent(new KeyboardEvent('keydown', init));
      t.dispatchEvent(new KeyboardEvent('keyup', init));
    }
    setTimeout(function () {                   // fallback: chat did not close -> just show the list
      if (composeEl()) { state.force = true; schedule(); }
    }, 350);
    return true;
  };

  // after "forcing" the list, tapping a conversation brings the chat back
  document.addEventListener('click', function (e) {
    if (state.force && state.anchor && state.anchor.contains && state.anchor.contains(e.target) &&
        e.target.closest && e.target.closest('[role="listitem"],[role="row"],[tabindex]')) {
      state.force = false; schedule();
    }
  }, true);

  /* debugging helper: run  __waDump()  in chrome://inspect console and send me the output */
  window.__waDump = function () {
    var out = [];
    (function walk(el, d) {
      if (d > 9 || out.length > 400) return;
      var r = el.getBoundingClientRect();
      var cn = (typeof el.className === 'string' && el.className) ? '.' + el.className.split(' ').slice(0, 2).join('.') : '';
      out.push(new Array(d + 1).join(' ') + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cn + ' ' +
        Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) +
        (el.getAttribute('data-testid') ? ' [' + el.getAttribute('data-testid') + ']' : ''));
      for (var i = 0; i < el.children.length; i++) walk(el.children[i], d + 1);
    })(document.getElementById('app') || document.body, 0);
    return out.join('\n');
  };

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; try { sync(); } catch (e) {} });
  }

  injectStyle();
  var observer = new MutationObserver(schedule);
  (function start() {
    if (!document.body) { requestAnimationFrame(start); return; }
    injectStyle();
    schedule();
    observer.observe(document.body, { childList: true, subtree: true });
  })();
})();
