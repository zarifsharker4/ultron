/* Ultron boot guard. Runs before the app bundle (no inline script, CSP-safe).
   If the app cannot start or throws, this shows a readable error screen instead of a blank page. */
(function () {
  var shown = false;
  var errors = [];
  window.__ultronBootOk = false;
  window.__ultronErrors = errors;

  function record(msg) {
    var text = String(msg || 'Unknown error').slice(0, 400);
    errors.push(text);
    if (errors.length > 8) errors.shift();
  }

  window.addEventListener(
    'error',
    function (e) {
      record(e && (e.message || (e.error && e.error.message) || 'script error'));
    },
    true,
  );
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    record((r && (r.message || r)) || 'unhandled rejection');
  });

  function showError(title, detail) {
    if (shown) return;
    var root = document.getElementById('root');
    if (!root) return;
    // The app rendered fine, do not cover it.
    if (root.querySelector('.app-shell, .lock-screen, .splash')) return;
    shown = true;
    var box = document.createElement('div');
    box.id = 'boot-error';
    box.setAttribute('role', 'alert');
    box.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:#040203;color:#efe6e8;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:1.6;box-sizing:border-box';
    var card = document.createElement('div');
    card.style.cssText = 'border:1px solid #52182a;border-left:3px solid #e11d3a;padding:18px;max-width:520px;background:#0a0507';
    var h = document.createElement('div');
    h.style.cssText = 'color:#ff2d4d;font-weight:700;letter-spacing:3px;font-size:14px;margin-bottom:12px';
    h.textContent = title;
    var p1 = document.createElement('p');
    p1.textContent = 'The app could not finish starting. Your data on this device is not lost.';
    var p2 = document.createElement('p');
    p2.style.cssText = 'color:#9b7f87;word-break:break-word;font-size:12px';
    p2.textContent = detail || 'No error details.';
    var btn = document.createElement('button');
    btn.textContent = 'RELOAD';
    btn.style.cssText =
      'background:#e11d3a;color:#000;border:0;padding:10px 18px;font-family:inherit;font-weight:700;letter-spacing:1px;cursor:pointer';
    btn.onclick = function () {
      location.reload();
    };
    card.appendChild(h);
    card.appendChild(p1);
    card.appendChild(p2);
    card.appendChild(btn);
    box.appendChild(card);
    root.innerHTML = '';
    root.appendChild(box);
  }

  // If React has not mounted and finished startup after 12 s, show the real errors.
  setTimeout(function () {
    if (!window.__ultronBootOk) {
      showError('ULTRON START TIMED OUT', errors.length ? errors.join(' | ') : 'No script error was reported. The start screen did not finish loading.');
    }
  }, 12000);

  window.__ultronShowBootError = showError;
})();
