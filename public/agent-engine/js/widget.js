/* =========================================================================
   Home widget: the agent-engine model on a transparent background.
   No labels, no controls. Runs at a fixed speed in 1/60 slow motion.
   Drag to rotate; a click (not a drag) opens the full engine page.
   ========================================================================= */
import { makeKit, D2R, mod } from './kit.js?v=4c5a87b9';
import mech from './mechanisms/agent.js?v=4c5a87b9';
import { watchTheme } from './theme.js?v=4c5a87b9';

const SLOW = 60;                    // fixed slow motion: shown at 1/60 of real speed
const SPEED = 0.2;                  // fixed speed: 20% of the full sheet's input range (0..1)
const OPEN_URL = '/engine/';        // where a click goes (the full sheet page)

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('gl');

// ---------- the model ----------
const N = mech.instances.count, CYCLE = mech.cycle;
const D = mech.driver;
const rpm = D.target(SPEED);                                   // real rpm at that input
const degPerSec = D.degPerSec(rpm) / SLOW;
const state = { theta: mech.start ?? 0, playing: true, input: SPEED, rate: rpm, slow: SLOW, focus: 0, phi: new Array(N).fill(0), layers: { frame: true, callouts: false }, mech: {} };
const phiOf = (i, th = state.theta) => mod(th - (mech.instances.offset?.[i] ?? 0), CYCLE);
const api = { state, phaseOf: () => 0, phiOf, bounds: () => (mech.bounds ? mech.bounds(state) : []), cycle: CYCLE };

const kit = makeKit(canvas);
const { THREE, renderer, scene, camera, controls } = kit;
const V = mech.view;
const TARGET = new THREE.Vector3(...V.target);
const VIEW_DIR = new THREE.Vector3(...V.dir).normalize();
const model = mech.build(kit, api);
if (model.root && !model.root.parent) scene.add(model.root);
(mech.layers || []).forEach((l) => model.setLayer?.(l.key, l.on !== false));   // frame and data flow on, exploded view off
for (let i = 0; i < N; i++) state.phi[i] = phiOf(i);
model.pose(state.theta, 0, state);
watchTheme((mode) => kit.setTheme?.(mode));   // follow the blog's light / dark theme

// ---------- drag to rotate, click to open ----------
controls.target.copy(TARGET);
controls.enableZoom = false;
controls.enablePan = false;
controls.rotateSpeed = 0.9;
canvas.style.touchAction = 'pan-y';          // vertical swipes still scroll the blog on phones
controls.enableDamping = false;              // the spring below handles the settling; no extra inertia
let down = null, dragging = false;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; dragging = true; springVel.set(0, 0, 0); stage.classList.add('drag'); });
addEventListener('pointerup', (e) => {
  dragging = false;
  stage.classList.remove('drag');
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) (window.top || window).location.href = OPEN_URL;
  down = null;
});

// ---------- sizing and camera fit ----------
let W = 0, H = 0, fitDist = 15, lastFit = 0;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  if (!W || !H) return;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  const vFov = camera.fov * D2R;
  const tanV = Math.tan(vFov / 2) * 0.92;
  const tanH = Math.tan(vFov / 2) * camera.aspect * 1.0;      // model width as a share of the box (smaller = smaller engine; tuned for a ~300px-wide box)
  fitDist = (V.radiusFigure ?? V.radius) * 0.85 / Math.min(tanV, tanH);
  controls.minDistance = controls.maxDistance = fitDist;
  kit.outlineMat.uniforms.uPx.value = (2 * Math.tan(vFov / 2) / H) * 1.4;
  if (!lastFit) camera.position.copy(TARGET).addScaledVector(VIEW_DIR, fitDist);
  else { const off = camera.position.clone().sub(controls.target).multiplyScalar(fitDist / lastFit); camera.position.copy(controls.target).add(off); }
  lastFit = fitDist;
}
new ResizeObserver(resize).observe(stage);
resize();

// ---------- spring back: let go and the view swings home with a little overshoot ----------
const SPRING_K = 55;                         // stiffness: higher snaps back faster
const SPRING_C = 7;                          // damping: lower overshoots more (about 0.5 of critical here)
const springVel = new THREE.Vector3();
const home = new THREE.Vector3(), cur = new THREE.Vector3();
function springBack(dt) {
  home.copy(VIEW_DIR).multiplyScalar(fitDist);
  cur.copy(camera.position).sub(controls.target);
  const off = home.clone().sub(cur);
  if (off.length() < 0.002 && springVel.length() < 0.002) return;
  springVel.addScaledVector(off, SPRING_K * dt).addScaledVector(springVel, -SPRING_C * dt);
  cur.addScaledVector(springVel, dt).setLength(fitDist);   // stay on the sphere, like the drag does
  camera.position.copy(controls.target).add(cur);
  camera.lookAt(controls.target);
}

// ---------- loop (paused while off screen) ----------
let visible = true;
new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0 }).observe(stage);
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (visible && W) {
    state.theta += degPerSec * dt;
    for (let i = 0; i < N; i++) state.phi[i] = phiOf(i);
    model.pose(state.theta, dt, state);
    if (!dragging) springBack(dt);
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
