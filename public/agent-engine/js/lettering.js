/* =========================================================================
   Lettering for the start screen: "Welcome" as ONE continuous cursive stroke, so it can be
   written out like handwriting (the pen never lifts).

   The stroke is a chain of cubic Béziers in design units: baseline y = 0, x-height 1, tall letters
   about 1.9, y up. Each "C" continues from the previous end point. Where the pen goes back over its
   own line (the top of c and o, the legs of m) the chain simply reverses on itself.
   ========================================================================= */
export const WELCOME = `
M 0.00,1.55
C 0.05,1.85 0.32,1.90 0.38,1.60   C 0.44,1.25 0.36,0.30 0.60,0.05   C 0.78,-0.12 0.98,0.70 1.05,1.30
C 1.07,1.50 1.15,1.50 1.16,1.30   C 1.18,0.80 1.22,0.20 1.45,0.05   C 1.70,-0.10 1.92,0.70 1.98,1.30
C 2.00,1.50 2.12,1.50 2.20,1.30   C 2.30,1.05 2.35,0.75 2.50,0.62
C 2.75,0.50 3.02,0.72 3.00,0.90   C 2.98,1.08 2.72,1.10 2.62,0.85   C 2.50,0.55 2.60,0.10 2.88,0.04
C 3.08,0.00 3.25,0.12 3.40,0.30
C 3.62,0.55 3.95,1.30 3.92,1.70   C 3.90,1.98 3.70,2.00 3.66,1.72   C 3.60,1.30 3.58,0.45 3.68,0.20
C 3.74,0.04 3.90,0.00 4.05,0.12   C 4.12,0.18 4.17,0.24 4.20,0.30
C 4.28,0.50 4.30,0.85 4.50,1.00   C 4.62,1.08 4.76,1.02 4.78,0.90   C 4.76,1.02 4.62,1.08 4.50,1.00
C 4.30,0.85 4.26,0.30 4.50,0.08   C 4.68,-0.03 4.90,0.08 5.05,0.30
C 5.15,0.50 5.20,0.90 5.45,1.00   C 5.25,1.02 5.12,0.75 5.14,0.45   C 5.16,0.12 5.40,-0.04 5.60,0.10
C 5.80,0.25 5.80,0.75 5.60,0.95   C 5.50,1.03 5.40,0.98 5.44,0.88   C 5.50,0.76 5.75,0.80 5.95,0.92
C 6.05,0.98 6.14,1.00 6.18,0.85   C 6.20,0.60 6.18,0.30 6.18,0.05   C 6.18,0.40 6.20,0.75 6.32,0.90
C 6.45,1.06 6.60,0.98 6.60,0.75   C 6.60,0.50 6.58,0.25 6.58,0.05   C 6.58,0.40 6.60,0.75 6.72,0.90
C 6.85,1.06 7.00,0.98 7.00,0.75   C 7.00,0.45 6.98,0.12 7.12,0.05   C 7.25,0.00 7.38,0.15 7.50,0.32
C 7.62,0.49 8.02,0.65 8.02,0.88   C 8.02,1.08 7.74,1.10 7.66,0.85   C 7.56,0.50 7.66,0.10 7.95,0.04
C 8.20,0.00 8.50,0.20 8.90,0.62   C 9.10,0.82 9.30,0.90 9.45,0.85`;

const STROKE = 0.085;     // half the line width, in design units
const SLANT = 0.18;       // lean to the right (x += SLANT * y)
const LIFT = 0.14;        // later parts of the stroke sit this much nearer the viewer, so crossings read as "over"

// the blog engine's own hues along the stroke: intake blue, through violet, to power red and ochre
const GRADIENT = [[0, '#2f7de1'], [0.4, '#7b5be0'], [0.72, '#e5482f'], [1, '#e89a1a']];

/**
 * Builds the stroke as a tube lying in the XY plane (z towards the viewer), centred on its box.
 * Returns { group, width, height, write(p), setOpacity(k), setInk(color|null), dispose() }.
 *   write(p): p in 0..1, how much of the word has been written (the pen tip sits at the end)
 */
export function buildLettering(THREE, d = WELCOME, { gradient = true } = {}) {
  // ----- parse the chain -----
  const beziers = [];
  let cur = null;
  d.replace(/([MC])([^MC]*)/g, (_, cmd, rest) => {
    const n = rest.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === 'M') cur = [n[0], n[1]];
    else for (let i = 0; i + 5 < n.length; i += 6) { beziers.push([cur, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]]); cur = [n[i + 4], n[i + 5]]; }
    return '';
  });
  const lean = ([x, y]) => new THREE.Vector2(x + SLANT * y, y);
  const flat = new THREE.CurvePath();
  beziers.forEach((b) => flat.add(new THREE.CubicBezierCurve(lean(b[0]), lean(b[1]), lean(b[2]), lean(b[3]))));
  const lengths = flat.getCurveLengths();
  const total = lengths[lengths.length - 1];
  const box = new THREE.Box2().setFromPoints(flat.getSpacedPoints(400));
  const cx = (box.min.x + box.max.x) / 2, cy = 0.5;      // centred sideways on the word, vertically on the x-height band

  // ----- the 3D centre line: the flat stroke, centred, rising gently towards the viewer as it goes -----
  class Stroke extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const p = flat.getPoint(t);
      return target.set(p.x - cx, p.y - cy, t * LIFT);
    }
  }
  const line = new Stroke();
  const SEG = 900, RAD = 10;
  const geo = new THREE.TubeGeometry(line, SEG, STROKE, RAD, false);
  const stops = GRADIENT.map(([at, hex]) => [at, new THREE.Color(hex)]);
  const tone = (u, out = new THREE.Color()) => {
    if (!gradient) return out.setRGB(1, 1, 1);
    let k = 0;
    while (k < stops.length - 2 && u > stops[k + 1][0]) k++;
    const [a0, c0] = stops[k], [a1, c1] = stops[k + 1];
    return out.copy(c0).lerp(c1, Math.min(1, Math.max(0, (u - a0) / (a1 - a0))));
  };
  const uv = geo.attributes.uv, col = new Float32Array(uv.count * 3), c = new THREE.Color();
  for (let i = 0; i < uv.count; i++) { tone(uv.getX(i), c); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const tube = new THREE.Mesh(geo, mat);
  tube.frustumCulled = false;

  // ----- round ends: at the start, at the moving pen tip, and wherever the pen turns back on itself -----
  const ball = (u) => {
    const g = new THREE.SphereGeometry(STROKE, 14, 10);
    const cc = new Float32Array(g.attributes.position.count * 3);
    tone(u, c);
    for (let i = 0; i < cc.length; i += 3) cc.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    line.getPoint(u, m.position);
    m.userData.u = u;
    return m;
  };
  const turns = [ball(0)];
  const tin = new THREE.Vector2(), tout = new THREE.Vector2();
  for (let i = 0; i + 1 < beziers.length; i++) {
    flat.curves[i].getTangent(1, tin); flat.curves[i + 1].getTangent(0, tout);
    if (tin.dot(tout) < 0.2) turns.push(ball(lengths[i] / total));
  }
  const tip = ball(0);

  const group = new THREE.Group();
  group.add(tube, ...turns, tip);
  group.matrixAutoUpdate = false;       // the caller places the whole word with one matrix
  const tipColour = tip.geometry.attributes.color;

  function write(p) {
    p = Math.min(1, Math.max(0, p));
    geo.setDrawRange(0, Math.floor(p * SEG) * RAD * 6);
    turns.forEach((b) => { b.visible = p > 0 && p >= b.userData.u; });
    tip.visible = p > 0;
    line.getPoint(Math.floor(p * SEG) / SEG, tip.position);
    tone(p, c);
    for (let i = 0; i < tipColour.count; i++) tipColour.setXYZ(i, c.r, c.g, c.b);
    tipColour.needsUpdate = true;
  }
  // solid while fully shown (so it sorts by depth with everything else), blended only while fading
  function setOpacity(k) {
    group.visible = k > 0.003;
    const solid = k >= 0.999;
    mat.opacity = k;
    mat.transparent = !solid;
    mat.depthWrite = solid;
  }
  write(0);
  setOpacity(0);

  return {
    group, width: box.max.x - box.min.x, height: box.max.y - box.min.y, write, setOpacity,
    setInk(color) { if (!gradient && color) mat.color.copy(color); },
    dispose() { geo.dispose(); mat.dispose(); [...turns, tip].forEach((b) => b.geometry.dispose()); },
  };
}
