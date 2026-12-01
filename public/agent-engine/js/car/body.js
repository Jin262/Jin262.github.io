/* =========================================================================
   The roadster's body shell (Mercedes-AMG SL 43, R232 proportions) as ONE implicit solid:
   the space under a top surface, between two side surfaces, behind a front and ahead of a rear
   surface and above the floor line, with the edges where they meet rounded off.

   From that one solid this file makes
     - four meshes ("skins": top, side, front, rear) that together cover the shell,
     - the trims: wheel arches and the open cockpit are cut out, the driver's door is split off,
     - the regions that are not paint (grille, lamps, intakes, soft-top cover ...),
     - and the drawn lines: shut lines, creases, grille slats, the star, lamp outlines.

   Axes, in metres: x runs back from the front axle, y up from the road, z to the car's left
   (the driver's side). The nose is at x = -0.93, the tail at 3.775, the rear axle at 2.7.
   ========================================================================= */

/** A smooth curve through points [[x, y], ...] (monotone cubic), baked into a table: fast to call. */
export function curve(pts, N = 384) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), n = xs.length;
  const h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  const x0 = xs[0], x1 = xs[n - 1], tab = new Float32Array(N + 1);
  let k = 0;
  for (let j = 0; j <= N; j++) {
    const x = x0 + ((x1 - x0) * j) / N;
    while (k < n - 2 && x > xs[k + 1]) k++;
    const t = (x - xs[k]) / h[k], t2 = t * t, t3 = t2 * t;
    tab[j] = (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * m[k + 1];
  }
  const s = N / (x1 - x0);
  return (x) => {
    const u = (x - x0) * s;
    if (u <= 0) return tab[0];
    if (u >= N) return tab[N];
    const i = u | 0;
    return tab[i] + (tab[i + 1] - tab[i]) * (u - i);
  };
}

const smax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the main dimensions ----------
export const DIM = {
  nose: -0.93, tail: 3.775, wheelbase: 2.7,
  wheelY: 0.358,                                   // wheel centre height = tyre radius
  wheels: [{ x: 0, z: 0.812, arch: 0.405 }, { x: 2.7, z: 0.802, arch: 0.412 }],
  hinge: { x: 0.8, z: 0.9 },                       // the driver's door turns about a vertical line here: at its leading edge, so it stays against the wing
  sill: 0.235,                                     // bottom edge of the doors; the skirt is below
  open: { rear: 2.44, half: 0.715 },               // the cockpit opening seen from above
  screen: { base: 0.74, sweep: 0.25, halfBase: 0.74, top: 1.4, topSweep: 0.1, halfTop: 0.61, yTop: 1.292, drop: 0.03 },
};

// ---------- the surfaces ----------
// seen from the side: the height of the top surface along the centre line, and along the shoulders
const yC = curve([[-0.95, 0.715], [-0.8, 0.75], [-0.5, 0.812], [0, 0.885], [0.45, 0.94], [0.85, 0.985], [1.4, 0.99], [2.0, 1.0], [2.45, 1.025], [2.9, 1.045], [3.3, 1.03], [3.6, 1.0], [3.8, 0.97]]);
const yE = curve([[-0.95, 0.66], [-0.6, 0.75], [-0.3, 0.845], [0, 0.895], [0.3, 0.925], [0.6, 0.95], [0.95, 0.98], [1.3, 0.982], [1.85, 0.992], [2.3, 1.015], [2.7, 1.04], [3.1, 1.03], [3.4, 0.995], [3.6, 0.95], [3.8, 0.895]]);
// seen from above: half the width at the widest height, and that height
const W = curve([[-0.95, 0.9], [-0.5, 0.93], [0, 0.945], [0.5, 0.94], [1.3, 0.925], [2.0, 0.938], [2.7, 0.9575], [3.2, 0.945], [3.6, 0.915], [3.8, 0.89]]);
const yWide = curve([[-0.95, 0.55], [0, 0.66], [1.3, 0.72], [2.7, 0.8], [3.8, 0.7]]);
// the floor line
const yB = curve([[-0.95, 0.19], [-0.8, 0.14], [3.0, 0.15], [3.5, 0.185], [3.8, 0.235]]);
// the nose and the tail seen from the side (x at each height), each rounded in plan like a superellipse
const xN = curve([[0.1, -0.87], [0.17, -0.9], [0.3, -0.915], [0.45, -0.925], [0.62, -0.93], [0.8, -0.925], [1.2, -0.925]]);
const xR = curve([[0.2, 3.66], [0.4, 3.75], [0.6, 3.775], [0.78, 3.76], [0.9, 3.715], [0.985, 3.65], [1.1, 3.59]]);
const FRONT = { half: 0.965, len: 0.7, n: 2.8 }, REAR = { half: 0.96, len: 0.5, n: 2.8 };
// how round the shoulder is (top meets side) along the car
const kShoulder = curve([[-0.95, 0.07], [0, 0.1], [0.9, 0.06], [1.9, 0.05], [2.6, 0.1], [3.3, 0.08], [3.8, 0.05]]);

// The top is not one plain crown: the bonnet carries two power domes, the wings rise over the front wheels,
// and at the back the boot lid's middle stands up between two valleys, with the haunches high on either side.
const domeZ = curve([[-0.8, 0.16], [0, 0.25], [0.8, 0.34]]);      // the crest of each power dome
const gauss = (d) => Math.exp(-d * d);
function sculpt(x, az) {
  if (x < 0.9) {
    if (x < -0.9) return 0;
    // power domes: a sharp crease on the outer side of each, a shallow channel between the two
    const c = domeZ(x), dome = az > c ? gauss((az - c) / 0.11) : 0.6 + 0.4 * gauss((az - c) / 0.12);
    // wings: a crest over each front wheel, creased on its inner side, with a valley between wing and dome
    const wing = sstep(-0.62, -0.15, x) * sstep(0.9, 0.35, x);
    return 0.05 * dome * sstep(-0.9, -0.5, x) * sstep(0.78, 0.45, x)
      + wing * (0.026 * gauss((az - 0.8) / (az < 0.8 ? 0.1 : 0.12)) - 0.012 * gauss((az - 0.58) / 0.08));
  }
  if (x > 2.2) {
    // haunches creased on their inner side; the boot lid's middle stands up with a crisp shoulder, a valley beside it
    const lid = sstep(2.78, 2.98, x);
    return 0.03 * gauss((az - 0.84) / (az < 0.84 ? 0.09 : 0.1)) * sstep(2.2, 2.75, x) * sstep(3.62, 3.05, x)
      + lid * (0.03 * sstep(0.58, 0.4, az) - 0.018 * gauss((az - 0.66) / 0.08));
  }
  return 0;
}
// the active rear spoiler, shown raised: its outline seen from above (leading and trailing edge at half-width az)
export const SPOILER = { half: 0.61, lead: (az) => 3.3 + 0.07 * (az / 0.61) * (az / 0.61), trail: (az) => 3.615 - 0.13 * Math.pow(az / 0.61, 2.4) };
function flare(x, y) {                               // the arches stand a little proud of the flanks
  let s = 0;
  for (let i = 0; i < 2; i++) {
    const wl = DIM.wheels[i], d = Math.hypot(x - wl.x, y - DIM.wheelY) - wl.arch - 0.03;
    s += Math.exp(-(d * d) / 0.005);
  }
  return 0.014 * s;
}
const round = (az, S) => { const u = Math.min(az / S.half, 1); return S.len * (1 - Math.pow(1 - Math.pow(u, S.n), 1 / S.n)); };

/** The solid: negative inside the body, positive outside, zero on the shell. */
export function solid(x, y, z) {
  const az = z < 0 ? -z : z;
  const w = W(x), ye = yE(x), yw = yWide(x), yb = yB(x);
  // top
  const u = Math.min(az / w, 1.25);
  const top = ye + (yC(x) - ye) * (1 - Math.pow(u, 2.4)) + sculpt(x, az);
  // side: widest at yw, leaning in above it and tucked under below it
  let s = w + flare(x, y);
  if (y > yw) { const t = (y - yw) / Math.max(0.05, ye - yw); s -= 0.035 * t * t; }
  else { const t = (yw - y) / Math.max(0.05, yw - yb); s -= 0.075 * Math.pow(t, 2.2); }
  let v = smax(y - top, az - s, kShoulder(x));
  v = smax(v, xN(y) + round(az, FRONT) - x, 0.05);
  v = smax(v, x - (xR(y) - round(az, REAR)), 0.03);
  return smax(v, yb - y, 0.05);
}

const H = 0.004;
/** Outward normal of the shell at a point on it, written into `out` ([nx, ny, nz]). */
export function normalAt(x, y, z, out) {
  const f0 = solid(x, y, z);
  let nx = solid(x + H, y, z) - f0, ny = solid(x, y + H, z) - f0, nz = solid(x, y, z + H) - f0;
  const l = Math.hypot(nx, ny, nz) || 1;
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l;
  return out;
}

// ---------- where a straight line from outside first meets the shell ----------
function bisect(g, out, inn) { for (let i = 0; i < 17; i++) { const m = 0.5 * (out + inn); if (g(m) > 0) out = m; else inn = m; } return 0.5 * (out + inn); }
const Y_TRY = [0.8, 0.62, 0.45, 0.3];
/** Height of the shell above the point (x, z) of the ground plan, or NaN where there is no car. */
export function solveY(x, z) {
  for (let i = 0; i < Y_TRY.length; i++) if (solid(x, Y_TRY[i], z) < 0) return bisect((y) => solid(x, y, z), 1.5, Y_TRY[i]);
  return NaN;
}
/** Half-width of the shell at (x, y) of the side view (the left flank; mirror for the right). */
export function solveZ(x, y) { return solid(x, y, 0) < 0 ? bisect((z) => solid(x, y, z), 1.3, 0) : NaN; }
/** x of the nose at (z, y) of the front view. */
export function solveXF(z, y) { return solid(2.7, y, z) < 0 ? bisect((x) => solid(x, y, z), -1.2, 2.7) : NaN; }
/** x of the tail at (z, y) of the rear view. */
export function solveXR(z, y) { return solid(2.7, y, z) < 0 ? bisect((x) => solid(x, y, z), 4.0, 2.7) : NaN; }

// ---------- trims ----------
const S = DIM.screen;
/** x of the windscreen's lower edge at half-width az (bowed forward in the middle). */
export const screenBase = (az) => S.base + S.sweep * Math.pow(Math.min(az / S.halfBase, 1.2), 2.2);
// the cockpit opening seen from above: negative inside
const opening = (x, az) => smax(smax(x - DIM.open.rear, az - DIM.open.half, 0.1), screenBase(az) - x, 0.02);
/** Positive where the shell exists, negative where it is cut away (wheel arches, open cockpit). */
export function trim(x, y, z) {
  const az = z < 0 ? -z : z;
  let t = 1;
  if (az > 0.5 && y < 0.86) for (let i = 0; i < 2; i++) { const wl = DIM.wheels[i]; t = Math.min(t, Math.hypot(x - wl.x, y - DIM.wheelY) - wl.arch); }
  if (y > 0.8) t = Math.min(t, opening(x, az));
  return t;
}
// the driver's door: front and rear shut lines as x at each height
export const doorFront = curve([[0.235, 0.6], [0.45, 0.61], [0.7, 0.7], [0.86, 0.86], [0.93, 0.97], [0.99, 1.02]]);
export const doorRear = curve([[0.235, 1.74], [0.33, 1.82], [0.5, 1.865], [0.75, 1.89], [0.99, 1.9]]);
/** Positive on the driver's (left) door, top rail included. */
export const door = (x, y, z) => Math.min(x - doorFront(y), doorRear(y) - x, y - DIM.sill, z - 0.6);

// ---------- shapes drawn on the shell ----------
const inside = (poly, u, v) => {                     // point in polygon
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > v) !== (b[1] > v) && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
const mirror = (half) => half.concat(half.slice(1, -1).reverse().map(([u, v]) => [-u, v]));   // half: from the centre line round to the centre line
// front view (z, y)
const GRILLE_HALF = [[0, 0.652], [0.3, 0.65], [0.42, 0.638], [0.485, 0.6], [0.545, 0.5], [0.56, 0.44], [0.535, 0.385], [0.47, 0.345], [0.38, 0.335], [0, 0.332]];
const INTAKE = [[0.44, 0.305], [0.62, 0.322], [0.8, 0.316], [0.875, 0.272], [0.855, 0.205], [0.52, 0.19], [0.42, 0.235]];
const CHIN_HALF = [[0, 0.268], [0.3, 0.265], [0.365, 0.222], [0.3, 0.178], [0, 0.175]];
// The head lamp is a flat triangle: one straight upper edge from its tip at the grille to its tail on the wing, and one
// corner below, nearer the tip, so the lower edge is short and the rear edge rising to the tail is longer. It is drawn
// flat as seen from the car's front corner (38 degrees round from straight ahead, 12 degrees up) and laid on the shell
// along that line of sight, so its edges stay straight round the corner. The bonnet's edge passes above it and never
// touches it: a hand's width above the tip, a little less along the rest.
const HEAD = (() => {
  const a = (38 * Math.PI) / 180, e = (12 * Math.PI) / 180;
  const d = [-Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];      // towards the viewer
  const l = Math.hypot(d[0], d[2]), u = [d[2] / l, 0, -d[0] / l];                        // to the viewer's right
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];   // up in the view
  const tip = [-0.147, 0.382], tail = [0.487, 0.588], deep = 0.135, corner = 0.36;   // corner: how far along from the tip the lower corner sits
  const len = Math.hypot(tail[0] - tip[0], tail[1] - tip[1]), along = [(tail[0] - tip[0]) / len, (tail[1] - tip[1]) / len], down = [along[1], -along[0]];
  const chin = [tip[0] + along[0] * len * corner + down[0] * deep, tip[1] + along[1] * len * corner + down[1] * deep];
  return { d, u, v, tip, tail, chin, along, down, len };
})();
const side2 = (a, b, U, V) => (b[0] - a[0]) * (V - a[1]) - (b[1] - a[1]) * (U - a[0]);
/** Is a point of the shell (x, y, |z|) inside the head lamp? */
const inHead = (x, y, az) => {
  const U = x * HEAD.u[0] + az * HEAD.u[2], V = x * HEAD.v[0] + y * HEAD.v[1] + az * HEAD.v[2];
  return side2(HEAD.tip, HEAD.tail, U, V) < 0 && side2(HEAD.tail, HEAD.chin, U, V) < 0 && side2(HEAD.chin, HEAD.tip, U, V) < 0;
};
// The tail lamps are long, flat, sharp-cornered triangles too, but they follow the car's corner, so they are drawn
// "unrolled": t runs outwards from the middle of the car and on round the corner along the flank. Tip - chin - tail:
// a sharp tip towards the middle, the deepest corner (the chin) at the car's corner, and a short taper along the flank.
const REARL = { tip: [0.27, 0.925], chin: [0.87, 0.8], tail: [1.2, 0.945], turn: (x) => Math.max(0, 3.55 - x) };
const lampTop = (L, t) => L.tip[1] + ((L.tail[1] - L.tip[1]) * (t - L.tip[0])) / (L.tail[0] - L.tip[0]);
const lampLow = (L, t) => (t < L.chin[0]
  ? L.tip[1] + ((L.chin[1] - L.tip[1]) * (t - L.tip[0])) / (L.chin[0] - L.tip[0])
  : L.chin[1] + ((L.tail[1] - L.chin[1]) * (t - L.chin[0])) / (L.tail[0] - L.chin[0]));
const inLamp = (L, x, y, az) => { const t = az + L.turn(x); return t > L.tip[0] && t < L.tail[0] && y < lampTop(L, t) && y > lampLow(L, t); };
/** Boxes [x0, x1, y0, y1, |z|0, |z|1] round the lamps: there the shell is sampled with smaller pieces, to keep their corners sharp. */
export const FINE = [[-0.97, -0.34, 0.46, 0.86, 0.45, 1.0], [3.22, 3.8, 0.75, 1.0, 0.2, 1.0]];

export function makeBody(THREE) {
  const V3 = THREE.Vector3;
  const smooth2 = (pts, closed, n) => new THREE.CatmullRomCurve3(pts.map(([u, v]) => new V3(u, v, 0)), closed, 'centripetal').getSpacedPoints(n).map((p) => [p.x, p.y]);
  const GRILLE = smooth2(mirror(GRILLE_HALF), true, 120);
  const CHIN = smooth2(mirror(CHIN_HALF), true, 60);

  /** What a point of the shell is made of. */
  function region(x, y, z) {
    const az = z < 0 ? -z : z;
    if (x < -0.3) {
      if (x < -0.55 && inside(GRILLE, z, y)) return 'grille';
      if (y > 0.45 && inHead(x, y, az)) return 'lamp';
      if (x < -0.45 && inside(INTAKE, az, y)) return 'intake';
      if (x < -0.6 && inside(CHIN, z, y)) return 'intake';
      if (y < 0.166 && x < -0.44) return 'trim';                     // the splitter
    } else if (x > 3.2) {
      if (x > 3.25 && inLamp(REARL, x, y, az)) return 'tail';
      if (y < 0.385 - 0.06 * sstep(0.6, 0.86, az) && az < 0.86) return 'trim';   // the diffuser
    }
    if (y > 0.9) {
      if (az < SPOILER.half - 0.015 && x > SPOILER.lead(az) + 0.012 && x < SPOILER.trail(az) - 0.02) return 'trim';   // the well the spoiler rose from
      if (az < 0.8 && x > screenBase(az) - 0.085 && x < screenBase(az) + 0.02) return 'trim';   // the cowl under the wipers
      if (az < 0.76 && x > 2.38 && x < 2.8 - 0.06 * (az / 0.74) * (az / 0.74)) return 'fabric'; // the folded soft top's cover
    } else if (az > 0.6) {
      if (y < DIM.sill && x > 0.38 && x < 2.31) return 'trim';       // the skirts
      if (x > 0.47 && x < 0.73 && y > 0.796 && y < 0.834) return 'vent';   // the vent in the front wing
    }
    return 'paint';
  }

  // ---------- skins: the shell as four height fields that overlap at their rims ----------
  const nrm = [0, 0, 0];
  const SCORE = { top: (n) => n[1], side: (n) => Math.abs(n[2]), front: (n) => -n[0], rear: (n) => n[0] };
  function skin(kind, a0, a1, b0, b1, step, at) {
    const na = Math.round((a1 - a0) / step), nb = Math.round((b1 - b0) / step), row = nb + 1;
    const count = (na + 1) * row;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), tr = new Float32Array(count), dr = new Float32Array(count);
    const ok = new Uint8Array(count), good = new Uint8Array(count), p = [0, 0, 0];
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
      const k = i * row + j;
      if (!at(a0 + ((a1 - a0) * i) / na, b0 + ((b1 - b0) * j) / nb, p)) continue;
      ok[k] = 1;
      pos.set(p, k * 3);
      normalAt(p[0], p[1], p[2], nrm);
      nor.set(nrm, k * 3);
      good[k] = SCORE[kind](nrm) > 0.35 ? 1 : 0;      // this view sees the surface well here
      tr[k] = trim(p[0], p[1], p[2]);
      dr[k] = door(p[0], p[1], p[2]);
    }
    const idx = [];
    const tri = (a, b, c) => { if (ok[a] && ok[b] && ok[c] && (good[a] || good[b] || good[c])) idx.push(a, b, c); };
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
      tri(a, b, c); tri(a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aTrim', new THREE.BufferAttribute(tr, 1));
    g.setAttribute('aDoor', new THREE.BufferAttribute(dr, 1));
    g.setIndex(idx);
    return g;
  }
  function mirrorZ(src) {
    const g = src.clone();
    const P = g.attributes.position, Nn = g.attributes.normal, D = g.attributes.aDoor;
    for (let i = 0; i < P.count; i++) { P.setZ(i, -P.getZ(i)); Nn.setZ(i, -Nn.getZ(i)); D.setX(i, -1); }
    return g;
  }
  function skins(step = 0.04) {
    const top = skin('top', -0.96, 3.8, -0.98, 0.98, step, (x, z, p) => { const y = solveY(x, z); if (!(y === y)) return false; p[0] = x; p[1] = y; p[2] = z; return true; });
    const left = skin('side', -0.96, 3.8, 0.08, 1.06, step, (x, y, p) => { const z = solveZ(x, y); if (!(z === z)) return false; p[0] = x; p[1] = y; p[2] = z; return true; });
    const front = skin('front', -0.98, 0.98, 0.08, 1.0, step, (z, y, p) => { const x = solveXF(z, y); if (!(x === x) || x > 1.1) return false; p[0] = x; p[1] = y; p[2] = z; return true; });
    const rear = skin('rear', -0.98, 0.98, 0.08, 1.06, step, (z, y, p) => { const x = solveXR(z, y); if (!(x === x) || x < 2.75) return false; p[0] = x; p[1] = y; p[2] = z; return true; });
    return [{ kind: 'top', geometry: top }, { kind: 'side', geometry: left }, { kind: 'side', geometry: mirrorZ(left) }, { kind: 'front', geometry: front }, { kind: 'rear', geometry: rear }];
  }
  /**
   * Decides what becomes of a point sampled on a skin: null (not there: cut away, or another skin's share),
   * or { door, region }. Each point of the shell belongs to the skin that sees it most squarely.
   */
  function classify(kind, x, y, z, nx, ny, nz) {
    const sTop = ny, sSide = nz < 0 ? -nz : nz, sEnd = nx < 0 ? -nx : nx;
    if (kind === 'top') { if (!(sTop >= sSide && sTop >= sEnd)) return null; }
    else if (kind === 'side') { if (!(sSide > sTop && sSide >= sEnd)) return null; }
    else if (!(sEnd > sTop && sEnd > sSide) || (kind === 'front') !== (nx < 0)) return null;
    if (trim(x, y, z) < 0) return null;
    return { door: door(x, y, z) > 0, region: region(x, y, z), normal: normalAt(x, y, z, nrm) };
  }

  // ---------- lines: drawn in a flat view, then laid on the shell ----------
  const dense = (pts, step = 0.015) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    return out;
  };
  const lay = (pts, f) => { const out = []; if (pts.length < 2) return out; dense(pts).forEach(([u, v]) => { const p = f(u, v); if (p && p.x === p.x && p.y === p.y && p.z === p.z) out.push(p); }); return out; };
  const onTop = (pts) => lay(pts, (x, z) => new V3(x, solveY(x, z), z));
  // on the flank only: above or below it, the side view's line of sight meets the top or the underside somewhere in the
  // middle of the car, and a line laid there would jump across to it
  const onSide = (pts, sign = 1) => lay(pts, (x, y) => { const z = solveZ(x, y); return z > 0.6 ? new V3(x, y, sign * z) : null; });
  const onFront = (pts) => lay(pts, (z, y) => new V3(solveXF(z, y), y, z));
  const onRear = (pts) => lay(pts, (z, y) => new V3(solveXR(z, y), y, z));
  const flipU = (pts) => pts.map(([u, v]) => [-u, v]);
  const flipV = (pts) => pts.map(([u, v]) => [u, -v]);
  const sm = (pts, n = 40, closed = false) => smooth2(pts, closed, n);
  const loop = (pts) => pts.concat([pts[0]]);
  const circle = (cu, cv, r, a0 = 0, a1 = 360, n = 48) => Array.from({ length: n + 1 }, (_, k) => { const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180; return [cu + Math.cos(a) * r, cv + Math.sin(a) * r]; });
  const rrect = (u0, v0, u1, v1, r) => loop([].concat(circle(u1 - r, v1 - r, r, 0, 90, 6), circle(u0 + r, v1 - r, r, 90, 180, 6), circle(u0 + r, v0 + r, r, 180, 270, 6), circle(u1 - r, v0 + r, r, 270, 360, 6)));

  // a point of the shell from a lamp's unrolled coordinates: t outwards and round the corner, at height y (s: +1 left, -1 right)
  // a point of the shell from the head lamp's flat view: (U, V) there, found along the line of sight (s: +1 left, -1 right)
  const headPoint = (U, V, s) => {
    const { d, u, v } = HEAD, at = (k, t) => U * u[k] + V * v[k] + t * d[k];
    let out = 1.75, inn = 0.6;
    if (!(solid(at(0, inn), at(1, inn), at(2, inn)) < 0)) return new V3(NaN, NaN, NaN);
    for (let i = 0; i < 18; i++) { const m = 0.5 * (out + inn); if (solid(at(0, m), at(1, m), at(2, m)) > 0) out = m; else inn = m; }
    const t = 0.5 * (out + inn);
    return new V3(at(0, t), at(1, t), s * at(2, t));
  };
  const headAt = (k, drop = 0) => [HEAD.tip[0] + HEAD.along[0] * HEAD.len * k + HEAD.down[0] * drop, HEAD.tip[1] + HEAD.along[1] * HEAD.len * k + HEAD.down[1] * drop];   // along the upper edge, and down from it
  const rearPoint = (t, y, s) => {
    if (t <= 0.84) return new V3(solveXR(t, y), y, s * t);
    let lo = 3.15, hi = 3.62;
    for (let i = 0; i < 16; i++) { const m = 0.5 * (lo + hi), w = solveZ(m, y); if (w === w && w + REARL.turn(m) > t) lo = m; else hi = m; }
    return new V3(0.5 * (lo + hi), y, s * solveZ(0.5 * (lo + hi), y));
  };
  // a polyline through unrolled points [[t, y], ...], laid on the shell
  const span = (point, s, pts) => dense(pts, 0.012).map(([t, y]) => point(t, y, s)).filter((q) => q.x === q.x && q.y === q.y && q.z === q.z);
  const lampEdges = (L, point, s) => [span(point, s, [L.tip, L.tail]), span(point, s, [L.tip, L.chin]), span(point, s, [L.chin, L.tail])];
  const ringOn = (point, s, t0, y0, rr) => span(point, s, circle(t0, y0, rr, 0, 360, 12));

  /** All drawn lines of the shell: [{ pts: Vector3[], tone, door }]. `door` lines move with the driver's door. */
  function lines() {
    const out = [];
    const add = (pts, tone = 'ink', onDoor = false) => { if (pts.length > 1) out.push({ pts, tone, door: onDoor }); };
    // a line across the left flank is cut where it crosses onto the door
    const split = (pts, tone = 'ink') => {
      let run = [], was = null;
      pts.forEach((p) => {
        const d = door(p.x, p.y, p.z) > 0;
        if (was !== null && d !== was) { run.push(p); add(run, tone, was); run = []; }
        run.push(p); was = d;
      });
      add(run, tone, was);
    };
    const both = (pts2, on, tone) => { split(on(pts2, 1), tone); add(on(pts2, -1), tone); };

    // --- flanks ---
    DIM.wheels.forEach((wl) => both(circle(wl.x, DIM.wheelY, wl.arch + 0.004, -32, 212, 80), onSide));      // wheel arch lips
    const shoulder = sm([[-0.36, 0.765], [0.2, 0.84], [0.6, 0.872], [1.2, 0.885], [1.9, 0.9], [2.6, 0.938], [3.2, 0.948], [3.42, 0.944]], 150);
    both(shoulder, onSide);
    both(sm([[0.5, 0.335], [1.2, 0.395], [1.9, 0.465], [2.27, 0.515]], 70), onSide);                         // the crease low on the door
    both([[0.39, DIM.sill], [2.3, DIM.sill]], onSide);                                                      // top of the skirts
    both([[0.44, 0.19], [2.26, 0.19]], onSide, 'bright');                                                   // their bright strip
    both(rrect(0.47, 0.796, 0.73, 0.834, 0.017), onSide);                                                   // wing vent
    both([[0.5, 0.815], [0.7, 0.815]], onSide, 'bright');                                                 // its fin
    // door shut lines (the same line belongs to the door and to the opening it leaves)
    // Each end of a door is one line in space: up the flank, over the shoulder, and in across the top to the cockpit's
    // rim. It has to leave the flank where the flank ends. Laid on as a side-view line all the way up, its last point
    // lands on top of the car at the centre line (there is no flank at that height), and the open door then carries a
    // long stray line across the cabin.
    const doorEnd = (f, s) => {
      const pts = [];
      for (let k = 0; k <= 40; k++) {                               // up the flank, until it rolls over into the top
        const y = DIM.sill + ((0.96 - DIM.sill) * k) / 40, x = f(y), z = solveZ(x, y);
        if (z === z && (y < 0.85 || z > 0.885)) pts.push(new V3(x, y, s * z));
      }
      const z0 = Math.abs(pts[pts.length - 1].z);
      for (let k = 1; k <= 12; k++) {                               // in across the top: there the door ends at x = f(height of the surface)
        const z = z0 + ((DIM.open.half - z0) * k) / 12;
        let x = f(0.97);
        for (let i = 0; i < 8; i++) x = f(solveY(x, z));
        pts.push(new V3(x, solveY(x, z), s * z));
      }
      return pts;
    };
    [doorFront, doorRear].forEach((f) => { add(doorEnd(f, 1), 'ink', true); add(doorEnd(f, 1)); add(doorEnd(f, -1)); });
    const doorFoot = [[doorFront(DIM.sill), DIM.sill + 0.001], [doorRear(DIM.sill), DIM.sill + 0.001]];
    add(onSide(doorFoot, 1), 'ink', true); add(onSide(doorFoot, 1)); add(onSide(doorFoot, -1));
    add(onSide(rrect(1.5, 0.872, 1.69, 0.897, 0.011), 1), 'ink', true);                                     // flush door handles
    add(onSide(rrect(1.5, 0.872, 1.69, 0.897, 0.011), -1));

    // --- bonnet and deck (seen from above: x, z) ---
    // the bonnet's outline: its front edge crosses the nose above the badge, cuts back over each lamp to meet the lamp's
    // tail, and from there runs straight back along the wing's crest to the windscreen
    const hoodEdge = sm([[-0.868, 0], [-0.862, 0.2], [-0.85, 0.36], [-0.82, 0.47], [-0.76, 0.57], [-0.68, 0.655], [-0.59, 0.725], [-0.5, 0.775], [-0.42, 0.802], [-0.36, 0.81], [-0.3, 0.81], [0.3, 0.81], [0.958, 0.808]], 170);
    [1, -1].forEach((s) => {
      const fl = s > 0 ? (p) => p : flipV;
      add(onTop(fl(hoodEdge)));
      add(onTop(fl(Array.from({ length: 40 }, (_, k) => { const x = -0.72 + (1.3 * k) / 39; return [x, domeZ(x) + 0.1]; }))), 'soft');   // the power dome's outer flank
    });
    add(onTop(Array.from({ length: 61 }, (_, k) => { const z = -0.808 + (1.616 * k) / 60; return [screenBase(Math.abs(z)) - 0.085, z]; })));   // rear edge of the bonnet
    add(onFront(circle(0, 0.688, 0.027, 0, 360, 18)));                                              // the badge on the nose, below the bonnet's edge
    // the cockpit opening
    const rim = [];
    for (let k = 0; k <= 200; k++) {
      const a = (k / 200) * Math.PI * 2, cx = 1.7, dx = Math.cos(a), dz = Math.sin(a);
      let lo = 0, hi = 1.6;
      for (let i = 0; i < 16; i++) { const m = 0.5 * (lo + hi); if (opening(cx + dx * m, Math.abs(dz * m)) < 0) lo = m; else hi = m; }
      rim.push([cx + dx * lo, dz * lo]);
    }
    const rimL = onTop(rim);
    split(rimL);
    // soft-top cover, boot lid and spoiler
    add(onTop(Array.from({ length: 61 }, (_, k) => { const z = -0.76 + (1.52 * k) / 60; return [2.8 - 0.06 * (z / 0.74) * (z / 0.74), z]; })));
    add(onTop(sm([[3.5, -0.68], [3.2, -0.71], [2.9, -0.69], [2.84, -0.6], [2.83, 0], [2.84, 0.6], [2.9, 0.69], [3.2, 0.71], [3.5, 0.68]], 120)));
    [1, -1].forEach((s) => add(onTop([[2.99, s * 0.49], [SPOILER.lead(0.49) - 0.01, s * 0.49]]), 'soft'));      // the lid's raised middle
    const well = [];                                                                                        // the well under the raised spoiler
    for (let k = 0; k <= 40; k++) { const z = -SPOILER.half + (2 * SPOILER.half * k) / 40; well.push([SPOILER.lead(Math.abs(z)), z]); }
    for (let k = 40; k >= 0; k--) { const z = -SPOILER.half + (2 * SPOILER.half * k) / 40; well.push([SPOILER.trail(Math.abs(z)) - 0.008, z]); }
    add(onTop(loop(well)));

    // --- nose (front view: z, y) ---
    add(onFront(loop(GRILLE)));
    for (let i = 0; i < 7; i++) [1, -1].forEach((s) => {                                                     // the grille's upright bars
      const z0 = s * (0.045 + i * 0.076), bar = [];
      for (let k = 0; k <= 30; k++) {
        const y = 0.34 + (0.305 * k) / 30, z = z0 * (1 + 0.05 * Math.sin((Math.PI * k) / 30));
        if (inside(GRILLE, z, y) && Math.hypot(z, y - 0.494) > 0.118) bar.push([z, y]); else if (bar.length) { add(onFront(bar), 'bright'); bar.length = 0; }
      }
      add(onFront(bar), 'bright');
    });
    add(onFront(circle(0, 0.494, 0.108, 0, 360, 56)), 'bright');                                            // the star
    add(onFront(circle(0, 0.494, 0.096, 0, 360, 48)), 'bright');
    [90, 210, 330].forEach((a) => { const r = (a * Math.PI) / 180; add(onFront([[0, 0.494], [Math.cos(r) * 0.096, 0.494 + Math.sin(r) * 0.096]]), 'bright'); });
    [1, -1].forEach((s) => {
      const fl = s > 0 ? (p) => p : flipU;
      // head lamp: three straight edges; the daytime running light just inside the upper edge, hooked down at the tip; three lenses
      [[HEAD.tip, HEAD.tail], [HEAD.tip, HEAD.chin], [HEAD.chin, HEAD.tail]].forEach((e) => add(span(headPoint, s, e)));
      const hook = [HEAD.tip[0] + (HEAD.chin[0] - HEAD.tip[0]) * 0.5 + HEAD.along[0] * 0.016, HEAD.tip[1] + (HEAD.chin[1] - HEAD.tip[1]) * 0.5 + HEAD.along[1] * 0.016];
      add(span(headPoint, s, [headAt(0.94, 0.011), headAt(0.09, 0.014), hook]), 'blue');
      [0.3, 0.44, 0.58].forEach((k) => add(ringOn(headPoint, s, ...headAt(k, 0.047), 0.018), 'bright'));
      // lower intakes with their two blades
      add(onFront(fl(loop(INTAKE))));
      add(onFront(fl([[0.47, 0.268], [0.86, 0.278]])), 'bright');
      add(onFront(fl([[0.49, 0.228], [0.85, 0.238]])), 'bright');
    });
    add(onFront(loop(CHIN)));
    add(onFront([[-0.8, 0.156], [0.8, 0.156]]), 'bright');                                                  // the splitter's edge

    // --- tail (rear view: z, y) ---
    [1, -1].forEach((s) => {
      const fl = s > 0 ? (p) => p : flipU;
      lampEdges(REARL, rearPoint, s).forEach((e) => add(e));
      add(span(rearPoint, s, [[0.37, lampTop(REARL, 0.37) - 0.014], [1.1, lampTop(REARL, 1.1) - 0.012]]), 'bright');   // the light line inside the lamp
      add(span(rearPoint, s, [[0.62, lampLow(REARL, 0.62) + 0.022], [0.86, lampLow(REARL, 0.86) + 0.03], [1.02, lampLow(REARL, 1.02) + 0.02]]), 'bright');
      add(onRear(fl([[0.69, 0.975], [0.672, lampTop(REARL, 0.672) + 0.002]])));                             // the boot lid's side comes down to the lamp
      add(onRear(fl([[0.5, 0.43], [0.74, 0.43]])), 'red');                                                  // reflector
    });
    add(onRear(rrect(-0.27, 0.5, 0.27, 0.625, 0.015)));                                                     // number plate
    add(onRear(circle(0, 0.966, 0.036, 0, 360, 26)));                                                       // star on the boot, just above the lid's lower edge
    [90, 210, 330].forEach((a) => { const r = (a * Math.PI) / 180; add(onRear([[0, 0.966], [Math.cos(r) * 0.036, 0.966 + Math.sin(r) * 0.036]])); });
    add(onRear([[-REARL.tip[0], REARL.tip[1]], [REARL.tip[0], REARL.tip[1]]]));                              // the boot lid's lower edge: straight from lamp to lamp
    add(onRear(sm([[-0.86, 0.325], [-0.6, 0.385], [0, 0.385], [0.6, 0.385], [0.86, 0.325]], 60)));         // top of the diffuser
    return out;
  }

  return { skins, classify, region, lines, onTop, onSide, onFront, onRear };
}
