/* Parts that sit on the shell: wheels in their arches, the windscreen in its frame, mirrors, exhaust tips. */
import { DIM, SPOILER, solveY, screenBase } from './body.js?v=4c5a87b9';
import { makeShapes } from './shapes.js?v=4c5a87b9';

export function buildParts(ctx) {
  const { THREE, C, body, doorBody, part, addLine } = ctx;
  const V3 = THREE.Vector3;
  const { patch, tube, slab, rbox, lathe, zCyl, xCyl } = makeShapes(THREE);
  const D2R = Math.PI / 180;

  // ---------- wheels: 20-inch AMG twin five-spoke, ochre brake calipers behind ----------
  const R = DIM.wheelY, RIM = 0.268;
  function wheel(width) {
    const g = new THREE.Group(), h = width / 2;      // the axle is the group's z; the outer face looks along +z
    part(g, lathe([[RIM, -h + 0.012], [RIM + 0.03, -h], [R - 0.035, -h], [R - 0.008, -h + 0.02], [R, -h + 0.05], [R, h - 0.05], [R - 0.008, h - 0.02], [R - 0.035, h], [RIM + 0.03, h], [RIM, h - 0.012]], 56), C.rubber, { px: { rim: 0.6, border: 0.25 } });
    part(g, lathe([[RIM, h - 0.012], [RIM - 0.016, h - 0.012], [RIM - 0.024, h - 0.045], [RIM - 0.032, -h + 0.03]], 56), C.steel, { px: { k: 0.5 } });
    const face = h - 0.06;                            // the spokes sit a little inside the rim's lip
    for (let i = 0; i < 5; i++) [-1, 1].forEach((s) => {
      const a = (90 + i * 72) * D2R, a0 = a + s * 7 * D2R, a1 = a + s * 9.5 * D2R, r0 = 0.058, r1 = RIM - 0.02;
      const p0 = new V3(Math.cos(a0) * r0, Math.sin(a0) * r0, face), p1 = new V3(Math.cos(a1) * r1, Math.sin(a1) * r1, face + 0.012);
      const bar = part(g, rbox(p0.distanceTo(p1), 0.027, 0.022, 0.006), C.alloy, { px: { k: 0.5, rim: 0.5 } });
      bar.position.copy(p0).add(p1).multiplyScalar(0.5);
      bar.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    });
    part(g, zCyl(0.07, 0.03, 24, 0.062), C.alloy, { px: { k: 0.5 } }).position.z = face;
    part(g, zCyl(0.034, 0.012, 16), C.steel, { px: { k: 0.5 } }).position.z = face + 0.02;
    part(g, zCyl(0.19, 0.026, 36), C.dark, { px: { k: 0.6, rim: 0.4 } }).position.z = h - 0.14;      // brake disc
    const cal = [];
    for (let k = 0; k <= 10; k++) { const a = (-36 + k * 7.2) * D2R; cal.push([Math.cos(a) * 0.205, Math.sin(a) * 0.205]); }
    for (let k = 10; k >= 0; k--) { const a = (-36 + k * 7.2) * D2R; cal.push([Math.cos(a) * 0.118, Math.sin(a) * 0.118]); }
    const c = part(g, slab(cal, 0.07, 0.008), C.caliper, { px: { k: 0.5, rim: 0.4 } });
    c.position.z = h - 0.185;
    return g;
  }
  const wheels = [];
  DIM.wheels.forEach((wl, i) => [1, -1].forEach((s) => {
    const w = wheel(i ? 0.295 : 0.265);
    w.position.set(wl.x, DIM.wheelY, s * wl.z);
    if (s < 0) w.rotation.y = Math.PI;
    // callipers: behind the axle at the front, ahead of it at the rear (seen from the left the car's nose is at -x)
    w.children[w.children.length - 1].rotation.z = ((s > 0) === (i === 0) ? 0 : 180) * D2R;
    body.add(w);
    wheels.push(w);
    // the arch's dark lining: a half barrel over the wheel and a wall behind it
    const inner = 0.47, outer = wl.z + 0.09, r = wl.arch - 0.004;
    const barrel = patch(28, 3, (u, v, out) => { const a = (-20 + 220 * u) * D2R; out.set(wl.x + Math.cos(a) * r, DIM.wheelY + Math.sin(a) * r, s * (inner + (outer - inner) * v)); }, s > 0);
    part(body, barrel, C.well, { edges: 0, px: { rim: 0, border: 0.2 } });
    const wall = patch(8, 6, (u, v, out) => out.set(wl.x - r + 2 * r * u, 0.12 + (DIM.wheelY + r - 0.12) * v, s * inner), s < 0);
    part(body, wall, C.well, { edges: 0, px: { rim: 0, border: 0.2 } });
  }));
  // the floor pan: only hides what is behind it
  part(body, patch(4, 4, (u, v, out) => out.set(-0.75 + 4.3 * u, 0.17, -0.8 + 1.6 * v)), C.well, { edges: 0, px: { skip: true } });

  // ---------- windscreen: glass between the cowl and the header, in a dark frame ----------
  const S = DIM.screen;
  const baseAt = (z) => { const x = screenBase(Math.abs(z)); return new V3(x, solveY(x, z) + 0.004, z); };
  const topAt = (z) => { const k = Math.abs(z) / S.halfTop; return new V3(S.top + S.topSweep * Math.pow(k, 2.2), S.yTop - S.drop * k * k, z); };
  const zb = 0.7, zt = S.halfTop - 0.012;
  const glass = patch(24, 10, (u, v, out) => {
    const s = 2 * u - 1, a = baseAt(s * zb), b = topAt(s * zt);
    out.copy(a).lerp(b, v);
    out.x -= 0.02 * Math.sin(Math.PI * v) * (1 - 0.5 * s * s);          // the glass bulges forward a little
    out.y += 0.012 * Math.sin(Math.PI * v);
  });
  const screen = new THREE.Mesh(glass, C.glass);
  body.add(screen);
  [1, -1].forEach((s) => {
    const foot = baseAt(s * 0.735), head = topAt(s * (S.halfTop + 0.012));
    foot.x += 0.02; foot.z = s * 0.752; foot.y -= 0.01;
    const mid = foot.clone().lerp(head, 0.5); mid.x -= 0.012; mid.y += 0.01;
    part(body, tube([foot, mid, head], 0.034, 14, 8), C.trim, { edges: 0, px: { k: 0.55, rim: 0.7, border: 0.25 } });   // A-pillars
  });
  const header = [];
  for (let k = 0; k <= 12; k++) header.push(topAt((-1 + k / 6) * (S.halfTop + 0.012)));
  part(body, tube(header, 0.03, 30, 8), C.trim, { edges: 0, px: { k: 0.55, rim: 0.7, border: 0.25 } });
  const sill = [];
  for (let k = 0; k <= 16; k++) sill.push(baseAt((-1 + k / 8) * 0.735));
  addLine(body, sill);                                                    // the glass's lower edge

  // ---------- door mirrors: a body-coloured shell on a short dark stalk ----------
  [1, -1].forEach((s) => {
    const parent = s > 0 ? doorBody : body;                              // the driver's mirror rides on the door
    const shell = new THREE.SphereGeometry(1, 20, 14).scale(0.058, 0.052, 0.1);
    const m = part(parent, shell, C.paint, { edges: 0, px: { k: 0.5, gloss: 1 } });
    m.position.set(1.12, 1.05, s * 0.985);
    m.rotation.y = s * 0.12;
    const glassFace = part(parent, new THREE.CircleGeometry(1, 20).scale(0.058, 0.03, 1).rotateY(Math.PI / 2), C.trim, { edges: 0, px: { k: 0.5, rim: 0 } });
    glassFace.position.set(1.166, 1.05, s * 0.985);
    part(parent, tube([[1.09, 0.972, s * 0.87], [1.1, 1.0, s * 0.915], [1.11, 1.025, s * 0.945]], 0.02, 6, 6), C.trim, { edges: 0, px: { k: 0.5, rim: 0.6 } });
  });

  // ---------- the active rear spoiler, raised: a body-coloured blade, dark underneath, on two struts over its well ----------
  const deckAt = (z) => solveY(SPOILER.lead(Math.abs(z)) + 0.004, z);                 // the deck's height along the blade's leading edge
  const bladeY = (x, z) => deckAt(z) + 0.022 + 0.15 * (x - SPOILER.lead(Math.abs(z)));  // its underside: lifted, the trailing edge higher
  const THICK = 0.024, bz = (u) => (2 * u - 1) * SPOILER.half;
  const chord = (z, v) => SPOILER.lead(Math.abs(z)) + (SPOILER.trail(Math.abs(z)) - SPOILER.lead(Math.abs(z))) * v;
  const bladeMesh = part(body, patch(30, 6, (u, v, out) => { const z = bz(u), x = chord(z, v); out.set(x, bladeY(x, z) + THICK, z); }), C.paint, { edges: 60, px: { k: 0.7, gloss: 1 } });
  part(body, patch(30, 6, (u, v, out) => { const z = bz(u), x = chord(z, v); out.set(x, bladeY(x, z), z); }, true), C.trim, { edges: 0, px: { k: 0.7, rim: 0, border: 0.15 } });
  [[1, true], [0, false]].forEach(([v, flip]) => part(body, patch(30, 1, (u, w, out) => { const z = bz(u), x = chord(z, v); out.set(x, bladeY(x, z) + THICK * w, z); }, flip), C.paint, { edges: 0, px: { k: 0.5, rim: 0 } }));   // trailing and leading edge
  [0.31, -0.31].forEach((z) => {
    const foot = new V3(3.47, solveY(3.47, z) - 0.012, z), head = new V3(3.565, bladeY(3.565, z) + 0.004, z);
    part(body, tube([foot, foot.clone().lerp(head, 0.5).add(new V3(-0.014, 0, 0)), head], 0.019, 6, 7), C.trim, { edges: 0, px: { k: 0.5, rim: 0.4, border: 0.15 } });
  });

  // ---------- exhaust: two round tips each side, in the diffuser ----------
  [0.5, 0.612].forEach((z) => [1, -1].forEach((s) => {
    const tip = part(body, xCyl(0.046, 0.09, 18, 0.046, true), C.alloy, { px: { k: 0.5, rim: 0.4 } });
    tip.position.set(3.705, 0.305, s * z);
    const hole = part(body, new THREE.CircleGeometry(0.04, 16).rotateY(Math.PI / 2), C.well, { edges: 0, px: { k: 0.5, rim: 0 } });
    hole.position.set(3.715, 0.305, s * z);
  }));

  return { wheels, screen, blade: bladeMesh };
}
