/* Máscara de navegador: faz o WebView se apresentar como Chrome de desktop (Linux).
   Injetado no início de cada documento (janela principal e janelas de chamada). */
(function () {
  if (window.__waMask) return;
  window.__waMask = true;

  var m = /Chrome\/(\d+)\.([\d.]+)/.exec(navigator.userAgent);
  var major = m ? m[1] : '124';
  var full = m ? (m[1] + '.' + m[2]) : '124.0.0.0';

  function def(obj, prop, val) {
    try { Object.defineProperty(obj, prop, { get: function () { return val; }, configurable: true }); } catch (e) {}
  }

  var NP = window.Navigator ? Navigator.prototype : navigator;
  def(NP, 'platform', 'Linux x86_64');
  def(NP, 'vendor', 'Google Inc.');

  /* navigator.userAgentData: o WebView anuncia a marca "Android WebView" e mobile=true */
  var brands = [
    { brand: 'Google Chrome', version: major },
    { brand: 'Chromium', version: major },
    { brand: 'Not_A Brand', version: '24' }
  ];
  var fullList = brands.map(function (b) {
    return { brand: b.brand, version: b.brand === 'Not_A Brand' ? '24.0.0.0' : full };
  });
  var high = {
    architecture: 'x86', bitness: '64', brands: brands, fullVersionList: fullList,
    mobile: false, model: '', platform: 'Linux', platformVersion: '6.5.0',
    uaFullVersion: full, wow64: false, formFactors: ['Desktop']
  };
  var uaData = {
    brands: brands, mobile: false, platform: 'Linux',
    getHighEntropyValues: function (hints) {
      var out = { brands: brands, mobile: false, platform: 'Linux' };
      (hints || []).forEach(function (h) { if (h in high) out[h] = high[h]; });
      return Promise.resolve(out);
    },
    toJSON: function () { return { brands: brands, mobile: false, platform: 'Linux' }; }
  };
  try { if (window.NavigatorUAData) Object.setPrototypeOf(uaData, NavigatorUAData.prototype); } catch (e) {}
  def(NP, 'userAgentData', uaData);

  /* O Chrome de desktop tem window.chrome; o WebView não */
  if (!window.chrome) {
    try {
      window.chrome = {
        app: { isInstalled: false, InstallState: {}, RunningState: {} },
        csi: function () { return {}; },
        loadTimes: function () { return {}; }
      };
    } catch (e) {}
  }
})();
