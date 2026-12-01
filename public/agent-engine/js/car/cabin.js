/* The cabin of the open car: floor and walls, door panels, dashboard with its instrument hood, centre screen and
   console, round vents, the steering wheel, two sport seats and the small rear seats.
   Red leather on dark trim, like the car this is drawn from. */
import { DIM, solveY, solveZ, screenBase, doorFront, doorRear } from './body.js?v=4c5a87b9';
import { makeShapes } from './shapes.js?v=4c5a87b9';

export function buildCabin(ctx) {
  const { THREE, C, body, doorBody, part, addLine } = ctx;
  const V3 = THREE.Vector3;
  const { patch, quad, tube, slab, roundRect, rbox, zCyl, xCyl, circle } = makeShapes(THREE);
  const D2R = Math.PI / 180;
  const FLOOR = 0.2, HALF = DIM.open.half;
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const plain = { edges: 0 };
  const fine = { edges: 0, px: { k: 0.4 } }, mid = { edges: 0, px: { k: 0.6 } };   // smaller pieces where the driver looks from close by
  const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // ---------- tub: floor, toe board, rear wall, fixed side trims ----------
  part(body, quad([0.78, FLOOR, 0.7], [2.44, FLOOR, 0.7], [2.44, FLOOR, -0.7], [0.78, FLOOR, -0.7], 4), C.carpet, plain);
  part(body, quad([0.78, FLOOR, 0.7], [0.78, FLOOR, -0.7], [0.7, 0.62, -0.7], [0.7, 0.62, 0.7], 3), C.carpet, plain);
  part(body, quad([2.44, FLOOR, -HALF], [2.44, FLOOR, HALF], [2.44, 0.995, HALF], [2.44, 0.995, -HALF], 4), C.dash, plain);
  // a wall at z facing the cabin's middle
  const wall = (parent, x0, x1, y0, y1, z, mat, opts = plain) => part(parent, z > 0
    ? quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 3) : quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], 3), mat, opts);
  [1, -1].forEach((s) => {
    wall(body, 0.7, 0.98, FLOOR, 0.965, s * HALF, C.dash);                 // beside the foot wells
    wall(body, 1.9, 2.44, FLOOR, 0.5, s * HALF, C.carpet);                 // beside the rear seats
    wall(body, 1.9, 2.44, 0.5, 0.87, s * HALF, C.leather);
    wall(body, 1.9, 2.44, 0.87, 0.985, s * HALF, C.dash);
  });

  // seen from outside through the open driver's door: the cabin's side trim just in front of and behind the opening, and the end of the dash
  [[0.58, 1.12], [1.74, 1.94]].forEach(([x0, x1]) => part(body, quad([x0, FLOOR, HALF], [x1, FLOOR, HALF], [x1, 0.965, HALF], [x0, 0.965, HALF], 3), C.dash, plain));

  // ---------- door panels: dark top roll, leather middle with the armrest, dark foot ----------
  [1, -1].forEach((s) => {
    const parent = s > 0 ? doorBody : body;
    const face = (x, y) => HALF - 0.05 * Math.exp(-(((y - 0.635) / 0.075) ** 2)) * sstep(1.02, 1.2, x) * sstep(1.9, 1.78, x) - 0.012 * sstep(0.9, 0.6, y);
    const band = (y0, y1, mat, n) => part(parent, patch(18, n, (u, v, out) => { const x = 0.98 + 0.92 * u, y = y0 + (y1 - y0) * v; out.set(x, y, s * face(x, y)); }, s > 0), mat, mid);
    band(FLOOR, 0.5, C.carpet, 4);
    band(0.5, 0.87, C.leather, 8);
    band(0.87, 0.968, C.dash, 3);
    addLine(parent, circle(0.062, 28).map((p) => new V3(1.14 + p.x, 0.8 + p.y, s * (HALF - 0.004))), 'bright');     // speaker
    addLine(parent, circle(0.04, 20).map((p) => new V3(1.14 + p.x, 0.8 + p.y, s * (HALF - 0.004))), 'bright');
    addLine(parent, [new V3(0.99, 0.87, s * (HALF - 0.003)), new V3(1.89, 0.87, s * (HALF - 0.003))]);
    part(parent, tube([[1.3, 0.728, s * 0.662], [1.4, 0.74, s * 0.652], [1.5, 0.738, s * 0.655]], 0.012, 8, 6), C.alloy, { edges: 0, px: { k: 0.5, rim: 0.4 } });   // door pull
  });
  // the driver's door seen open: its rear edge, and the opening it leaves (pillar faces and the sill)
  const ys = (y0, y1, v) => y0 + (y1 - y0) * v;
  const edgeFace = (parent, xOf, dx, flip) => part(parent, patch(14, 3, (u, v, out) => {
    const y = ys(DIM.sill, 0.972, u), x = xOf(y) + dx, zo = solveZ(xOf(y), y);
    out.set(x, y, HALF + ((zo === zo ? zo : 0.9) - 0.006 - HALF) * v);
  }, flip), C.paint, plain);
  edgeFace(doorBody, doorRear, -0.006, false);       // the door's own rear edge (faces back)
  edgeFace(doorBody, doorFront, 0.006, true);        // ...and its front edge (faces forward)
  // the door's forward part, ahead of its trim panel, is lined: seen from behind, the open door is solid there too
  // (otherwise the lines drawn on its outer skin would seem to hang in the air)
  part(doorBody, patch(8, 12, (u, v, out) => {
    const y = ys(DIM.sill, 0.968, v), x0 = Math.min(doorFront(y) + 0.012, 0.975);
    out.set(x0 + (0.98 - x0) * u, y, HALF + 0.012);
  }, true), C.dash, plain);
  edgeFace(body, doorRear, 0.006, true);             // the pillar behind the door (faces forward)
  edgeFace(body, doorFront, -0.006, false);          // the hinge pillar (faces back)
  part(body, patch(14, 2, (u, v, out) => { const x = 0.62 + 1.1 * u, zo = solveZ(x, DIM.sill); out.set(x, DIM.sill, 0.7 + ((zo === zo ? zo : 0.88) - 0.012 - 0.7) * v); }, true), C.trim, plain);   // the sill
  addLine(body, [new V3(0.8, DIM.sill + 0.002, 0.79), new V3(1.6, DIM.sill + 0.002, 0.79)], 'bright');                 // its tread plate

  // ---------- dashboard ----------
  const xd = (z) => 1.11 - 0.04 * (z / 0.7) * (z / 0.7);                   // its rear edge, bowed
  const yBase = (z) => solveY(screenBase(Math.abs(z)), z) - 0.01;
  part(body, patch(24, 8, (u, v, out) => {
    const z = -0.705 + 1.41 * u, x0 = screenBase(Math.abs(z)) + 0.012;
    out.set(x0 + (xd(z) - x0) * v, yBase(z) + (0.948 - yBase(z)) * v + 0.012 * Math.sin(Math.PI * v), z);
  }), C.dash, fine);
  const faceLine = new THREE.CatmullRomCurve3([[0, 0.948], [0.022, 0.928], [0.027, 0.89], [0.02, 0.8], [-0.02, 0.73], [-0.1, 0.6], [-0.24, 0.54]].map(([dx, y]) => new V3(dx, y, 0)), false, 'centripetal');
  const p3 = new V3();
  const dashFace = (v0, v1, mat, n) => part(body, patch(24, n, (u, v, out) => {
    const z = -0.705 + 1.41 * u;
    faceLine.getPoint(v0 + (v1 - v0) * v, p3);
    out.set(xd(z) + p3.x, p3.y, z);
  }), mat, fine);
  dashFace(0, 0.5, C.dash, 6);
  dashFace(0.5, 1, C.leather, 6);
  addLine(body, Array.from({ length: 31 }, (_, k) => { const z = -0.7 + (1.4 * k) / 30; return new V3(xd(z) + 0.004, 0.95, z); }));
  // round vents with a bright ring: one at each end, two in the middle
  [0.6, 0.135, -0.135, -0.6].forEach((z) => {
    const v = group(body, xd(z) + 0.03, 0.868, z);
    part(v, xCyl(0.052, 0.03, 20, 0.052, true), C.alloy, { px: { k: 0.5, rim: 0.3 } });
    part(v, new THREE.CircleGeometry(0.046, 18).rotateY(Math.PI / 2), C.screen, { edges: 0, px: { k: 0.5, rim: 0 } }).position.x = 0.006;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; addLine(v, [new V3(0.012, Math.sin(a) * 0.012, Math.cos(a) * 0.012), new V3(0.012, Math.sin(a + 0.5) * 0.042, Math.cos(a + 0.5) * 0.042)], 'bright'); }
  });
  // the instrument display under its hood, in front of the driver
  const ZD = 0.37;
  part(body, patch(18, 4, (u, v, out) => { const a = Math.PI * u; out.set(1.02 + 0.17 * v, 0.84 + 0.122 * Math.sin(a) * (1 - 0.12 * v), ZD + 0.2 * Math.cos(a)); }, true), C.dash, { px: { k: 0.5 } });
  part(body, quad([1.15, 0.808, ZD + 0.17], [1.15, 0.808, ZD - 0.17], [1.122, 0.935, ZD - 0.17], [1.122, 0.935, ZD + 0.17], 2), C.screen, { edges: 0, px: { k: 0.5, rim: 0 } });
  [0.088, -0.088].forEach((dz) => {                                         // two dials, lit blue
    addLine(body, circle(0.047, 26).map((p) => new V3(1.139 - p.y * 0.2, 0.871 + p.y, ZD + dz + p.x)), 'blue');
    addLine(body, [new V3(1.139, 0.871, ZD + dz), new V3(1.133, 0.9, ZD + dz + 0.026)], 'bright');
  });
  // the tall centre screen and the console it stands on
  const cs = group(body, 1.205, 0.705, 0);
  cs.rotation.z = 24 * D2R;
  part(cs, rbox(0.014, 0.275, 0.19, 0.005), C.screen, { px: { k: 0.5, rim: 0.3 } });
  [[0.1, 0.06], [0.06, 0.06], [0.02, 0.06], [-0.06, 0.07], [-0.1, 0.07]].forEach(([y, hw]) => addLine(cs, [new V3(0.012, y, -hw), new V3(0.012, y, hw)], y > 0 ? 'blue' : 'bright'));
  addLine(cs, circle(0.028, 18).map((p) => new V3(0.012, -0.02 + p.y, p.x)), 'blue');
  const consoleSide = [[0.95, FLOOR], [0.95, 0.52], [1.12, 0.6], [1.27, 0.565], [1.42, 0.505], [1.98, 0.505], [2.03, 0.46], [2.03, FLOOR]];
  part(body, slab(consoleSide, 0.27, 0.02).translate(0, 0, -0.135), C.dash, { px: { k: 0.7, rim: 0.6 } });
  [0.118, -0.118].forEach((z) => addLine(body, [new V3(1.29, 0.57, z), new V3(1.42, 0.512, z), new V3(1.97, 0.512, z)], 'bright'));
  part(body, rbox(0.34, 0.04, 0.21, 0.015), C.leather, { px: { k: 0.7 } }).position.set(1.8, 0.522, 0);        // armrest
  part(body, rbox(0.4, 0.2, 0.2, 0.03), C.dash).position.set(2.24, FLOOR + 0.1, 0);                          // the tunnel between the rear seats

  // ---------- steering wheel (AMG Performance), all black: a thick flat-bottomed rim, three twin spokes, the star ----------
  const sw = new THREE.Group();
  const tilt = 24 * D2R;
  sw.matrixAutoUpdate = false;
  sw.matrix.makeBasis(new V3(0, 0, -1), new V3(-Math.sin(tilt), Math.cos(tilt), 0), new V3(Math.cos(tilt), Math.sin(tilt), 0)).setPosition(1.265, 0.755, ZD);
  body.add(sw);                                      // local x: the driver's right, y: up the wheel, z: towards the driver
  const RW = 0.172, TUBE = 0.0195, FLAT = -0.78 * RW;
  const black = (rim = 0.6) => ({ edges: 0, px: { k: 0.34, rim, border: 0.1 } });
  const ring = (r, z, n = 56) => Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * Math.PI * 2; return new V3(Math.cos(a) * r, Math.max(Math.sin(a) * r, FLAT * (r / RW)), z); });
  part(sw, tube(ring(RW, 0, 48).slice(0, -1), TUBE, 110, 10, true), C.black, black(1));
  addLine(sw, ring(RW + TUBE, 0), 'ink', 0.8);                                                              // the rim's drawn outline, outside and inside
  addLine(sw, ring(RW - TUBE, 0), 'ink', 0.8);
  // the pad in the middle with the star
  part(sw, slab(roundRect(0.128, 0.104, 0.04, 6), 0.04, 0.012), C.black, black()).position.z = -0.046;
  addLine(sw, roundRect(0.128, 0.104, 0.04, 6).concat([roundRect(0.128, 0.104, 0.04, 6)[0]]).map(([x, y]) => new V3(x, y, -0.005)), 'ink', 0.8);
  addLine(sw, circle(0.031, 26).map((q) => new V3(q.x, q.y + 0.004, -0.004)), 'bright', 0.6, 0.55);
  [90, 210, 330].forEach((d) => addLine(sw, [new V3(0, 0.004, -0.004), new V3(Math.cos(d * D2R) * 0.031, 0.004 + Math.sin(d * D2R) * 0.031, -0.004)], 'bright', 0.6, 0.55));
  [1, -1].forEach((s) => {
    // side spokes: a switch panel between two bars
    part(sw, rbox(0.074, 0.046, 0.012, 0.004), C.black, black(0.2)).position.set(s * 0.112, -0.002, -0.022);
    [0.027, -0.031].forEach((y) => {
      part(sw, rbox(0.098, 0.013, 0.018, 0.004), C.black, black(0.4)).position.set(s * 0.112, y, -0.02);
      addLine(sw, [new V3(s * 0.066, y, -0.009), new V3(s * 0.158, y, -0.009)], 'ink', 0.8, 0.7);
    });
    // lower spoke: two struts down to the flat bottom
    const low = part(sw, rbox(0.014, 0.084, 0.016, 0.004), C.black, black(0.4));
    low.position.set(s * 0.027, -0.093, -0.022); low.rotation.z = s * 0.16;
    addLine(sw, [new V3(s * 0.02, -0.052, -0.012), new V3(s * 0.034, -0.134, -0.012)], 'ink', 0.8, 0.7);
    // the round drive-mode dials under the side spokes
    part(sw, zCyl(0.02, 0.018, 16), C.black, black(0.6)).position.set(s * 0.083, -0.072, -0.014);
    addLine(sw, circle(0.02, 16).map((q) => new V3(s * 0.083 + q.x, -0.072 + q.y, -0.004)), 'ink', 0.8, 0.7);
    // shift paddles behind the rim
    const paddle = part(sw, rbox(0.03, 0.09, 0.007, 0.003), C.black, black(0.4));
    paddle.position.set(s * 0.128, 0.04, -0.05); paddle.rotation.z = -s * 0.2;
  });
  part(sw, zCyl(0.046, 0.19, 14), C.black, { edges: 0, px: { k: 0.5, border: 0.1 } }).position.z = -0.145;    // the column in its shroud

  // ---------- seats ----------
  const backHalf = [[0, 0], [0.225, 0], [0.245, 0.1], [0.25, 0.32], [0.268, 0.47], [0.26, 0.56], [0.195, 0.635], [0.142, 0.675], [0.132, 0.76], [0.122, 0.84], [0.09, 0.885], [0, 0.9]];
  const backOutline = backHalf.concat(backHalf.slice(1, -1).reverse().map(([u, v]) => [-u, v]));
  function frontSeat(z0) {
    const cushion = group(body, 1.47, 0.335, z0);
    cushion.rotation.z = -5 * D2R;                   // the front edge sits higher
    part(cushion, rbox(0.5, 0.12, 0.47, 0.04), C.leather, { px: { k: 0.8 } });
    addLine(cushion, [[-0.23, -0.2], [0.23, -0.2], [0.23, 0.2], [-0.23, 0.2], [-0.23, -0.2]].map(([x, z]) => new V3(x, 0.064, z)));
    [0.215, -0.215].forEach((z) => part(cushion, rbox(0.46, 0.075, 0.07, 0.03), C.leather, { px: { k: 0.7 } }).position.set(0, 0.07, z));
    [-0.1, 0.05].forEach((x) => addLine(cushion, [new V3(x, 0.064, -0.17), new V3(x, 0.064, 0.17)]));
    part(body, rbox(0.44, 0.08, 0.4, 0.02), C.dash, { px: { rim: 0.5 } }).position.set(1.5, 0.245, z0);     // the base on its rails
    const back = group(body, 1.745, 0.33, z0);
    back.rotation.z = -20 * D2R;                     // leans back
    part(back, slab(backOutline, 0.11, 0.035).rotateY(-Math.PI / 2), C.leather, { px: { k: 0.8 } });        // the shell: shoulders, then the head rest, in one piece
    const rimLine = (x) => backOutline.concat([backOutline[0]]).map(([u, v]) => new V3(x, 0.02 + v * 0.962, u * 0.93));
    addLine(back, rimLine(-0.113)); addLine(back, rimLine(0.003));                                         // drawn outline, front and back
    [0.222, -0.222].forEach((z) => part(back, rbox(0.085, 0.44, 0.075, 0.03), C.leather, { px: { k: 0.7 } }).position.set(-0.14, 0.31, z));
    [0.17, 0.32, 0.47].forEach((y) => addLine(back, [new V3(-0.114, y, -0.165), new V3(-0.114, y, 0.165)]));
    [0.168, -0.168].forEach((z) => addLine(back, [new V3(-0.114, 0.06, z), new V3(-0.114, 0.54, z)]));
    addLine(back, circle(0.03, 16).map((p) => new V3(-0.114, 0.78 + p.y, p.x)), 'bright');                 // the badge in the head rest
  }
  frontSeat(ZD); frontSeat(-ZD);
  [0.34, -0.34].forEach((z0) => {                    // the two small rear seats
    part(body, rbox(0.34, 0.11, 0.46, 0.04), C.leather).position.set(2.2, 0.39, z0);
    const back = part(body, rbox(0.1, 0.52, 0.46, 0.04), C.leather);
    back.position.set(2.375, 0.69, z0); back.rotation.z = -9 * D2R;
    part(body, rbox(0.085, 0.13, 0.22, 0.03), C.dash, { px: { k: 0.7 } }).position.set(2.425, 1.01, z0);    // head rest
  });

  // ---------- small things ----------
  part(body, rbox(0.03, 0.055, 0.2, 0.012), C.dash, { px: { k: 0.6 } }).position.set(1.455, 1.228, 0);      // rear-view mirror

  /** Where the driver's eyes are, and the point straight ahead they look at. */
  return { eye: [1.8, 1.13, ZD], ahead: [-3, 0.9, ZD] };
}
