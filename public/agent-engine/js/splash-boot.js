/* Entry for the start screen on the blog's home page.
   - First visit in this tab: the page head already put class "splash-on" on <html> before the first paint,
     so the start screen covers the blog from the start; this loads the 3D car and lets the pieces gather.
   - Later: the header's start-screen button ([data-splash-open]) brings it back over the blog.
   Any problem (no WebGL, a failed or slow load) lets the blog through instead of leaving a blank screen. */
window.__splashBoot = true;           // tells the failsafe in the page head that this script did load

const html = document.documentElement;
const root = document.getElementById('splash');
const canvas = document.getElementById('splash-gl');
const KEY = 'splash';                 // sessionStorage: '1' = seen in this tab, 'open' = asked for by the button
let splash = null, loading = null, back = null;

const seen = () => { try { sessionStorage.setItem(KEY, '1'); } catch {} };
const canWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

// While the start screen is up, the page behind it must not scroll, take focus or be read out.
function cover(on) {
  html.classList.toggle('splash-on', on);
  for (const el of document.body.children) if (el !== root && el.tagName !== 'SCRIPT') el.inert = on;
  if (on) root.focus({ preventScroll: true });
  else {
    root.style.opacity = '';
    if (back && back.isConnected) back.focus({ preventScroll: true });   // back to the button that opened it
    back = null;
  }
}
function giveUp(err) {
  if (err) console.error(err);
  cover(false);
  seen();
}
// The 3D screen is one module, loaded once. `intro` asks for the gathering to start right away.
function load(intro) {
  loading ??= import('./car-splash.js?v=4c5a87b9').then((m) => {
    // if the wait was given up meanwhile, the blog is already showing: build it quietly for the button
    splash = m.createCarSplash({ root, canvas, intro: intro && html.classList.contains('splash-on'), text: true });
    return splash;
  });
  return loading;
}

if (root && canvas) {
  root.addEventListener('splash:hidden', () => { cover(false); seen(); });

  if (html.classList.contains('splash-on')) {
    cover(true);
    if (!canWebGL()) giveUp();
    else {
      const guard = setTimeout(() => { if (!splash) giveUp(); }, 8000);
      load(true).then(() => clearTimeout(guard), (e) => { clearTimeout(guard); loading = null; giveUp(e); });
    }
  }

  // The header button. On this page it replays the start screen; on other pages the same link just leads here.
  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-splash-open]') : null;
    if (!b || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (html.classList.contains('splash-on')) return;
    if (!canWebGL()) { seen(); return; }
    back = b;
    root.style.opacity = '0';         // the page colour fades in over the blog, then the pieces gather
    cover(true);
    load(false).then((s) => s.show(), (err) => { loading = null; giveUp(err); });
  });
}
