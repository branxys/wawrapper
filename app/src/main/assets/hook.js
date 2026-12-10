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
    /* transições curtas = interface bem mais ágil em celulares fracos (não zera, para o WhatsApp ainda receber transitionend) */
    html.wa-on *, html.wa-on *::before, html.wa-on *::after {
      transition-duration: .01s !important; transition-delay: 0s !important; scroll-behavior: auto !important;
    }
    html.wa-on #app {
      width: 100vw !important; max-width: 100vw !important; min-width: 0 !important;
      height: 100% !important; overflow: hidden !important;
    }
    html.wa-on [data-wa-path] {
      width: 100% !important; max-width: none !important; min-width: 0 !important; flex: 1 1 0% !important;
    }
    html.wa-on [data-wa-hide] { display: none !important; }
    html.wa-on [role="separator"], html.wa-on [data-testid*="resizer"], html.wa-on [data-testid*="splitter"] { display: none !important; }
    /* listras: bordas/sombras laterais e pseudo-elementos finos em painéis de altura total */
    html.wa-on [data-wa-nb] { border-left: 0 !important; border-right: 0 !important; box-shadow: none !important; outline: 0 !important; }
    html.wa-on [data-wa-nopseudo]::before, html.wa-on [data-wa-nopseudo]::after { display: none !important; }
    /* barra lateral original: fica fora da tela (usada só como "controle remoto" do dock) */
    html.wa-on [data-wa-rail] {
      position: absolute !important; left: -9999px !important; top: 0 !important;
      width: 56px !important; height: 100% !important;
    }
    /* painéis (configurações, dados do contato...) em tela cheia */
    html.wa-on [data-wa-notf] {
      transform: none !important; filter: none !important; perspective: none !important; contain: none !important;
      will-change: auto !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
    }
    html.wa-on [data-wa-drawer] {
      position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important;
      width: 100vw !important; max-width: 100vw !important; min-width: 0 !important;
      height: 100% !important; max-height: none !important; margin: 0 !important;
      border: 0 !important; box-shadow: none !important; z-index: 40 !important; flex: none !important;
      transform: none !important; opacity: 1 !important; visibility: visible !important;
    }
    html.wa-on [data-wa-drawer][data-wa-bg] { background: var(--app-background, #0f1419) !important; }
    html.wa-on [data-wa-drawer][data-wa-nohdr] { padding-top: 56px !important; box-sizing: border-box !important; }
    html.wa-on [data-wa-chain] {
      width: 100% !important; max-width: none !important; min-width: 0 !important;
      left: 0 !important; right: 0 !important; margin-left: 0 !important; margin-right: 0 !important;
      transform: none !important; border-left: 0 !important; border-right: 0 !important; box-shadow: none !important;
    }
    html.wa-on [data-wa-scroll] { padding-bottom: 96px !important; box-sizing: border-box; }

    /* botões que adicionamos nos cabeçalhos */
    .wa-hbtn {
      flex: 0 0 auto; width: 40px; height: 40px; margin: 0 4px 0 -4px; border: 0; border-radius: 50%;
      background: transparent; color: inherit; display: flex; align-items: center; justify-content: center; padding: 0;
    }
    .wa-hbtn:active { background: rgba(128,128,128,.28); }
    .wa-hbtn svg { width: 24px; height: 24px; fill: currentColor; }

    /* botão voltar flutuante (painéis sem cabeçalho próprio) */
    #wa-fback {
      position: fixed; top: 8px; left: 8px; width: 40px; height: 40px; border-radius: 50%; padding: 0; z-index: 60;
      display: none; align-items: center; justify-content: center; color: #e9f0f6;
      border: 1px solid rgba(255,255,255,.22); background: rgba(40,50,62,.72);
    }
    #wa-fback svg { width: 24px; height: 24px; fill: currentColor; }
    html.wa-fb #wa-fback { display: flex; }
    html[data-wa-theme="light"] #wa-fback { color: #1b2a36; background: rgba(255,255,255,.85); border-color: rgba(0,0,0,.1); }

    /* dock "liquid glass" */
    #wa-dock {
      position: fixed; left: 50%; transform: translateX(-50%);
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      z-index: 50; display: none; gap: 16px;
    }
    html.wa-home #wa-dock { display: flex; }
    html.wa-typing #wa-dock { display: none !important; }
    #wa-dock button {
      width: 58px; height: 58px; border-radius: 50%; padding: 0; position: relative; overflow: hidden;
      display: flex; align-items: center; justify-content: center; color: #e9f0f6;
      border: 1px solid rgba(255,255,255,.30);
      background: linear-gradient(150deg, rgba(255,255,255,.30), rgba(255,255,255,.07) 55%, rgba(255,255,255,.14));
      -webkit-backdrop-filter: blur(10px) saturate(1.5); backdrop-filter: blur(10px) saturate(1.5);
      box-shadow: 0 10px 24px rgba(0,0,0,.40), inset 0 1.5px 1px rgba(255,255,255,.55), inset 0 -8px 14px rgba(255,255,255,.06);
    }
    #wa-dock button::before {
      content: ''; position: absolute; left: 12%; right: 12%; top: 5%; height: 42%; border-radius: 50%;
      background: linear-gradient(180deg, rgba(255,255,255,.38), rgba(255,255,255,0)); pointer-events: none;
    }
    #wa-dock button:active { transform: scale(.93); }
    #wa-dock button.on {
      color: #fff; border-color: rgba(120,255,200,.60);
      background: linear-gradient(150deg, rgba(34,197,139,.95), rgba(16,130,95,.72));
      box-shadow: 0 10px 26px rgba(34,197,139,.40), inset 0 1.5px 1px rgba(255,255,255,.6);
    }
    #wa-dock svg { width: 26px; height: 26px; fill: currentColor; position: relative; }
    html[data-wa-theme="light"] #wa-dock button { color: #1b2a36; border-color: rgba(0,0,0,.10);
      background: linear-gradient(150deg, rgba(255,255,255,.92), rgba(255,255,255,.50)); }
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
  /* strict = nome exato do ícone (busca global); re = busca dentro da barra lateral; idx = posição de reserva */
  var TABS = [
    { k: 'chats', re: /chat/i, strict: /^chats?(-|$)/i, idx: 0,
      svg: '<path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/>' },
    { k: 'calls', re: /call|phone/i, strict: /^(calls?|phone)(-|$)/i, idx: 1,
      svg: '<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/>' },
    { k: 'stories', re: /status/i, strict: /^status(-|$)/i, idx: 2,
      svg: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="13 4"/><circle cx="12" cy="12" r="3"/>' }
  ];

  /* ===== 5. Estado e detecção (sem depender de ids do WhatsApp) ===== */
  var state = {
    loggedIn: false, mode: null, branch: null, force: false, themeAt: 0,
    rail: null, right: null, rightBase: 0, lastList: null,
    drawer: null, drawerNative: false, chain: [], modal: false, tab: 0, sweepTimers: []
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
  function ours(el) { return !!(el && el.closest && el.closest('#wa-dock,#wa-fback')); }

  /* marcas do layout (as marcas de gaveta têm ciclo de vida próprio) */
  function clearMarks() {
    var els = document.querySelectorAll('[data-wa-path],[data-wa-hide],[data-wa-rail],[data-wa-scroll],[data-wa-nb],[data-wa-nopseudo]');
    for (var i = 0; i < els.length; i++) {
      els[i].removeAttribute('data-wa-path'); els[i].removeAttribute('data-wa-hide');
      els[i].removeAttribute('data-wa-rail'); els[i].removeAttribute('data-wa-scroll');
      els[i].removeAttribute('data-wa-nb'); els[i].removeAttribute('data-wa-nopseudo');
    }
  }
  function clearDrawerMarks() {
    var els = document.querySelectorAll('[data-wa-drawer],[data-wa-chain],[data-wa-notf]');
    for (var i = 0; i < els.length; i++) {
      els[i].removeAttribute('data-wa-drawer'); els[i].removeAttribute('data-wa-chain');
      els[i].removeAttribute('data-wa-notf'); els[i].removeAttribute('data-wa-bg');
      els[i].removeAttribute('data-wa-nohdr');
    }
    state.drawer = null; state.chain = []; state.drawerNative = false;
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
  }

  function relayout(mode, anchor, lst) {
    clearMarks();
    if (mode === 'list') { state.right = null; }
    void document.body.offsetHeight;                 // força layout natural e mede
    markFrom(anchor, mode);
    if (mode === 'list' && lst) lst.setAttribute('data-wa-scroll', '');
    state.mode = mode;
    scheduleSweep();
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
  /* ícone de voltar/fechar no topo de um painel, com ou sem <header> */
  function findNative(pane) {
    if (!pane) return null;
    var ics = pane.querySelectorAll('[data-icon]');
    for (var i = 0; i < ics.length; i++) {
      if (!NATIVE_RE.test(ics[i].getAttribute('data-icon') || '')) continue;
      var r = ics[i].getBoundingClientRect();
      if (r.width > 0 && r.top < 140) return ics[i];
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
    var ic = pane && (nativeIcon(pane.querySelector('header')) || findNative(pane));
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
  /* reserva: procura o ícone em qualquer lugar da página (fora da lista e da conversa) */
  function globalIcon(rx) {
    var ics = document.querySelectorAll('[data-icon]');
    var lst = state.lastList;
    for (var i = 0; i < ics.length; i++) {
      var n = ics[i].getAttribute('data-icon') || '';
      if (!rx.test(n)) continue;
      if (lst && lst.contains(ics[i])) continue;
      var b = ics[i].closest('button,[role="button"],[role="tab"],a,[role="link"]');
      if (b) return b;
    }
    return null;
  }
  function goTab(i) {
    var items = railItems(), t = TABS[i], el = null;
    for (var k = 0; k < items.length; k++) if (t.re.test(iconName(items[k]))) { el = items[k]; break; }
    if (!el) el = globalIcon(t.strict);
    if (!el) el = items[t.idx] || null;
    if (el) { el.click(); state.tab = i; state.force = false; markDock(); schedule(60); }
  }
  function openSettings() {
    var run = function () {
      var items = railItems(), el = null;
      for (var k = 0; k < items.length; k++) if (/setting|profile|avatar/i.test(iconName(items[k]))) { el = items[k]; break; }
      if (!el) el = globalIcon(/^settings?(-|$)/i);
      if (!el && items.length) el = items[items.length - 1];
      if (el) { el.click(); state.tab = -1; markDock(); schedule(80); setTimeout(function () { schedule(0); }, 400); }
    };
    if (state.tab > 0) { goTab(0); setTimeout(run, 300); } else run();
  }

  /* ===== 7. Painéis em tela cheia: detectados por "sondagem" de pontos (não depende de <header>) ===== */
  function neutralize(P) {
    for (var A = P.parentElement; A && A !== document.documentElement; A = A.parentElement) {
      var c = getComputedStyle(A);
      var bf = c.webkitBackdropFilter || c.backdropFilter;
      if (c.transform !== 'none' || c.filter !== 'none' || c.perspective !== 'none' ||
          (c.willChange || '').indexOf('transform') >= 0 || (bf && bf !== 'none') ||
          /paint|layout|strict|content/.test(c.contain || '')) A.setAttribute('data-wa-notf', '');
    }
  }
  function sameArr(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function scanOverlays() {
    var W = window.innerWidth, H = window.innerHeight;
    var appEl = document.getElementById('app') || document.body;
    var lst = listEl() || state.lastList, comp = composeEl();
    var lstVis = !!(lst && lst.isConnected && lst.getClientRects().length > 0);
    var found = null, chain = [], modal = false;
    var pts = [[.5, .5], [.28, .64], [.72, .36], [.5, .86]];

    for (var p = 0; p < pts.length && !found; p++) {
      var st = document.elementsFromPoint(Math.round(W * pts[p][0]), Math.round(H * pts[p][1]));
      var el = null;
      for (var s = 0; s < st.length; s++) { if (!ours(st[s])) { el = st[s]; break; } }
      if (!el || el === document.documentElement || el === document.body) continue;
      if (lst && lst.contains(el)) continue;                       // lista de conversas = base
      if (el.closest('[role="dialog"],[aria-modal="true"],[data-animate-modal-popup]')) { modal = true; continue; }
      var A = el, P = null, tall = [];
      while (A && A !== appEl && A !== document.body && A !== document.documentElement) {
        if ((lst && A.contains(lst)) || (comp && A.contains(comp))) break;
        if (A.offsetHeight >= H * 0.88) P = A;
        if (A.offsetHeight >= H * 0.6) tall.push(A);
        A = A.parentElement;
      }
      if (!P || P.offsetWidth < 40) continue;
      var marked = P.hasAttribute('data-wa-drawer');
      if (!lstVis && !marked) continue;                            // aba Chamadas/Status: é "base", não gaveta
      if (!marked) {
        var cs = getComputedStyle(P);
        if (cs.position === 'fixed') {
          var r = P.getBoundingClientRect();
          if (r.width >= W * 0.95 && r.height >= H * 0.95) { modal = true; continue; }   // fundo/overlay que já cobre tudo
        }
      }
      found = P;
      for (var q = 0; q < tall.length; q++) if (tall[q] !== P && P.contains(tall[q])) chain.push(tall[q]);
    }

    if (found) {
      if (found !== state.drawer) {
        clearDrawerMarks();
        found.setAttribute('data-wa-drawer', '');
        var bg = getComputedStyle(found).backgroundColor;
        if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') found.setAttribute('data-wa-bg', '');
        neutralize(found);
        state.drawer = found;
        state.chain = [];
      }
      if (!sameArr(chain, state.chain)) {
        for (var o = 0; o < state.chain.length; o++) state.chain[o].removeAttribute('data-wa-chain');
        for (var n = 0; n < chain.length; n++) chain[n].setAttribute('data-wa-chain', '');
        state.chain = chain;
      }
      state.drawerNative = !!(nativeIcon(found.querySelector('header')) || findNative(found));
      if (state.drawerNative) found.removeAttribute('data-wa-nohdr'); else found.setAttribute('data-wa-nohdr', '');
      state.modal = false;
    } else {
      if (state.drawer) clearDrawerMarks();
      state.modal = modal;
    }
  }

  /* ===== 7b. Varredura de "listras": elementos finos e bordas em painéis de altura total ===== */
  function hasContent(el) {
    return !!(el.querySelector && el.querySelector('input,button,canvas,img,video,[contenteditable],header,footer')) ||
           (el.textContent || '').trim().length > 0;
  }
  function sweep() {
    var appEl = document.getElementById('app');
    if (!appEl || !state.loggedIn) return;
    var H = window.innerHeight, W = window.innerWidth, count = 0;
    (function walk(el, d) {
      if (d > 12 || count > 700) return;
      count++;
      if (el.id === 'wa-dock' || el.hasAttribute('data-wa-rail')) return;
      var r = el.getBoundingClientRect();
      if (r.height < H * 0.5) return;
      if (r.width > 0 && r.width <= 6 && !el.hasAttribute('data-wa-path') && !hasContent(el)) {
        el.setAttribute('data-wa-hide', ''); return;
      }
      var cs = getComputedStyle(el);
      if (r.width > 6) {
        if ((parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none') ||
            (parseFloat(cs.borderRightWidth) > 0 && cs.borderRightStyle !== 'none') ||
            (cs.boxShadow && cs.boxShadow !== 'none' && r.width < W * 1.01)) el.setAttribute('data-wa-nb', '');
        var pb = getComputedStyle(el, '::before'), pa = getComputedStyle(el, '::after');
        if (thinPseudo(pb, H) || thinPseudo(pa, H)) el.setAttribute('data-wa-nopseudo', '');
      }
      for (var i = 0; i < el.children.length; i++) walk(el.children[i], d + 1);
    })(appEl, 0);
  }
  function thinPseudo(pc, H) {
    if (!pc || pc.content === 'none' || pc.content === 'normal') return false;
    if (pc.position !== 'absolute' && pc.position !== 'fixed') return false;
    return parseFloat(pc.width) <= 4 && parseFloat(pc.height) >= H * 0.4;
  }
  function scheduleSweep() {
    for (var i = 0; i < state.sweepTimers.length; i++) clearTimeout(state.sweepTimers[i]);
    state.sweepTimers = [350, 1200, 3000].map(function (ms) {
      return setTimeout(function () { try { sweep(); } catch (e) {} }, ms);
    });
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
  function ensureFloatBack() {
    if (document.getElementById('wa-fback')) return;
    var b = makeBtn('', ICON_BACK, 'Voltar', function () { window.__waBack(); });
    b.id = 'wa-fback';
    document.body.appendChild(b);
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
    clearMarks(); clearDrawerMarks();
    root.classList.remove('wa-on', 'wa-home', 'wa-fb');
    state.mode = null; state.branch = null;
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

    if (state.mode === 'list') scanOverlays();
    else { if (state.drawer) clearDrawerMarks(); state.modal = false; }

    root.classList.toggle('wa-home', state.mode === 'list' && !state.drawer && !state.modal);
    root.classList.toggle('wa-fb', !!(state.drawer && !state.drawerNative));

    var header = state.branch.querySelector('header');
    if (state.mode === 'chat') ensureBack(header, function () { window.__waBack(); });
    else if (!state.drawer) ensureMenu(header);
    if (state.drawer) ensureBack(state.drawer.querySelector('header'), function () { window.__waBack(); });
    ensureFloatBack();
    ensureDock();
  }

  /* Botão voltar do Android. Retorna true se tratou o clique. */
  window.__waBack = function () {
    if (state.drawer) {
      var d = state.drawer;
      closePane(d);
      setTimeout(function () { if (d.isConnected && d.hasAttribute('data-wa-drawer')) goTab(0); }, 450);
      return true;
    }
    if (state.modal) { pressEscape(); return true; }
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
      state.force = false;
    }
    kick();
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

  /* depuração (chrome://inspect → console): __waDump() = árvore de elementos; __waDebug() = estado interno */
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
  window.__waDebug = function () {
    function d(el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + String(el.className).split(' ').slice(0, 3).join('.') +
        ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height);
    }
    var hid = [].map.call(document.querySelectorAll('[data-wa-hide]'), d);
    var nb = [].map.call(document.querySelectorAll('[data-wa-nb]'), d);
    return JSON.stringify({ mode: state.mode, tab: state.tab, drawer: d(state.drawer), native: state.drawerNative,
      modal: state.modal, rail: d(state.rail), branch: d(state.branch), hidden: hid, borderless: nb,
      win: [window.innerWidth, window.innerHeight] }, null, 1);
  };

  /* ===== 10. Laço leve: sem MutationObserver; consulta barata a cada 450 ms + ao tocar ===== */
  var timer = null;
  function schedule(delay) {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      requestAnimationFrame(function () { try { sync(); } catch (e) {} });
    }, delay == null ? 100 : delay);
  }
  function kick() { schedule(40); setTimeout(function () { schedule(0); }, 350); }

  injectStyle();
  (function start() {
    if (!document.body) { requestAnimationFrame(start); return; }
    injectStyle();
    schedule(0);
    setInterval(function () { if (!document.hidden) schedule(0); }, 450);
  })();
})();
