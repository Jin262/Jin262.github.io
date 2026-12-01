/* =========================================================================
   Start screen: the blog's engine, built out of small triangular pieces on the page background.
   No text, no buttons. From afar the whole engine is in view; a click zooms in close, the pieces
   part and fade out, and only then the blog shows.

   The engine is the real model (same parts, same fixed 1/60 slow motion) in its own colours:
   every piece takes its part's colour and the same three-step shading the drawn engine has,
   feature edges are chains of ink pieces, and pieces seen edge-on turn to ink like the drawn
   outline. The parts themselves go to the depth buffer only, so the far side stays hidden and
   the pieces read as a solid engine. Light and dark follow the blog's theme.
   ========================================================================= */
import { makeKit, D2R, mod, HUES } from './kit.js?v=4c5a87b9';
import mech from './mechanisms/agent.js?v=4c5a87b9';
import { WELCOME, buildLettering } from './lettering.js?v=4c5a87b9';

const SLOW = 60;                    // same fixed 1/60 slow motion as the home widget
const SPEED = 0.2;                  // same fixed speed
const INTRO_MS = 1500;              // first load: the pieces gather
const ENTER_MS = 2600;              // click: zoom in close, then the pieces part, fade out, and the blog shows
const RETURN_MS = 2000;             // back to the start screen: the page colour covers the blog, then the pieces gather
const LAYER = 1;                    // the camera only sees this layer: piece clouds and depth-only parts
const FOV = 30, FOV_DIVE = 52;

const VERT = /* glsl */`
  attribute vec3 bary;
  attribute vec3 iPos;      // where the piece sits, in its part's own space
  attribute vec3 iNrm;      // the surface normal there
  attribute vec4 iRnd;      // x: turn, y: size, z: tone, w: burst speed
  uniform float uScatter, uSpread, uSize, uScale, uBillboard, uFade, uToon, uRim, uPale, uBorder, uHaze, uNear, uRange;
  uniform vec3 uCentre, uTint, uInk, uRimCol, uBg;
  varying vec3 vBary;
  varying vec3 vFill;
  varying vec3 vLine;

  vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1) * vec3(127.1, 311.7, 74.7)) * 43758.5453) - 0.5; }

  void main() {
    vBary = bary;
    float e = uScatter;
    vec4 wc = modelMatrix * vec4(iPos, 1.0);
    // burst: away from the middle of the engine, each piece at its own speed and with its own kick
    vec3 dir = normalize(wc.xyz - uCentre + hash3(iRnd.x * 37.0 + iRnd.w * 11.0) * 2.4);
    wc.xyz += dir * (e * uSpread * iRnd.w);
    vec4 mv = viewMatrix * wc;

    vec3 nW = normalize(mat3(modelMatrix) * iNrm);
    vec3 nV = uBillboard > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(mat3(viewMatrix) * nW);
    float facing = dot(nV, normalize(-mv.xyz));
    float loose = max(uBillboard, smoothstep(0.0, 0.3, e));       // flying pieces turn to face the camera
    vec3 n = normalize(mix(nV, vec3(0.0, 0.0, 1.0), loose));
    vec3 t = normalize(cross(n, abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 b = cross(n, t);
    float ang = iRnd.x + e * 7.0 * (iRnd.w - 0.75);              // and tumble
    float ca = cos(ang), sa = sin(ang);
    vec2 c = vec2(ca * position.x - sa * position.y, sa * position.x + ca * position.y);
    // a piece on the far side of its part is not there while the engine is whole; every piece shrinks as it fades
    float front = mix(1.0, smoothstep(-0.05, 0.2, facing), (1.0 - uBillboard) * (1.0 - smoothstep(0.0, 0.5, e)));
    mv.xyz += (t * c.x + b * c.y) * (uSize * uScale * iRnd.y * front * (0.35 + 0.65 * uFade));
    mv.z += 0.012 + fract(iRnd.x * 7.31) * 0.012;                 // on top of its own surface; each at its own height so overlaps stay put
    gl_Position = projectionMatrix * mv;
    gl_Position.z -= min(e * 0.05, 0.02) * gl_Position.w;         // once loose, no part hides a piece any more

    // the drawn engine's own shading: its fixed light in three flat steps plus its sky/ground fill
    float ndl = dot(nW, normalize(vec3(4.0, 8.0, 6.0)));
    float ramp = ndl > 0.3333 ? 1.0 : (ndl > -0.3333 ? 0.8039 : 0.5882);
    vec3 lit = (vec3(2.2 * ramp) + mix(vec3(0.254, 0.305, 0.402), vec3(1.0), 0.5 + 0.5 * nW.y) * 1.5) * 0.31831;
    float shaded = uToon * (1.0 - uBillboard);
    vec3 fill = uTint * mix(vec3(1.0), min(lit, vec3(1.25)), shaded) * mix(1.0, iRnd.z, shaded);
    // pieces seen edge-on take the outline colour: the drawn outline of round parts
    float rim = uRim * (1.0 - uBillboard) * (1.0 - loose) * (1.0 - smoothstep(0.1, 0.36, facing));
    fill = mix(fill, uRimCol, rim);
    float haze = uHaze * clamp((-mv.z - uNear) / uRange, 0.0, 1.0) * (1.0 - e);
    float wash = max(max(uPale, haze), 1.0 - uFade);              // towards the page colour: faint, far, or fading out
    vFill = mix(fill, uBg, wash);
    vLine = mix(mix(fill, uInk, uBorder * (1.0 - rim)), uBg, wash);
  }`;

const FRAG = /* glsl */`
  uniform float uLine, uAlpha, uFade, uSoft;
  varying vec3 vBary;
  varying vec3 vFill;
  varying vec3 vLine;
  void main() {
    // a thin border a constant number of pixels wide, so each piece stays a piece
    vec3 d = fwidth(vBary);
    vec3 s = smoothstep(d * max(uLine - 0.6, 0.0), d * (uLine + 0.6), vBary);
    float edge = 1.0 - min(min(s.x, s.y), s.z);
    gl_FragColor = vec4(mix(vFill, vLine, edge), uAlpha * mix(1.0, uFade, uSoft));
    #include <colorspace_fragment>
  }`;

/**
 * Builds the start screen on `canvas` inside `root`.
 *   intro: true  -> starts right away, the pieces gather (first visit)
 *   intro: false -> stays hidden until show() (opened from the header button)
 *   text: true -> "Welcome" is handwritten through the engine once it is whole (its start behind the engine, its end in front)
 * Returns { enter(), show() }. `root` gets data-mode (intro | idle | enter | hidden | return)
 * and fires "splash:hidden" when the blog should take over.
 */
export function createSplash({ root, canvas, intro = true, style = {}, text = false, textStyle = {} }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const K = small ? 1.5 : 1;        // small screens: fewer, larger pieces
  const S = { gap: 0.07, size: 0.058, border: 0.4, rim: 1, edgeGap: 0.04, edgeScale: 0.5, dust: 1, ...style };

  // ---------- the engine model (the same one the widget draws; here it only feeds the pieces) ----------
  const N = mech.instances.count, CYCLE = mech.cycle, D = mech.driver;
  const rpm = D.target(SPEED);
  const degPerSec = D.degPerSec(rpm) / SLOW;
  const state = { theta: mech.start ?? 0, playing: true, input: SPEED, rate: rpm, slow: SLOW, focus: 0, phi: new Array(N).fill(0), layers: { frame: true, callouts: false }, mech: {} };
  const phiOf = (i, th = state.theta) => mod(th - (mech.instances.offset?.[i] ?? 0), CYCLE);
  const api = { state, phaseOf: () => 0, phiOf, bounds: () => [], cycle: CYCLE };

  const kit = makeKit(canvas);
  const { THREE, renderer, camera, scene } = kit;
  kit.controls.enabled = false;
  camera.layers.set(LAYER);
  const model = mech.build(kit, api);
  if (model.root && !model.root.parent) scene.add(model.root);
  (mech.layers || []).forEach((l) => model.setLayer?.(l.key, l.on !== false));
  const pose = (dt) => { for (let i = 0; i < N; i++) state.phi[i] = phiOf(i); model.pose(state.theta, dt, state); };
  pose(0);

  const V = mech.view;
  const TARGET = new THREE.Vector3(...V.target);
  const VIEW_DIR = new THREE.Vector3(...V.dir).normalize();
  const RADIUS = V.radiusFigure ?? V.radius;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- shared uniforms and materials ----------
  // Colours are the model's own Color objects, shared by reference: when the theme recolours the model
  // (or the exhaust heats up, or a cylinder changes stroke) the pieces follow with no extra work.
  const G = {
    uScatter: { value: 1 }, uFade: { value: 0 }, uSpread: { value: RADIUS * 2.5 }, uCentre: { value: TARGET.clone() },
    uSize: { value: S.size * K }, uLine: { value: 1 }, uNear: { value: 10 }, uRange: { value: RADIUS * 2.6 },
    uInk: { value: kit.INK }, uRimCol: { value: kit.outlineMat.uniforms.uColor.value }, uBg: { value: new THREE.Color(1, 1, 1) },
  };
  const made = [];
  function material({ tint, billboard = false, scale = 1, toon = false, rim = 0, pale = 0, border = 0, haze = 0, alpha = 1, soft = false }) {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...G,                                         // the same objects in every material: one write moves them all
        uTint: { value: tint }, uBillboard: { value: billboard ? 1 : 0 }, uScale: { value: scale }, uToon: { value: toon ? 1 : 0 },
        uRim: { value: rim }, uPale: { value: pale }, uBorder: { value: border }, uHaze: { value: haze },
        uAlpha: { value: alpha }, uSoft: { value: soft ? 1 : 0 },
      },
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      transparent: soft, depthWrite: !soft, depthTest: true,   // solid pieces sort by depth like real parts; soft ones (glass, gas) blend over them
    });
    made.push(m);
    return m;
  }
  const cache = new Map();
  const shared = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  // the parts themselves: depth only, pushed back a little so the pieces on their surface win
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 });

  // ---------- one cloud = one instanced triangle ----------
  const CORNERS = new Float32Array([0, 1, 0, -0.8660254, -0.5, 0, 0.8660254, -0.5, 0]);
  const BARY = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const inst = (a, size) => (a.isBufferAttribute ? a : new THREE.InstancedBufferAttribute(a, size));
  function cloudGeometry(n, pos, nrm, sizeLo = 0.8, sizeHi = 1.2) {
    const r = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) r.set([Math.random() * 6.2832, rnd(sizeLo, sizeHi), rnd(0.94, 1.04), rnd(0.4, 1.15)], i * 4);
    if (!nrm) { nrm = new Float32Array(n * 3); for (let i = 0; i < n; i++) nrm[i * 3 + 1] = 1; }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(CORNERS, 3));
    g.setAttribute('bary', new THREE.BufferAttribute(BARY, 3));
    g.setAttribute('iPos', inst(pos, 3));
    g.setAttribute('iNrm', inst(nrm, 3));
    g.setAttribute('iRnd', inst(r, 4));
    g.instanceCount = n;
    return g;
  }
  let pieces = 0;
  function addCloud(parent, geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.layers.set(LAYER);
    parent.add(m);                    // rides along with its part
    pieces += geo.instanceCount;
    return m;
  }

  // ---------- sampling: evenly spaced points on a surface (dart throwing on a grid) ----------
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), pt = new THREE.Vector3(), nn = new THREE.Vector3();
  const cellKey = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
  function sampleSurface(geo, gap) {
    const Pa = geo.attributes.position, Na = geo.attributes.normal, I = geo.index;
    const count = Math.floor((I ? I.count : Pa.count) / 3);
    const cum = new Float64Array(count);
    const corner = (k, j) => (I ? I.getX(k * 3 + j) : k * 3 + j);
    let area = 0;
    for (let k = 0; k < count; k++) {
      va.fromBufferAttribute(Pa, corner(k, 0)); vb.fromBufferAttribute(Pa, corner(k, 1)); vc.fromBufferAttribute(Pa, corner(k, 2));
      area += ab.subVectors(vb, va).cross(ac.subVectors(vc, va)).length() * 0.5;
      cum[k] = area;
    }
    if (!(area > 0)) return null;
    const tries = Math.ceil((area / (gap * gap)) * 2.6) + 4;
    const inv = 1 / gap, gap2 = gap * gap;
    const grid = new Map();
    const pos = [], nrm = [];
    for (let s = 0; s < tries; s++) {
      const x = Math.random() * area;
      let lo = 0, hi = count - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid; }
      const a = corner(lo, 0), b = corner(lo, 1), c = corner(lo, 2);
      va.fromBufferAttribute(Pa, a); vb.fromBufferAttribute(Pa, b); vc.fromBufferAttribute(Pa, c);
      let u = Math.random(), v = Math.random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      ab.subVectors(vb, va); ac.subVectors(vc, va);
      pt.copy(va).addScaledVector(ab, u).addScaledVector(ac, v);
      const gx = Math.floor(pt.x * inv), gy = Math.floor(pt.y * inv), gz = Math.floor(pt.z * inv);
      let ok = true;
      for (let dx = -1; dx <= 1 && ok; dx++) for (let dy = -1; dy <= 1 && ok; dy++) for (let dz = -1; dz <= 1 && ok; dz++) {
        const cell = grid.get(cellKey(gx + dx, gy + dy, gz + dz));
        if (!cell) continue;
        for (let q = 0; q < cell.length; q += 3) {
          const ex = cell[q] - pt.x, ey = cell[q + 1] - pt.y, ez = cell[q + 2] - pt.z;
          if (ex * ex + ey * ey + ez * ez < gap2) { ok = false; break; }
        }
      }
      if (!ok) continue;
      const key = cellKey(gx, gy, gz);
      let cell = grid.get(key);
      if (!cell) grid.set(key, (cell = []));
      cell.push(pt.x, pt.y, pt.z);
      if (Na) {
        na.fromBufferAttribute(Na, a); nb.fromBufferAttribute(Na, b); nc.fromBufferAttribute(Na, c);
        nn.copy(na).multiplyScalar(1 - u - v).addScaledVector(nb, u).addScaledVector(nc, v);
      }
      if (!Na || nn.lengthSq() < 1e-6) nn.crossVectors(ab, ac);
      nn.normalize();
      pos.push(pt.x, pt.y, pt.z);
      nrm.push(nn.x, nn.y, nn.z);
    }
    return { n: pos.length / 3, pos: new Float32Array(pos), nrm: new Float32Array(nrm) };
  }
  // evenly spaced points along line segments / a loop / a strip
  function sampleLines(geo, gap, kind) {
    const Pa = geo.attributes.position, out = [];
    let carry = Math.random() * gap;
    const seg = (i, j) => {
      va.fromBufferAttribute(Pa, i); vb.fromBufferAttribute(Pa, j);
      const len = va.distanceTo(vb);
      if (len < 1e-6) return;
      let s = gap - carry;
      while (s <= len) { pt.copy(va).lerp(vb, s / len); out.push(pt.x, pt.y, pt.z); s += gap; }
      carry = len - (s - gap);
    };
    if (kind === 'segments') for (let i = 0; i + 1 < Pa.count; i += 2) seg(i, i + 1);
    else {
      for (let i = 0; i + 1 < Pa.count; i++) seg(i, i + 1);
      if (kind === 'loop' && Pa.count > 2) seg(Pa.count - 1, 0);
    }
    return { n: out.length / 3, pos: new Float32Array(out) };
  }
  // small parts get smaller, denser pieces so they keep their shape (judged by the part's middle dimension)
  const dim = new THREE.Vector3();
  function detail(geo) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    geo.boundingBox.getSize(dim);
    const s = [dim.x, dim.y, dim.z].sort((p, q) => p - q);
    return Math.min(1, Math.max(0.5, s[1] / 0.34));
  }

  // ---------- sort the model's objects (collect first: the clouds are added to the same tree) ----------
  const solids = [], glass = [], gases = [], springs = [], edgeSets = [], ghostSets = [], markSets = [], pointSets = [];
  scene.traverse((o) => {
    const m = o.material;
    if (o.isMesh) {
      if (m === kit.outlineMat || m === kit.ghostFill) return;
      if (m.isMeshToonMaterial) (m.transparent ? glass : solids).push(o);
      else if (m.isMeshBasicMaterial) (m.transparent ? gases : springs).push(o);
    } else if (o.isLineSegments || o.isLineLoop || o.isLine) {
      const kind = o.isLineSegments ? 'segments' : o.isLineLoop ? 'loop' : 'strip';
      if (m === kit.lineMat) { if (kind !== 'strip') edgeSets.push({ o, kind }); }
      else if (m === kit.ghostLine) ghostSets.push({ o, kind });
      else if (kind === 'strip') markSets.push(o);              // the red timing marks on the pulleys and the flywheel
    } else if (o.isPoints) pointSets.push(o);
  });

  const live = [];                  // clouds whose opacity or positions the model changes every frame
  const occluders = [];             // the depth-only parts: they hide the far side only while the engine is whole
  let whole = true;

  // solid parts: pieces lying on the surface in the part's colour + the part itself as a depth-only occluder
  solids.forEach((mesh) => {
    const k = detail(mesh.geometry);
    const s = sampleSurface(mesh.geometry, S.gap * K * k);
    if (!s || !s.n) return;
    const outlined = mesh.parent.children.some((c) => c.isMesh && c.material === kit.outlineMat);   // drawn with an outline in the model
    const src = mesh.material;
    const mat = shared(`solid|${src.uuid}|${k.toFixed(2)}|${outlined}`, () => material({ tint: src.color, scale: k, toon: true, rim: outlined ? S.rim : 0, border: S.border, haze: 0.1 }));
    addCloud(mesh, cloudGeometry(s.n, s.pos, s.nrm), mat);
    const occluder = new THREE.Mesh(mesh.geometry, depthMat);
    occluder.layers.set(LAYER);
    mesh.add(occluder);
    occluders.push(occluder);
  });
  // valve springs: a thin ink coil
  springs.forEach((mesh) => {
    const s = sampleSurface(mesh.geometry, 0.042 * K);
    if (!s || !s.n) return;
    addCloud(mesh, cloudGeometry(s.n, s.pos, null), shared('spring', () => material({ tint: mesh.material.color, billboard: true, scale: 0.4, pale: 0.35 })));
  });
  // intake plenum and runners (glass in the model): a see-through skin in the glass colour, hiding nothing
  glass.forEach((mesh) => {
    const s = sampleSurface(mesh.geometry, 0.085 * K);
    if (!s || !s.n) return;
    const src = mesh.material;
    addCloud(mesh, cloudGeometry(s.n, s.pos, s.nrm), shared(`glass|${src.uuid}`, () => material({ tint: src.color, toon: true, border: 0.3, alpha: 0.5, soft: true })));
  });
  // the gas in each cylinder: the model's colour and strength for the stroke it is in (intake, compression, power, exhaust)
  gases.forEach((mesh) => {
    const s = sampleSurface(mesh.geometry, 0.064 * K);
    if (!s || !s.n) return;
    const mat = material({ tint: mesh.material.color, scale: 1.1, border: 0.25, alpha: 0.5, soft: true });
    addCloud(mesh, cloudGeometry(s.n, s.pos, s.nrm), mat);
    live.push({ kind: 'gas', mat, src: mesh.material });
  });
  // feature edges, piston rings and the belt: chains of small ink pieces. These are the drawing's lines.
  const edgeMat = material({ tint: kit.INK, billboard: true, scale: S.edgeScale });
  edgeSets.forEach(({ o, kind }) => {
    const s = sampleLines(o.geometry, S.edgeGap * K, kind);
    if (s.n) addCloud(o, cloudGeometry(s.n, s.pos, null), edgeMat);
  });
  // the block (dashed casing in the model) and the rings on the runners: faint ink
  const ghostMat = material({ tint: kit.INK, billboard: true, scale: 0.42 });
  ghostSets.forEach(({ o, kind }) => {
    const s = sampleLines(o.geometry, 0.1 * K, kind);
    if (s.n) addCloud(o, cloudGeometry(s.n, s.pos, null), ghostMat);
  });
  // timing marks: short red lines that make the rotation visible
  markSets.forEach((o) => {
    const s = sampleLines(o.geometry, 0.035 * K, 'strip');
    if (s.n) addCloud(o, cloudGeometry(s.n, s.pos, null), shared(`mark|${o.material.uuid}`, () => material({ tint: o.material.color, billboard: true, scale: 0.42 })));
  });
  // belt teeth and the dots flowing through intake and exhaust: the model moves these points every frame
  pointSets.forEach((pts) => {
    const src = pts.geometry.attributes.position;
    const stream = !!pts.material.map;
    const iPos = new THREE.InstancedBufferAttribute(src.array, 3).setUsage(THREE.DynamicDrawUsage);
    const mat = stream ? material({ tint: pts.material.color, billboard: true, scale: 0.62, alpha: 0, soft: true }) : material({ tint: kit.INK, billboard: true, scale: 0.5 });
    addCloud(pts.parent, cloudGeometry(src.count, iPos, null, 0.85, 1.15), mat);
    live.push({ kind: stream ? 'stream' : 'teeth', mat, iPos, src: pts.material });
  });
  // loose pieces drifting around the engine, in the engine's own colours
  const dust = new THREE.Group();
  dust.position.copy(TARGET);
  scene.add(dust);
  const dustTints = [kit.M.steel.color, kit.M.dark.color, kit.M.steel.color, kit.INK, new THREE.Color(HUES.blue), new THREE.Color(HUES.ochre), new THREE.Color(HUES.red)];
  const dustMats = [];
  dustTints.forEach((tint) => {
    const n = Math.round((small ? 40 : 80) * S.dust);
    if (!n) return;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // anywhere around the engine except in front of it: nothing may float between the camera and the engine
      do {
        const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = RADIUS * (1.3 + 3.0 * Math.pow(Math.random(), 1.7));   // more of them near the engine, few far out
        pt.set(Math.sin(b) * Math.cos(a) * r * 1.25, Math.cos(b) * r * 0.8, Math.sin(b) * Math.sin(a) * r);
      } while (pt.dot(VIEW_DIR) > 0 && nn.copy(pt).addScaledVector(VIEW_DIR, -pt.dot(VIEW_DIR)).length() < RADIUS * 1.35);
      p.set([pt.x, pt.y, pt.z], i * 3);
    }
    const mat = material({ tint, billboard: true, scale: 0.9, pale: 0.6, border: 0.5 });
    dustMats.push(mat);
    addCloud(dust, cloudGeometry(n, p, null, 0.5, 1.6), mat);
  });

  // ---------- optional lettering: "Welcome", handwritten in one stroke, slanted through the engine ----------
  // It stands upright in the scene on a plane that runs from behind the engine on the left to in front of it on the
  // right, so the parts hide its start, it cuts through the middle, and it ends in front. A solid line, not pieces.
  const T = { slant: 10, fill: 0.7, fillNarrow: 0.9, y: -0.3, depth: -1.2, across: 0, gradient: 0, ...textStyle };
  const WRITE_MS = 2600;            // how long the pen takes
  let word = null, pen = 0;
  // the camera's right and the horizontal "away from the camera", for the default view
  const viewRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), VIEW_DIR).normalize();
  const viewAway = new THREE.Vector3(-VIEW_DIR.x, 0, -VIEW_DIR.z).normalize();
  function layoutWord() {
    const a = T.slant * D2R;
    const along = viewRight.clone().multiplyScalar(Math.cos(a)).addScaledVector(viewAway, -Math.sin(a)).normalize();   // left end far, right end near
    const upv = new THREE.Vector3(0, 1, 0);
    const towards = new THREE.Vector3().crossVectors(along, upv).normalize();
    const visible = 2 * dFar * Math.tan((FOV * D2R) / 2) * camera.aspect;           // width of the view at the engine's distance
    const k = (visible * (camera.aspect < 1 ? T.fillNarrow : T.fill)) / Math.cos(a) / word.width;
    const centre = TARGET.clone().addScaledVector(viewRight, T.across).addScaledVector(viewAway, T.depth);
    centre.y += T.y;
    word.group.matrix.makeBasis(along, upv, towards).scale(new THREE.Vector3(k, k, k)).setPosition(centre);
    word.group.matrixWorldNeedsUpdate = true;
  }
  if (text) {
    word = buildLettering(THREE, WELCOME, { gradient: !!T.gradient });
    word.group.traverse((o) => o.layers.set(LAYER));
    scene.add(word.group);
  }

  // ---------- light / dark: the blog's theme ----------
  const html = document.documentElement, media = matchMedia('(prefers-color-scheme: dark)');
  const themeNow = () => (html.dataset.theme === 'dark' || html.dataset.theme === 'light' ? html.dataset.theme : media.matches ? 'dark' : 'light');
  function applyTheme() {
    kit.setTheme(themeNow());                                     // recolours the model: parts, ink, outline
    G.uBg.value.setStyle(getComputedStyle(root).backgroundColor || '#ffffff');
    const dark = themeNow() === 'dark';
    if (word) word.setInk(kit.INK);
    edgeMat.uniforms.uPale.value = Math.max(0, 0.85 - kit.lineMat.opacity);   // light: full ink; dark: the model's softer lines
    ghostMat.uniforms.uPale.value = 1 - kit.ghostLine.opacity * 0.6;
    dustMats.forEach((m) => { m.uniforms.uPale.value = dark ? 0.72 : 0.6; });  // loose pieces must not outshine the engine on dark
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(html, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  media.addEventListener('change', applyTheme);

  // ---------- size and camera ----------
  let W = 0, H = 0, dFar = 18;
  function resize() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const half = Math.tan((FOV * D2R) / 2);
    const fit = RADIUS / Math.min(half, half * camera.aspect);     // the model's sphere exactly fills the short side
    dFar = fit * (camera.aspect < 1 ? 1.0 : 0.96);                 // the default view: the whole engine, seen from afar
    if (word) layoutWord();
    G.uLine.value = renderer.getPixelRatio();
  }
  addEventListener('resize', resize);
  resize();

  const ptr = { x: 0, y: 0 }, ptrS = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = (e.clientY / innerHeight) * 2 - 1; });

  // ---------- states ----------
  let mode = 'hidden', t = 0, queued = false, raf = 0, last = performance.now();
  const setMode = (m) => { mode = m; root.dataset.mode = m; };
  const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  function start(m) {
    t = 0; queued = false;
    setMode(m);
    applyTheme();
    resize();
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /** Zoom into the engine and hand over to the blog. */
  function enter() {
    if (mode === 'intro' || mode === 'return') { queued = true; return; }    // clicked while gathering: go as soon as it is whole
    if (mode !== 'idle') return;
    t = 0;
    setMode('enter');
  }
  /** Bring the start screen back over the blog. */
  function show() {
    if (mode !== 'hidden') return;
    root.style.opacity = '0';
    start('return');
  }
  function hide() {
    setMode('hidden');
    renderer.clear();
    root.dispatchEvent(new CustomEvent('splash:hidden'));
    root.style.opacity = '';
  }
  root.addEventListener('click', enter);
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); enter(); } });

  // ---------- loop ----------
  const up = new THREE.Vector3(0, 1, 0), camDir = new THREE.Vector3();
  function frame(now) {
    raf = 0;
    if (mode === 'hidden') return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!document.hidden && W) {
      state.theta += degPerSec * dt;
      pose(dt);

      let e = 0, fade = 1, veil = 1, dist = dFar, fov = FOV, lettering = 1, writing = true;
      if (mode === 'intro' || mode === 'return') {
        t = Math.min(1, t + (dt * 1000) / (mode === 'intro' ? INTRO_MS : RETURN_MS));
        const from = mode === 'intro' ? 0 : 0.2;                  // coming back: first let the page colour cover the blog
        const k = Math.min(1, Math.max(0, (t - from) / (1 - from)));
        veil = mode === 'intro' ? 1 : sstep(0, 0.2, t);
        e = Math.pow(1 - k, 3);                                   // rush together, then settle
        fade = sstep(0, 0.4, k);
        dist = dFar * (1 - 0.3 * Math.pow(1 - k, 2));             // the camera backs away as the engine comes together
        writing = k >= 0.7;                                        // the pen starts once the engine is nearly whole
        if (!writing) pen = 0;
        if (t >= 1) { setMode('idle'); if (queued) { queued = false; enter(); } }
      } else if (mode === 'enter') {
        t = Math.min(1, t + (dt * 1000) / ENTER_MS);
        dist = dFar * (1 - 0.87 * sstep(0, 0.9, t));                   // first zoom in close on the whole engine...
        fov = FOV + (FOV_DIVE - FOV) * sstep(0.35, 0.9, t);
        e = Math.pow(sstep(0.46, 0.92, t), 1.3);                       // ...then the pieces part to let the camera through
        fade = 1 - sstep(0.64, 0.85, t);                               // and are gone, on the plain page colour,
        veil = 1 - sstep(0.87, 1, t);                                  // before it lifts off the blog
        lettering = 1 - sstep(0, 0.3, t);                              // the lettering leaves first
        writing = false;
      }
      G.uScatter.value = e;
      G.uFade.value = fade;
      if (word) {
        if (writing) pen = Math.min(1, pen + (dt * 1000) / WRITE_MS);
        const eased = pen < 0.5 ? 2 * pen * pen : 1 - Math.pow(-2 * pen + 2, 2) / 2;   // the pen eases in and out
        word.write(eased);
        word.setOpacity(lettering);
      }
      if ((e < 0.02) !== whole) {                                  // once the pieces fly, the parts must not cut holes in them
        whole = e < 0.02;
        occluders.forEach((o) => { o.visible = whole; });
      }
      live.forEach((l) => {
        if (l.kind === 'gas') l.mat.uniforms.uAlpha.value = 0.42 + 0.58 * l.src.opacity;
        else { l.iPos.needsUpdate = true; if (l.kind === 'stream') l.mat.uniforms.uAlpha.value = l.src.opacity; }
      });
      root.style.opacity = veil >= 1 ? '' : String(veil);
      if (mode === 'enter' && t >= 1) { hide(); return; }

      // a slow sway and a little parallax from the pointer
      ptrS.x += (ptr.x - ptrS.x) * 0.05; ptrS.y += (ptr.y - ptrS.y) * 0.05;
      camDir.copy(VIEW_DIR).applyAxisAngle(up, Math.sin(now / 4200) * 0.07 - ptrS.x * 0.16);
      camDir.y -= ptrS.y * 0.08;
      camDir.normalize();
      camera.position.copy(TARGET).addScaledVector(camDir, dist);
      camera.lookAt(TARGET);
      if (camera.fov !== fov) camera.fov = fov;
      camera.updateProjectionMatrix();
      G.uNear.value = dist - RADIUS;
      dust.rotation.y = Math.sin(now / 30000) * 0.05;               // the loose pieces only sway
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
  }
  setMode('hidden');
  if (intro) start('intro');

  return { enter, show, get pieces() { return pieces; }, get mode() { return mode; } };
}
