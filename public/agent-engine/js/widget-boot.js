/* Entry for the home widget. Starts the 3D engine only if the browser can make a WebGL context;
   otherwise shows a still picture of the engine (a click still opens the full page). */
import { watchTheme } from './theme.js?v=4c5a87b9';

const canWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
})();

if (canWebGL) {
  import('./widget.js?v=4c5a87b9').catch(() => showFallback());
} else {
  showFallback();
}

function showFallback() {
  document.body.classList.add('nogl');
  const img = document.querySelector('.fallback img');
  watchTheme((mode) => { img.src = `/agent-engine/fallback-${mode}.png`; });
}
