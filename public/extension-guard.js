(function () {
  window.addEventListener(
    'error',
    function (e) {
      var src = (e && e.filename) || '';
      var msg = (e && e.message) || '';
      if (src.indexOf('chrome-extension://') === 0 || msg.indexOf('chrome-extension://') !== -1) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
  window.addEventListener(
    'unhandledrejection',
    function (e) {
      var reason = e && e.reason ? String(e.reason.stack || e.reason) : '';
      if (reason.indexOf('chrome-extension://') !== -1) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
})();
