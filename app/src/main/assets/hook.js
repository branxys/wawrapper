(function () {
  if (window.__waHook) return;
  window.__waHook = true;

  /* ===== 1. Tema escuro por padrão (só na primeira vez) ===== */
  try {
    if (!localStorage.getItem('__wa_theme_init')) {
      localStorage.setItem('theme', '"dark"');
      localStorage.setItem('__wa_theme_init', '1');
    }
  } catch (e) {}

  /* ===== 2. Notificações Android ===== */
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

  /* ===== 3. CSS (só ativo depois do login: html.wa-on) ===== */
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
    html.wa-on [data-wa-path] {
      width: 100% !important; max-width: none !important; min-width: 0 !important; flex: 1 1 0% !important;
    }
    html.wa-on [data-wa-hide] { display: none !important; }
    /* barra lateral original: fica fora da tela (usada só como "controle remoto" do dock) */
    html.wa-on [data-wa-rail] {
      position: absolute !important; left: -9999px !important; top: 0 !important;
      width: 56px !important; height: 100% !important;
    }
    /* painéis (configurações, dados do contato, status...) em tela cheia */
    html.wa-on [data-wa-drawer] {
      position: fixed !important; top: 0; left: 0; right: 0; bottom: 0;
      width: 100vw !important; max-width: 100vw !important; min-width: 0 !important;
      height: 100% !important; z-index: 40 !important; flex: none !important;
      transform: none !important; background: var(--app-background, #0f1419);
    }
    html.wa-on [data-wa-scroll] { padding-bottom: 96px !important; box-sizing: border-box; }

    /* botões que adicionamos nos cabeçalhos */
    .wa-hbtn {
      flex: 0 0 auto; width: 40px; height: 40px; margin: 0 4px 0 -4px; border: 0; border-radius: 50%;
      background: transparent; color: inherit; display: flex; align-items: center; justify-content: center; padding: 0;
    }
    .wa-hbtn:active { background: rgba(128,128,128,.28); }
    .wa-hbtn svg { width: 24px; height: 24px; fill: currentColor; }

    /* dock "liquid glass" */
    #wa-dock {
      position: fixed; left: 50%; transform: translateX(-50%);
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      z-index: 30; display: none; gap: 14px;
    }
    html.wa-home #wa-dock { display: flex; }
    html.wa-typing #wa-dock { display: none !important; }
    #wa-dock button {
      width: 54px; height: 54px; border-radius: 50%; padding: 0;
      display: flex; align-items: center; justify-content: center; color: #e9f0f6;
      border: 1px solid rgba(255,255,255,.28);
      background: linear-gradient(145deg, rgba(255,255,255,.26), rgba(255,255,255,.06));
      -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
      box-shadow: 0 10px 24px rgba(0,0,0,.38), inset 0 1px 1px rgba(255,255,255,.45), inset 0 -10px 18px rgba(255,255,255,.05);
    }
    #wa-dock button:active { transform: scale(.94); }
    #wa-dock button.on {
      color: #fff; border-color: rgba(120,255,200,.55);
      background: linear-gradient(145deg, rgba(34,197,139,.92), rgba(16,130,95,.70));
      box-shadow: 0 10px 26px rgba(34,197,139,.38), inset 0 1px 1px rgba(255,255,255,.55);
    }
    #wa-dock svg { width: 25px; height: 25px; fill: currentColor; }
    html[data-wa-theme="light"] #wa-dock button { color: #1b2a36; border-color: rgba(0,0,0,.10);
      background: linear-gradient(145deg, rgba(255,255,255,.85), rgba(255,255,255,.45)); }
    html[data-wa-theme="light"] #wa-dock button.on { color: #fff; }

    html.wa-on .message-in [data-testid="msg-container"],
    html.wa-on .message-out [data-testid="msg-container"] { border-radius: 16px !important; }

    /* ---- tema escuro ---- */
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

    /* ---- tema claro ---- */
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

  /* ===== 4. Ícones ===== */
  var ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
  var ICON_MENU = '<svg viewBox="0 0 24 24"><path d="M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z"/></svg>';
  var TABS = [
    { k: 'chats', re: /chat/i, idx: 0,
      svg: '<path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/>' },
    { k: 'calls', re: /call|phone/i, idx: 1,
      svg: '<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/>' },
    { k: 'status', re: /status/i, idx: 2,
      svg: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="13 4"/><circle cx="12" cy="12" r="3"/>' },
    { k: 'communities', re: /communit/i, idx: 4,
      svg: '<path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>' }
  ];

  /* ===== 5. Estado e detecção (sem depender de ids do WhatsApp) ===== */
  var state = {
    loggedIn: false, mode: null, branch: null, force: false, themeAt: 0,
    rail: null, right: null, rightBase: 0, lastList: null,
    drawers: [], tab: 0
  };

  function composeEl() {
    return document.querySelector('footer [contenteditable="true"], [contenteditable="true"][data-tab="10"]');
  }
  function listEl() {
    return document.querySelector('#pane-side, [data-testid="chat-list"], [role="grid"]');
  }
  function qrVisible() {
    var c = document.querySelector('canvas');
    return !!((c && c.width > 120) || document.querySelector('[data-ref]'));
  }

  function clearMarks() {
    var els = document.querySelectorAll('[data-wa-path],[data-wa-hide],[data-wa-drawer],[data-wa-rail],[data-wa-scroll]');
    for (var i = 0; i < els.length; i++) {
      els[i].removeAttribute('data-wa-path'); els[i].removeAttribute('data-wa-hide');
      els[i].removeAttribute('data-wa-drawer'); els[i].removeAttribute('data-wa-rail');
      els[i].removeAttribute('data-wa-scroll');
    }
  }

  /* Sobe a partir de "anchor". No nível onde painéis de altura total ficam lado a lado
     (barra | lista | conversa), esconde o que não queremos. */
  function markFrom(anchor, mode) {
    var appEl = document.getElementById('app') || document.body;
    var H = window.innerHeight;
    var A = anchor, started = false;
    state.branch = null;
    if (mode === 'list') state.rail = null;
    while (A && A !== appEl && A.parentElement && A.parentElement !== document.body) {
      var P = A.parentElement, ar = A.getBoundingClientRect(), sides = [], real = false;
      for (var i = 0; i < P.children.length; i++) {
        var S = P.children[i];
        if (S === A) continue;
        var sr = S.getBoundingClientRect();
        if (sr.width <= 0 || sr.height < H * 0.6) continue;
        var thin = sr.width < 40, before, after;
        if (thin) { before = (sr.left + sr.width / 2) < (ar.left + ar.width / 2); after = !before; }
        else { before = sr.right <= ar.left + 1; after = sr.left >= ar.right - 1; }
        if (!before && !after) continue;
        sides.push({ el: S, before: before, thin: thin });
        if (!thin) real = true;
      }
      if (real) started = true;
      if (started) {
        A.setAttribute('data-wa-path', '');
        if (!state.branch) state.branch = A;
        for (var j = 0; j < sides.length; j++) {
          var s = sides[j];
          if (mode === 'chat') {
            if (s.before || s.thin) s.el.setAttribute('data-wa-hide', '');
          } else if (s.before) {
            s.el.setAttribute('data-wa-rail', '');
            if (!s.thin && !state.rail) state.rail = s.el;
          } else {
            s.el.setAttribute('data-wa-hide', '');
            if (!s.thin && !state.right) {
              state.right = s.el;
              state.rightBase = s.el.querySelectorAll('header').length;
            }
          }
        }
      }
      A = P;
    }
    if (mode === 'list') { state.right = state.right || null; }
  }

  function relayout(mode, anchor, lst) {
    clearMarks();
    if (mode === 'list') { state.right = null; }
    void document.body.offsetHeight;                 // força layout natural e mede
    markFrom(anchor, mode);
    if (mode === 'list' && lst) lst.setAttribute('data-wa-scroll', '');
    state.mode = mode;
  }

  function detectTheme() {
    var root = document.documentElement;
    var cls = root.className + ' ' + (document.body ? document.body.className : '');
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

  /* ===== 6. Botões nativos: achar, clicar, fechar ===== */
  var NATIVE_RE = /back|close|(^|[-_])x([-_]|$)|^x/i;
  function nativeIcon(header) {
    if (!header) return null;
    var ics = header.querySelectorAll('[data-icon]');
    for (var i = 0; i < ics.length; i++) {
      if (NATIVE_RE.test(ics[i].getAttribute('data-icon') || '')) return ics[i];
    }
    return null;
  }
  function pressEscape() {
    var init = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
    var t = document.activeElement || document.body;
    t.dispatchEvent(new KeyboardEvent('keydown', init));
    t.dispatchEvent(new KeyboardEvent('keyup', init));
  }
  function closePane(pane) {
    var header = pane && pane.querySelector('header');
    var ic = nativeIcon(header);
    if (ic) (ic.closest('button,[role="button"]') || ic).click(); else pressEscape();
  }

  function railItems() {
    var r = state.rail;
    if (!r || !r.isConnected) return [];
    var cand = r.querySelectorAll('button,[role="button"],[role="tab"],a[href],[role="link"]');
    var out = [];
    for (var i = 0; i < cand.length; i++) {
      var el = cand[i];
      if (!(el.matches('[data-icon]') || el.querySelector('svg,img,[data-icon]'))) continue;
      var inside = false;
      for (var k = 0; k < out.length; k++) if (out[k].contains(el)) { inside = true; break; }
      if (!inside) out.push(el);
    }
    return out;
  }
  function iconName(el) {
    var n = el.getAttribute('data-icon');
    if (n) return n;
    var d = el.querySelector('[data-icon]');
    return d ? (d.getAttribute('data-icon') || '') : '';
  }
  function goTab(i) {
    var items = railItems(), t = TABS[i], el = null;
    for (var k = 0; k < items.length; k++) if (t.re.test(iconName(items[k]))) { el = items[k]; break; }
    if (!el) el = items[t.idx] || (i === 3 ? items[3] : null);
    if (el) { el.click(); state.tab = i; markDock(); }
  }
  function openSettings() {
    var items = railItems(), el = null;
    for (var k = 0; k < items.length; k++) if (/setting|profile|avatar/i.test(iconName(items[k]))) { el = items[k]; break; }
    if (!el && items.length) el = items[items.length - 1];
    if (el) el.click();
  }

  /* ===== 7. Painéis em tela cheia (configurações, dados do contato, status...) ===== */
  function scanOverlays() {
    var out = [], H = window.innerHeight, W = window.innerWidth;
    var appEl = document.getElementById('app') || document.body;
    var comp = composeEl(), lst = listEl();
    var heads = document.querySelectorAll('header');
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      if (h.getClientRects().length === 0) continue;
      var P = h;
      while (P && P !== document.body && P !== appEl && P.offsetHeight < H * 0.9) P = P.parentElement;
      if (!P || P === document.body || P === appEl) continue;
      // sobe até a raiz do painel (enquanto o pai também é alto e não é um painel base)
      while (P.parentElement && P.parentElement !== appEl && P.parentElement !== document.body &&
             P.parentElement.offsetHeight >= H * 0.9 &&
             !(comp && P.parentElement.contains(comp)) && !(lst && P.parentElement.contains(lst)) &&
             !(state.branch && P.parentElement.contains(state.branch))) {
        P = P.parentElement;
      }
      if ((comp && P.contains(comp)) || (lst && P.contains(lst))) continue;
      if (state.branch && (P === state.branch || P.contains(state.branch))) continue;
      if (P.offsetWidth < 120) continue;
      var overlayish = true;
      if (state.branch && state.branch.contains(P)) {
        var pos = getComputedStyle(P).position;
        var pd = P.parentElement ? getComputedStyle(P.parentElement).display : '';
        overlayish = (pos === 'absolute' || pos === 'fixed') || (P.offsetWidth < W * 0.8 && pd.indexOf('flex') >= 0);
      }
      if (!overlayish) continue;
      if (out.indexOf(P) < 0) out.push(P);
    }
    // remove marcas antigas que não valem mais
    var old = document.querySelectorAll('[data-wa-drawer]');
    for (var j = 0; j < old.length; j++) if (out.indexOf(old[j]) < 0) old[j].removeAttribute('data-wa-drawer');
    for (var m = 0; m < out.length; m++) out[m].setAttribute('data-wa-drawer', '');
    state.drawers = out;
  }

  /* ===== 8. Botões extras (voltar / menu / dock) ===== */
  function makeBtn(cls, svg, label, fn) {
    var b = document.createElement('button');
    b.className = cls; b.setAttribute('aria-label', label); b.innerHTML = svg;
    b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); fn(); });
    return b;
  }
  function ensureBack(header, fn) {
    if (!header || header.querySelector('.wa-hbtn') || nativeIcon(header)) return;
    header.insertBefore(makeBtn('wa-hbtn wa-back', ICON_BACK, 'Voltar', fn), header.firstChild);
  }
  function ensureMenu(header) {
    if (!header || header.querySelector('.wa-hbtn')) return;
    header.insertBefore(makeBtn('wa-hbtn wa-menu', ICON_MENU, 'Menu', openSettings), header.firstChild);
  }
  function ensureDock() {
    if (document.getElementById('wa-dock')) return;
    var d = document.createElement('div');
    d.id = 'wa-dock';
    TABS.forEach(function (t, i) {
      var b = document.createElement('button');
      b.setAttribute('aria-label', t.k);
      b.innerHTML = '<svg viewBox="0 0 24 24">' + t.svg + '</svg>';
      b.addEventListener('click', function (e) { e.preventDefault(); goTab(i); });
      d.appendChild(b);
    });
    document.body.appendChild(d);
    markDock();
  }
  function markDock() {
    var d = document.getElementById('wa-dock');
    if (!d) return;
    for (var i = 0; i < d.children.length; i++) d.children[i].className = (i === state.tab) ? 'on' : '';
  }

  /* ===== 9. Sincronização principal ===== */
  function cleanup() {
    var root = document.documentElement;
    clearMarks();
    root.classList.remove('wa-on', 'wa-home');
    state.mode = null; state.branch = null; state.drawers = [];
  }

  function sync() {
    if (!document.body) return;
    var root = document.documentElement;
    var comp = composeEl(), lst = listEl();

    if (!state.loggedIn) {
      if (!comp && !lst) { cleanup(); return; }       // tela do QR: não mexe em nada
      state.loggedIn = true;
    } else if (!comp && !lst && qrVisible()) {
      state.loggedIn = false; cleanup(); return;
    }
    root.classList.add('wa-on');
    if (lst) state.lastList = lst;

    var right = (state.right && state.right.isConnected) ? state.right : null;
    var detail = !comp && right && right.querySelectorAll('header').length > state.rightBase;
    if (state.force && !comp && !detail) state.force = false;

    var mode, anchor;
    if (comp && !state.force) { mode = 'chat'; anchor = comp; }
    else if (detail && !state.force) { mode = 'chat'; anchor = right; }
    else {
      mode = 'list';
      anchor = lst || (state.lastList && state.lastList.isConnected ? state.lastList : null);
    }

    if (anchor && (state.mode !== mode || !state.branch || !state.branch.isConnected)) {
      relayout(mode, anchor, mode === 'list' ? (lst || state.lastList) : null);
      detectTheme();
    } else if (Date.now() - state.themeAt > 3000) {
      state.themeAt = Date.now(); detectTheme();
    }
    if (!state.branch) return;

    scanOverlays();
    root.classList.toggle('wa-home', state.mode === 'list' && state.drawers.length === 0);

    var header = state.branch.querySelector('header');
    if (state.mode === 'chat') ensureBack(header, function () { window.__waBack(); });
    else ensureMenu(header);
    for (var i = 0; i < state.drawers.length; i++) {
      (function (P) { ensureBack(P.querySelector('header'), function () { closePane(P); }); })(state.drawers[i]);
    }
    ensureDock();
  }

  /* Botão voltar do Android. Retorna true se tratou o clique. */
  window.__waBack = function () {
    if (state.drawers.length) { closePane(state.drawers[state.drawers.length - 1]); return true; }
    if (state.mode === 'chat') {
      closePane(state.branch);
      setTimeout(function () {                         // se não fechou, só mostra a lista
        if (composeEl() || (state.right && state.right.isConnected &&
            state.right.querySelectorAll('header').length > state.rightBase)) { state.force = true; schedule(0); }
      }, 350);
      return true;
    }
    if (state.mode === 'list' && state.tab !== 0) { goTab(0); return true; }
    return false;
  };

  // depois de "forçar" a lista, tocar numa conversa traz o chat de volta
  document.addEventListener('click', function (e) {
    if (state.force && state.branch && state.branch.contains(e.target) &&
        e.target.closest && e.target.closest('[role="listitem"],[role="row"],[tabindex]')) {
      state.force = false; schedule(0);
    }
  }, true);

  // esconde o dock enquanto o teclado está aberto
  function typingFlag(on) {
    return function (e) {
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))
        document.documentElement.classList.toggle('wa-typing', on);
    };
  }
  document.addEventListener('focusin', typingFlag(true), true);
  document.addEventListener('focusout', typingFlag(false), true);

  /* depuração: no console do chrome://inspect rode  __waDump()  e me envie o resultado */
  window.__waDump = function () {
    var out = [];
    (function walk(el, d) {
      if (d > 9 || out.length > 400) return;
      var r = el.getBoundingClientRect();
      var cn = (typeof el.className === 'string' && el.className) ? '.' + el.className.split(' ').slice(0, 2).join('.') : '';
      out.push(new Array(d + 1).join(' ') + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cn + ' ' +
        Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) +
        (el.getAttribute('data-testid') ? ' [' + el.getAttribute('data-testid') + ']' : '') +
        (el.getAttribute('data-icon') ? ' <' + el.getAttribute('data-icon') + '>' : ''));
      for (var i = 0; i < el.children.length; i++) walk(el.children[i], d + 1);
    })(document.getElementById('app') || document.body, 0);
    return out.join('\n');
  };

  /* ===== 10. Observador leve (ignora digitação) ===== */
  var timer = null;
  function schedule(delay) {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      requestAnimationFrame(function () { try { sync(); } catch (e) {} });
    }, delay == null ? 100 : delay);
  }

  injectStyle();

  /* Só reage a mudanças estruturais (cabeçalho, rodapé, lista, QR). Mensagens chegando,
     ticks, digitação e rolagem NÃO disparam o sync — era isso que deixava tudo lento. */
  var STRUCT = 'header,footer,#pane-side,[data-testid="chat-list"],canvas,[data-ref]';
  function structural(n) {
    if (n.nodeType !== 1) return false;
    var tg = n.tagName;
    if (tg === 'HEADER' || tg === 'FOOTER' || tg === 'CANVAS') return true;
    if (n.id === 'pane-side' || n.id === 'app') return true;
    return !!(n.querySelector && n.querySelector(STRUCT));
  }
  var observer = new MutationObserver(function (recs) {
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i], k;
      for (k = 0; k < r.addedNodes.length; k++) if (structural(r.addedNodes[k])) { schedule(120); return; }
      for (k = 0; k < r.removedNodes.length; k++) if (structural(r.removedNodes[k])) { schedule(120); return; }
    }
  });
  (function start() {
    if (!document.body) { requestAnimationFrame(start); return; }
    injectStyle();
    schedule(0);
    observer.observe(document.body, { childList: true, subtree: true });
    setInterval(function () { if (!document.hidden) schedule(0); }, 2000);   // rede de segurança
  })();
})();
