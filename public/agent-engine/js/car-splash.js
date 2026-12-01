/* =========================================================================
   Start screen: an open Mercedes-AMG SL 43 built out of small triangular pieces on the page background.
   The car is a real model (car/sl.js): its shell, wheels and cabin feed the pieces. Every piece takes its
   part's colour and three-step shading, drawn lines are chains of small pieces, and pieces seen edge-on
   turn to ink like a drawn outline. The parts themselves go to the depth buffer only, so the far side
   stays hidden and the pieces read as a solid car. Light and dark follow the blog's theme.
   ========================================================================= */
import { makeKit, D2R, HUES } from './kit.js?v=4c5a87b9';
import { buildCar } from './car/sl.js?v=4c5a87b9';
import { makeSamplers } from './car/sample.js?v=4c5a87b9';
import { WELCOME, buildLettering } from './lettering.js?v=4c5a87b9';

const INTRO_MS = 1500;              // first load: the pieces gather
const CALM_MS = 700;                // reduced motion: a quick fade instead of the drive
const ENTER_MS = 7000;              // click: the door opens, the camera sits down, the car launches, and the blog shows
const RETURN_MS = 2000;             // back to the start screen: the page colour covers the blog, then the pieces gather
const LAYER = 1;                    // the camera only sees this layer: piece clouds and depth-only parts
const FOV = 30, FOV_DIVE = 52;
const WRITE_MS = 2600;              // how long the pen takes to write "Welcome"

const VERT = /* glsl */`
  attribute vec3 bary;
  attribute vec3 iPos;      // where the piece sits, in its part's own space
  attribute vec3 iNrm;      // the surface normal there
  attribute vec4 iRnd;      // x: turn, y: size, z: tone, w: burst speed
  uniform float uScatter, uSpread, uSize, uScale, uBillboard, uFade, uToon, uRim, uPale, uBorder, uHaze, uNear, uRange, uLift, uGloss;
  uniform vec3 uCentre, uTint, uInk, uRimCol, uBg, uLight;
  uniform vec2 uRimAt;
  varying vec3 vBary;
  varying vec3 vFill;
  varying vec3 vLine;

  vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1) * vec3(127.1, 311.7, 74.7)) * 43758.5453) - 0.5; }

  void main() {
    vBary = bary;
    float e = uScatter;
    vec4 wc = modelMatrix * vec4(iPos, 1.0);
    // burst: away from the middle of the car, each piece at its own speed and with its own kick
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
    // a piece on the far side of its part is not there while the car is whole; every piece shrinks as it fades
    float front = mix(1.0, smoothstep(-0.05, 0.2, facing), (1.0 - uBillboard) * (1.0 - smoothstep(0.0, 0.5, e)));
    mv.xyz += (t * c.x + b * c.y) * (uSize * uScale * iRnd.y * front * (0.35 + 0.65 * uFade));
    mv.z += 0.01 + fract(iRnd.x * 7.31) * 0.01 + uLift;           // on top of its own surface; each at its own height so overlaps stay put
    gl_Position = projectionMatrix * mv;
    gl_Position.z -= min(e * 0.05, 0.02) * gl_Position.w;         // once loose, no part hides a piece any more

    // flat shading in three steps from one fixed light, plus a sky/ground fill: the look of the blog's drawn engine
    float ndl = dot(nW, uLight);
    float ramp = ndl > 0.3333 ? 1.0 : (ndl > -0.3333 ? 0.8039 : 0.5882);
    vec3 sky = mix(vec3(0.254, 0.305, 0.402), vec3(1.0), 0.5 + 0.5 * nW.y);
    vec3 lit = (vec3(2.2 * ramp) + sky * 1.5) * 0.31831;
    // paint is glossy: its tone follows the form closely instead of in three flat steps, so bulges and hollows show
    float form = clamp(0.92 + 1.1 * (ndl - 0.7), 0.6, 1.14);
    lit = mix(lit, (vec3(2.6 * form) + sky * 0.8) * 0.31831, uGloss);
    float shaded = uToon * (1.0 - uBillboard);
    vec3 fill = uTint * mix(vec3(1.0), min(lit, vec3(1.25)), shaded) * mix(1.0, iRnd.z, shaded);
    // ...and it catches the light where the surface mirrors the lamp into the eye
    float glint = uGloss * shaded * pow(max(dot(nW, normalize(uLight + normalize(cameraPosition - wc.xyz))), 0.0), 48.0);
    fill = mix(fill, vec3(1.0), 0.2 * glint);
    // pieces seen edge-on take the outline colour: the drawn outline of round parts
    float rim = uRim * (1.0 - uBillboard) * (1.0 - loose) * (1.0 - smoothstep(uRimAt.x, uRimAt.y, facing));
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

// the shell's skins as depth-only surfaces: wheel arches and the cockpit are cut out, and the door is split off
const SKIN_VERT = /* glsl */`
  attribute float aTrim, aDoor;
  varying float vTrim, vDoor;
  void main() { vTrim = aTrim; vDoor = aDoor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKIN_FRAG = /* glsl */`
  uniform float uDoor;
  varying float vTrim, vDoor;
  void main() {
    if (vTrim < 0.0) discard;
    if (uDoor > 0.5 ? vDoor < 0.0 : vDoor > 0.0) discard;
    gl_FragColor = vec4(0.0);
  }`;

/**
 * Builds the start screen on `canvas` inside `root`.
 *   intro: true  -> starts right away, the pieces gather (first visit)
 *   intro: false -> stays hidden until show() (opened from the header button)
 *   still: true  -> no gathering: the whole car at once (for looking at the model)
 * Returns { enter(), show(), ... }. `root` gets data-mode (intro | idle | enter | hidden | return)
 * and fires "splash:hidden" when the blog should take over.
 */
export function createCarSplash({ root, canvas, intro = true, still = false, text = true, style = {}, textStyle = {} }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const K = small ? 1.5 : 1;        // small screens: fewer, larger pieces
  const S = { gap: 0.037, size: 0.039, border: 0.4, rim: 1, edgeGap: 0.021, edgeScale: 0.4, dust: 1, ...style };

  const kit = makeKit(canvas);
  const { THREE, renderer, camera, scene } = kit;
  kit.controls.enabled = false;
  camera.layers.set(LAYER);
  camera.near = 0.05;
  const { sampleSurface, sampleLines } = makeSamplers(THREE);
  const t0 = performance.now();
  const model = buildCar(kit);
  const t1 = performance.now();
  scene.add(model.root);
  scene.updateMatrixWorld(true);

  const V = model.view;
  const TARGET = new THREE.Vector3(...V.target);
  const dirOf = (az, el, out = new THREE.Vector3()) => out.set(-Math.cos(el * D2R) * Math.cos(az * D2R), Math.sin(el * D2R), Math.cos(el * D2R) * Math.sin(az * D2R));
  let shape = innerWidth / innerHeight < 0.85 ? V.narrow : V.wide;      // which default view: by the window's proportions
  const VIEW_DIR = dirOf(shape.az, shape.el);
  const RADIUS = V.radius;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- shared uniforms and materials ----------
  // Colours are the model's own Color objects, shared by reference: when the theme recolours the model, the pieces follow.
  const G = {
    uScatter: { value: 1 }, uFade: { value: 0 }, uSpread: { value: RADIUS * 2.5 }, uCentre: { value: TARGET.clone() },
    uSize: { value: S.size * K }, uLine: { value: 1 }, uNear: { value: 10 }, uRange: { value: RADIUS * 2.6 },
    uInk: { value: kit.INK }, uRimCol: { value: kit.outlineMat.uniforms.uColor.value }, uBg: { value: new THREE.Color(1, 1, 1) },
    uLight: { value: new THREE.Vector3(...V.light).normalize() }, uRimAt: { value: new THREE.Vector2(0.06, 0.26) },
  };
  function material({ tint, billboard = false, scale = 1, toon = false, rim = 0, pale = 0, border = 0, haze = 0, alpha = 1, soft = false, lift = 0, gloss = 0 }) {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...G,                                         // the same objects in every material: one write moves them all
        uTint: { value: tint }, uBillboard: { value: billboard ? 1 : 0 }, uScale: { value: scale }, uToon: { value: toon ? 1 : 0 },
        uRim: { value: rim }, uPale: { value: pale }, uBorder: { value: border }, uHaze: { value: haze },
        uAlpha: { value: alpha }, uSoft: { value: soft ? 1 : 0 }, uLift: { value: lift }, uGloss: { value: gloss },
      },
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      transparent: soft, depthWrite: !soft, depthTest: true,   // solid pieces sort by depth like real parts; soft ones (glass) blend over them
    });
  }
  const cache = new Map();
  const shared = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  // the parts themselves: depth only, pushed back a little so the pieces on their surface win
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4, side: THREE.DoubleSide });
  const skinDepth = (onDoor) => new THREE.ShaderMaterial({
    uniforms: { uDoor: { value: onDoor ? 1 : 0 } }, vertexShader: SKIN_VERT, fragmentShader: SKIN_FRAG,
    colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4, side: THREE.DoubleSide,
  });

  // ---------- one cloud = one instanced triangle ----------
  const CORNERS = new Float32Array([0, 1, 0, -0.8660254, -0.5, 0, 0.8660254, -0.5, 0]);
  const BARY = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  function cloudGeometry(n, pos, nrm, sizeLo = 0.8, sizeHi = 1.2) {
    const r = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) r.set([Math.random() * 6.2832, rnd(sizeLo, sizeHi), rnd(0.94, 1.04), rnd(0.4, 1.15)], i * 4);
    if (!nrm) { nrm = new Float32Array(n * 3); for (let i = 0; i < n; i++) nrm[i * 3 + 1] = 1; }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(CORNERS, 3));
    g.setAttribute('bary', new THREE.BufferAttribute(BARY, 3));
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    g.setAttribute('iNrm', new THREE.InstancedBufferAttribute(nrm, 3));
    g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(r, 4));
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
  const occluders = [];             // the depth-only parts: they hide the far side only while the car is whole
  function addOccluder(parent, geo, mat = depthMat) {
    const o = new THREE.Mesh(geo, mat);
    o.layers.set(LAYER);
    o.frustumCulled = false;
    parent.add(o);
    occluders.push(o);
  }
  // small parts get smaller, denser pieces so they keep their shape (judged by the part's middle dimension)
  const dim = new THREE.Vector3();
  function detail(geo) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    geo.boundingBox.getSize(dim);
    const s = [dim.x, dim.y, dim.z].sort((p, q) => p - q);
    return Math.min(1, Math.max(0.5, s[1] / 0.2));
  }

  // ---------- the shell: sample each skin, keep what belongs to it, sort by door / region ----------
  // the triangles of a skin that lie inside one of the boxes [x0, x1, y0, y1, |z|0, |z|1]
  function subset(geo, boxes) {
    const P = geo.attributes.position, I = geo.index, idx = [];
    for (let k = 0; k < I.count; k += 3) {
      const a = I.getX(k), b = I.getX(k + 1), c = I.getX(k + 2);
      const x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, z = Math.abs(P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
      if (boxes.some((B) => x > B[0] && x < B[1] && y > B[2] && y < B[3] && z > B[4] && z < B[5])) idx.push(a, b, c);
    }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', P);
    g.setAttribute('normal', geo.attributes.normal);
    g.setIndex(idx);
    return g;
  }
  const FINE = 0.5;                 // lamps: pieces half the size, so their sharp corners survive
  const buckets = new Map();
  model.skins.forEach(({ kind, geometry }) => {
    addOccluder(model.body, geometry, skinDepth(false));
    addOccluder(model.doorBody, geometry, skinDepth(true));
    const near = subset(geometry, model.fine);
    [[sampleSurface(geometry, S.gap * K), false], [near && sampleSurface(near, S.gap * K * FINE), true]].forEach(([s, fine]) => take(kind, s, fine));
  });
  function take(kind, s, fine) {
    if (!s) return;
    for (let i = 0; i < s.n; i++) {
      const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2];
      const c = model.classify(kind, x, y, z, s.nrm[i * 3], s.nrm[i * 3 + 1], s.nrm[i * 3 + 2]);
      if (!c || !!model.regions[c.region].fine !== fine) continue;
      const key = (c.door ? 'door|' : 'body|') + c.region;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { door: c.door, region: c.region, pos: [], nrm: [] }));
      b.pos.push(x, y, z);
      b.nrm.push(c.normal[0], c.normal[1], c.normal[2]);       // the shell's exact normal: the shading shows its form
    }
  }
  buckets.forEach((b) => {
    const R = model.regions[b.region];
    const mat = shared(`skin|${b.region}`, () => material({ tint: R.mat.color, toon: true, scale: (R.scale ?? 1) * (R.fine ? FINE : 1), rim: (R.rim ?? 1) * S.rim, border: R.border ?? S.border, haze: 0.1, gloss: R.gloss ?? 0 }));
    addCloud(b.door ? model.doorBody : model.body, cloudGeometry(b.pos.length / 3, new Float32Array(b.pos), new Float32Array(b.nrm)), mat);
  });

  // ---------- the other parts (collect first: the clouds are added to the same tree) ----------
  let shadowMat = null;
  const solids = [], glass = [], lineSets = [];
  model.root.traverse((o) => {
    const m = o.material;
    if (o.isMesh && m && m.isMeshToonMaterial) (m.transparent ? glass : solids).push(o);
    else if (o.isLine) lineSets.push(o);
  });
  solids.forEach((mesh) => {
    const P = mesh.userData.px || {};
    if (P.shadow) {                                               // the road under the car: faint, thinning out towards its edge
      const s = sampleSurface(mesh.geometry, S.gap * K * 1.25);
      const keep = [];
      for (let i = 0; i < s.n; i++) { const dx = (s.pos[i * 3] - 1.42) / 2.75, dz = s.pos[i * 3 + 2] / 1.18, r = Math.hypot(dx, dz); if (Math.random() > Math.pow(r, 2.2)) keep.push(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]); }
      shadowMat = material({ tint: kit.INK, scale: 1.25, pale: 0.86, border: 0 });
      addCloud(mesh, cloudGeometry(keep.length / 3, new Float32Array(keep), null), shadowMat);
      return;
    }
    addOccluder(mesh, mesh.geometry);
    if (P.skip) return;
    const k = P.k ?? detail(mesh.geometry);
    const s = sampleSurface(mesh.geometry, S.gap * K * k);
    if (!s || !s.n) return;
    const src = mesh.material, rim = (P.rim ?? 1) * S.rim, border = P.border ?? S.border;
    const gloss = P.gloss ?? 0;
    const mat = shared(`solid|${src.uuid}|${k.toFixed(2)}|${rim}|${border}|${gloss}`, () => material({ tint: src.color, scale: k, toon: true, rim, border, haze: 0.1, gloss }));
    addCloud(mesh, cloudGeometry(s.n, s.pos, s.nrm), mat);
  });
  // glass: a see-through skin in the glass colour, hiding nothing
  const glassMats = [];
  glass.forEach((mesh) => {
    const s = sampleSurface(mesh.geometry, 0.07 * K);
    if (!s || !s.n) return;
    const src = mesh.material;
    const mat = shared(`glass|${src.uuid}`, () => { const m = material({ tint: src.color, toon: true, border: 0.3, alpha: 0.42, soft: true }); glassMats.push(m); return m; });
    addCloud(mesh, cloudGeometry(s.n, s.pos, s.nrm), mat);
  });
  // drawn lines: chains of small pieces in ink, or in a bright / coloured tone
  const lineMats = [];
  lineSets.forEach((o) => {
    const kind = o.isLineSegments ? 'segments' : o.isLineLoop ? 'loop' : 'strip';
    const tone = o.userData.tone || 'ink';
    const s = sampleLines(o.geometry, S.edgeGap * K * (o.userData.gap ?? 1), kind);
    if (!s.n) return;
    const size = o.userData.size ?? 1;
    const mat = shared(`line|${tone}|${size}`, () => {
      const m = material({ tint: model.tones[tone], billboard: true, scale: S.edgeScale * size * (tone === 'ink' ? 1 : tone === 'soft' ? 0.8 : 1.15), lift: 0.012 });
      if (tone === 'ink' || tone === 'soft') lineMats.push(m);
      m.userData.soft = tone === 'soft';
      return m;
    });
    addCloud(o, cloudGeometry(s.n, s.pos, null), mat);
  });

  const t2 = performance.now();
  root.dataset.timing = `model ${Math.round(t1 - t0)} pieces ${Math.round(t2 - t1)}`;

  // loose pieces drifting around the car, in the car's own colours
  const dust = new THREE.Group();
  dust.position.copy(TARGET);
  scene.add(dust);
  const dustTints = [model.regions.paint.mat.color, model.regions.trim.mat.color, model.regions.paint.mat.color, kit.INK, new THREE.Color(HUES.blue), new THREE.Color(HUES.ochre), new THREE.Color(HUES.red)];
  const dustMats = [];
  const pt = new THREE.Vector3(), nn = new THREE.Vector3();
  dustTints.forEach((tint) => {
    const n = Math.round((small ? 40 : 80) * S.dust);
    if (!n) return;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // anywhere around the car except in front of it: nothing may float between the camera and the car
      do {
        const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = RADIUS * (1.3 + 3.0 * Math.pow(Math.random(), 1.7));   // more of them near the car, few far out
        pt.set(Math.sin(b) * Math.cos(a) * r * 1.25, Math.cos(b) * r * 0.8, Math.sin(b) * Math.sin(a) * r);
      } while (pt.dot(VIEW_DIR) > 0 && nn.copy(pt).addScaledVector(VIEW_DIR, -pt.dot(VIEW_DIR)).length() < RADIUS * 1.35);
      p.set([pt.x, pt.y, pt.z], i * 3);
    }
    const mat = material({ tint, billboard: true, scale: 1.6, pale: 0.6, border: 0.5 });
    dustMats.push(mat);
    addCloud(dust, cloudGeometry(n, p, null, 0.5, 1.6), mat);
  });

  // ---------- the road ahead: pieces standing in the world, which the car rushes past when it launches ----------
  // The car carries the camera forward, so everything standing still in the world streams back past the cabin.
  const RUN = 70;                                                      // how far the car goes before the blog takes over, in metres
  const rush = new THREE.Group();
  rush.visible = false;
  scene.add(rush);
  const rushMats = [];
  [[kit.INK, 70], [model.regions.paint.mat.color, 130], [new THREE.Color(HUES.blue), 70], [new THREE.Color(HUES.ochre), 60], [new THREE.Color(HUES.red), 60], [model.regions.trim.mat.color, 60]].forEach(([tint, n]) => {
    n = Math.round(n * (small ? 0.6 : 1));
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, y, z;
      do { x = -7 - Math.random() * (RUN - 2); y = 0.1 + Math.pow(Math.random(), 1.4) * 4.2; z = (Math.random() * 2 - 1) * 6.5; } while (Math.abs(z) < 1.5 && y < 1.9);   // never in the car's own lane
      p.set([x, y, z], i * 3);
    }
    const mat = material({ tint, billboard: true, scale: 15, pale: 0.45, border: 0.5 });
    rushMats.push(mat);
    addCloud(rush, cloudGeometry(n, p, null, 0.5, 1.5), mat);
  });
  {                                                                      // roadside markers on both sides, evenly spaced: the clearest sign of speed
    const m = [];
    for (let x = -7; x > -(RUN + 4); x -= 2.4) [-2.7, 2.9].forEach((z) => m.push(x, 0.06, z));
    const mat = material({ tint: kit.INK, billboard: true, scale: 9, pale: 0.3, border: 0.4 });
    rushMats.push(mat);
    addCloud(rush, cloudGeometry(m.length / 3, new Float32Array(m), null, 1, 1), mat);
  }

  // ---------- "Welcome", handwritten in one stroke above the car ----------
  // A solid line (not pieces) standing in the scene facing the default camera, over the car's roof line. It is written once
  // the car is whole, and is the first thing to go when the screen is entered.
  // up: how far above the middle of the screen its centre sits (as a share of the view's height); fill: its width as a share of the view's
  const T = { wide: { up: 0.34, fill: 0.46 }, narrow: { up: 0.31, fill: 0.86 }, ...textStyle };
  let word = null, pen = 0;
  const camRight = new THREE.Vector3(), camUp = new THREE.Vector3();
  function layoutWord() {
    const half = Math.tan((FOV * D2R) / 2), visH = 2 * dFar * half, visW = visH * camera.aspect;
    const P = camera.aspect < 0.85 ? T.narrow : T.wide;
    camRight.crossVectors(new THREE.Vector3(0, 1, 0), VIEW_DIR).normalize();
    camUp.crossVectors(VIEW_DIR, camRight).normalize();
    const k = (visW * P.fill) / word.width;
    word.group.matrix.makeBasis(camRight, camUp, VIEW_DIR).scale(new THREE.Vector3(k, k, k)).setPosition(TARGET.clone().addScaledVector(camUp, P.up * visH));
    word.group.matrixWorldNeedsUpdate = true;
  }
  if (text) {
    word = buildLettering(THREE, WELCOME, { gradient: false });     // one ink colour, the blog's: dark ink on light, pale on dark
    word.group.traverse((o) => o.layers.set(LAYER));
    scene.add(word.group);
  }

  // ---------- light / dark: the blog's theme ----------
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement, media = matchMedia('(prefers-color-scheme: dark)');
  const themeNow = () => (html.dataset.theme === 'dark' || html.dataset.theme === 'light' ? html.dataset.theme : media.matches ? 'dark' : 'light');
  function applyTheme() {
    kit.setTheme(themeNow());                                     // recolours the model: parts, ink, outline
    if (word) word.setInk(kit.INK);
    G.uBg.value.setStyle(getComputedStyle(root).backgroundColor || '#ffffff');
    const dark = themeNow() === 'dark';
    lineMats.forEach((m) => { m.uniforms.uPale.value = Math.max(m.userData.soft ? 0.3 : 0, 0.85 - kit.lineMat.opacity); });   // light: full ink; dark: softer lines
    dustMats.forEach((m) => { m.uniforms.uPale.value = dark ? 0.72 : 0.6; });
    if (shadowMat) shadowMat.uniforms.uPale.value = dark ? 0.93 : 0.86;  // loose pieces must not outshine the car on dark
    rushMats.forEach((m) => { m.uniforms.uPale.value = dark ? 0.62 : 0.45; });
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(html, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  media.addEventListener('change', applyTheme);

  // ---------- size and camera ----------
  let W = 0, H = 0, dFar = 18;
  const look = { dir: VIEW_DIR.clone(), target: TARGET.clone(), dist: 0, fov: 0, sway: 1, own: false };   // dist 0 = the default distance; own: set by hand
  function resize() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 600 ? 1.5 : 2));   // a phone has the most pixels per piece and the least power
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // the default view: the whole car from afar, as large as the window allows (its box seen from the default direction)
    const half = Math.tan((FOV * D2R) / 2);
    shape = camera.aspect < 0.85 ? V.narrow : V.wide;
    dirOf(shape.az, shape.el, VIEW_DIR);
    if (!look.own) look.dir.copy(VIEW_DIR);
    dFar = Math.max(shape.half[0] / (half * camera.aspect * shape.fill[0]), shape.half[1] / (half * shape.fill[1]));
    if (word) layoutWord();
    G.uLine.value = renderer.getPixelRatio();
  }
  addEventListener('resize', resize);
  resize();

  const ptr = { x: 0, y: 0 }, ptrS = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = (e.clientY / innerHeight) * 2 - 1; });

  // ---------- states ----------
  let calm = false, mode = 'hidden', t = 0, queued = false, raf = 0, last = performance.now(), whole = true, skip = false, freeze = null;
  const setMode = (m) => { mode = m; root.dataset.mode = m; };
  const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // ---------- the drive (click): the door opens, the camera moves in and sits down, the car launches ----------
  // Everything in car coordinates: x back from the front axle, y up, z to the driver's side. t runs 0..1 over ENTER_MS.
  //   0.00-0.34  the camera swings round to the driver's door while it opens
  //   0.34-0.60  it moves over the sill and down into the seat; the door closes behind
  //   0.60-0.70  a moment of looking ahead over the wheel and the bonnet
  //   0.70-1.00  the car launches: it and the camera go forward ever faster; the pieces fade out; then the blog
  const V3 = THREE.Vector3;
  const OUT = { pos: new V3(3.1, 1.5, 2.9), at: new V3(1.4, 0.75, 0.45), fov: 44, ctrl: new V3(0.8, 2.4, 4.6) };
  const OVER = new V3(2.2, 1.55, 1.15), EYE = new V3(1.82, 1.14, 0.37), AHEAD = new V3(-3, 0.3, 0.37), EYE_FOV = 64;
  const pose = { pos: new V3(), at: new V3(), fov: FOV, carX: 0, door: 0, inside: 0 }, p0 = new V3();
  const bezier = (out, a, b, c, s) => out.set(0, 0, 0).addScaledVector(a, (1 - s) * (1 - s)).addScaledVector(b, 2 * (1 - s) * s).addScaledVector(c, s * s);
  function drivePose(t, now) {
    const s1 = sstep(0, 0.34, t), s2 = sstep(0.34, 0.6, t);
    if (t < 0.34) {
      p0.copy(TARGET).addScaledVector(VIEW_DIR, dFar);
      bezier(pose.pos, p0, OUT.ctrl, OUT.pos, s1);
      pose.at.lerpVectors(TARGET, OUT.at, s1);
      pose.fov = FOV + (OUT.fov - FOV) * s1;
    } else {
      bezier(pose.pos, OUT.pos, OVER, EYE, s2);
      pose.at.lerpVectors(OUT.at, AHEAD, sstep(0.42, 0.6, t));
      pose.fov = OUT.fov + (EYE_FOV - OUT.fov) * s2;
    }
    pose.door = sstep(0.1, 0.32, t) * (1 - sstep(0.52, 0.64, t));
    pose.inside = sstep(0.4, 0.56, t);
    if (camera.aspect < 0.85) pose.fov *= 1 + 0.4 * pose.inside;                      // a tall window: look wider, so the wheel and the road both show
    const tau = Math.min(1, Math.max(0, (t - 0.7) / 0.3));
    pose.carX = -RUN * Math.pow(tau, 2.4);
    if (t > 0.7) {
      pose.pos.x += 0.07 * sstep(0.7, 0.76, t) * (1 - sstep(0.76, 0.92, t));          // pressed back into the seat
      pose.pos.y += 0.006 * tau * Math.sin(now * 0.09);                               // a little shake as it picks up speed
      pose.fov += 26 * Math.pow(tau, 1.6);
    }
    pose.pos.x += pose.carX; pose.at.x += pose.carX;
    return pose;
  }
  function resetDrive() {
    model.root.position.set(0, 0, 0);
    model.door.rotation.y = 0;
    rush.visible = false;
    skip = false; freeze = null;
  }
  function start(m) {
    t = 0; queued = false;
    resetDrive();
    setMode(m);
    applyTheme();
    resize();
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /** Zoom into the car and hand over to the blog. */
  function enter() {
    if (mode === 'enter') { skip = true; return; }                           // clicked again on the way in: hurry
    if (mode === 'intro' || mode === 'return') { queued = true; return; }    // clicked while gathering: go as soon as it is whole
    if (mode !== 'idle') return;
    t = 0; skip = false;
    calm = rm.matches;           // no flight for those who asked for less motion: the car just fades out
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
    resetDrive();
    renderer.clear();
    root.dispatchEvent(new CustomEvent('splash:hidden'));
    root.style.opacity = '';
  }
  function lost() { if (mode !== 'hidden') hide(); }               // lost graphics: let the blog through
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost(); });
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
      let e = 0, fade = 1, veil = 1, dist = look.dist || dFar, fov = look.fov || FOV, lettering = 1, writing = true, drive = null;
      if (mode === 'intro' || mode === 'return') {
        t = Math.min(1, t + (dt * 1000) / (mode === 'intro' ? INTRO_MS : RETURN_MS));
        const from = mode === 'intro' ? 0 : 0.2;                  // coming back: first let the page colour cover the blog
        const k = Math.min(1, Math.max(0, (t - from) / (1 - from)));
        veil = mode === 'intro' ? 1 : sstep(0, 0.2, t);
        e = Math.pow(1 - k, 3);                                   // rush together, then settle
        fade = sstep(0, 0.4, k);
        dist *= 1 - 0.3 * Math.pow(1 - k, 2);                     // the camera backs away as the car comes together
        writing = k >= 0.7;                                       // the pen starts once the car is nearly whole
        if (rm.matches) { e = 0; dist = look.dist || dFar; writing = true; pen = 1; fade = sstep(0, 0.6, k); }   // reduced motion: just fade in, whole, already written
        else if (!writing) pen = 0;
        if (t >= 1) { setMode('idle'); if (queued) { queued = false; enter(); } }
      } else if (mode === 'enter') {
        t = freeze !== null ? freeze : Math.min(1, t + (dt * 1000 * (skip ? 3.5 : 1)) / (calm ? CALM_MS : ENTER_MS));
        writing = false;
        if (calm) {                                                    // reduced motion: the car stays put and fades into the page colour, then the blog
          fade = 1 - sstep(0, 0.5, t);
          veil = 1 - sstep(0.5, 1, t);
          lettering = 1 - sstep(0, 0.5, t);
        } else {
          fade = 1 - sstep(0.86, 0.94, t);                             // the pieces are gone, on the plain page colour,
          veil = 1 - sstep(0.95, 1, t);                                // before it lifts off the blog
          lettering = 1 - sstep(0, 0.1, t);                            // the lettering leaves first
          drive = drivePose(t, now);
          model.root.position.x = drive.carX;
          model.door.rotation.y = -drive.door * 62 * D2R;
          rush.visible = t > 0.69;
        }
      }
      G.uScatter.value = e;
      G.uFade.value = fade;
      if (word) {
        if (writing) pen = Math.min(1, pen + (dt * 1000) / WRITE_MS);
        word.write(pen < 0.5 ? 2 * pen * pen : 1 - Math.pow(-2 * pen + 2, 2) / 2);   // the pen eases in and out
        word.setOpacity(lettering);
      }
      if ((e < 0.02) !== whole) {                                  // once the pieces fly, the parts must not cut holes in them
        whole = e < 0.02;
        occluders.forEach((o) => { o.visible = whole; });
      }
      root.style.opacity = veil >= 1 ? '' : String(veil);
      if (mode === 'enter' && t >= 1) { hide(); return; }

      // a slow sway and a little parallax from the pointer (none with reduced motion)
      const sway = rm.matches ? 0 : look.sway;
      ptrS.x += (ptr.x - ptrS.x) * 0.05; ptrS.y += (ptr.y - ptrS.y) * 0.05;
      if (drive) {
        camera.position.copy(drive.pos);
        camera.lookAt(drive.at);
        fov = drive.fov;
        G.uNear.value = (1 - drive.inside) * (camera.position.distanceTo(TARGET) - RADIUS) + drive.inside * 1e4;   // no haze once inside
      } else {
        camDir.copy(look.dir).applyAxisAngle(up, sway * (Math.sin(now / 4200) * 0.07 - ptrS.x * 0.16));
        camDir.y -= sway * ptrS.y * 0.08;
        camDir.normalize();
        camera.position.copy(look.target).addScaledVector(camDir, dist);
        camera.lookAt(look.target);
        G.uNear.value = dist - RADIUS;
      }
      if (camera.fov !== fov) camera.fov = fov;
      camera.updateProjectionMatrix();
      dust.rotation.y = Math.sin(now / 30000) * 0.05;               // the loose pieces only sway
      try { renderer.render(scene, camera); }
      catch (err) { console.error(err); lost(); return; }            // a failed draw must not leave a blank screen that cannot be clicked away
    }
    raf = requestAnimationFrame(frame);
  }
  setMode('hidden');
  if (still) { start('idle'); } else if (intro) start('intro');

  return {
    enter, show, get pieces() { return pieces; }, get mode() { return mode; }, model, camera,
    /** For looking at the model: a view by angles (degrees; az 0 = from straight ahead, 90 = from the driver's side). */
    setView({ az, el, dist = 0, target = null, fov = 0, sway = 0 }) {
      dirOf(az, el, look.dir);
      look.own = true;
      look.target.copy(target ? new THREE.Vector3(...target) : TARGET);
      look.dist = dist; look.fov = fov; look.sway = sway;
    },
    setDoor(k) { model.door.rotation.y = -k * 62 * D2R; },
    /** For looking at the drive: shows it frozen at t (0..0.999); scrub(null) goes back to the start view. */
    scrub(x) {
      if (x === null) { resetDrive(); setMode('idle'); return; }
      freeze = Math.min(0.999, Math.max(0, x));
      t = freeze; skip = false; calm = false; queued = false;
      if (mode !== 'enter') { setMode('enter'); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    },
  };
}
