/* Follows the blog's theme: the "theme" key the header button saves (light | dark), else the system setting.
   The same key is shared with the blog page, so a change there reaches an embedded widget through the storage event. */
const system = matchMedia('(prefers-color-scheme: dark)');
const stored = () => {
  try { const t = localStorage.getItem('theme'); return t === 'dark' || t === 'light' ? t : null; } catch { return null; }
};
export const currentTheme = () => stored() ?? (system.matches ? 'dark' : 'light');

const listeners = [];
const run = () => {
  const mode = currentTheme();
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;   // keeps a transparent iframe transparent
  listeners.forEach((cb) => cb(mode));
};

/** Calls cb(mode) now and whenever the theme changes. Also keeps <html data-theme> and color-scheme in step. */
export function watchTheme(cb) {
  listeners.push(cb);
  if (listeners.length === 1) {
    addEventListener('storage', (e) => { if (e.key === 'theme' || e.key === null) run(); });
    system.addEventListener('change', run);
  }
  cb(currentTheme());
  document.documentElement.dataset.theme = currentTheme();
  document.documentElement.style.colorScheme = currentTheme();
}

/** Flips light/dark, remembers it for the whole blog, and notifies every watcher on this page. */
export function toggleTheme() {
  try { localStorage.setItem('theme', currentTheme() === 'dark' ? 'light' : 'dark'); } catch {}
  run();
}
