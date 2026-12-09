(function () {
  if (window.__waHook) return;
  window.__waHook = true;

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
    ServiceWorkerRegistration.prototype.showNotification = function (title, opts) {
      send(title, opts); return Promise.resolve();
    };
  } catch (e) {}

  try {
    var origQuery = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = function (d) {
      if (d && d.name === 'notifications') return Promise.resolve({ state: 'granted', onchange: null });
      return origQuery(d);
    };
  } catch (e) {}
})();
