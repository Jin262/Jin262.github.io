/* =========================================================================
   The car: an open Mercedes-AMG SL 43 (R232), put together from
     body.js  - the shell with its trims, regions and drawn lines
     parts.js - wheels, windscreen, mirrors, exhaust tips
     cabin.js - seats, dashboard, steering wheel, door panels
   Nothing here is drawn directly: car-splash.js turns every surface into triangular pieces.
   Axes, in metres: x runs back from the front axle, y up from the road, z to the car's left.
   ========================================================================= */
import { HUES } from '../kit.js?v=4c5a87b9';
import { makeBody, DIM, FINE } from './body.js?v=4c5a87b9';
import { buildParts } from './parts.js?v=4c5a87b9';
import { buildCabin } from './cabin.js?v=4c5a87b9';

export function buildCar(kit) {
  const { THREE } = kit;

  // colours: the blog engine's greys and its three hues. They are toon materials so the theme can recolour them.
  const C = {
    paint: kit.toon('#aab5c5'),          // the shell: silver
    trim: kit.toon('#2e3440'),           // grille, intakes, skirts, diffuser, screen frame
    fabric: kit.toon('#4b5361'),         // the folded soft top's cover
    lens: kit.toon('#667284'),           // head lamp glass, smoked
    tail: kit.toon(HUES.red),
    rubber: kit.toon('#2b3039'),
    black: kit.toon('#1d2128'),          // the steering wheel
    well: kit.toon('#1f232a'),
    alloy: kit.M.alloy, steel: kit.M.steel, dark: kit.M.dark,
    caliper: kit.toon(HUES.ochre),
    leather: kit.toon('#dc4a31'),        // seats and door inserts
    dash: kit.toon('#39404c'),           // dashboard, console, door tops
    carpet: kit.toon('#2a2f38'),
    screen: kit.toon('#1c2330'),         // display glass
    glass: kit.M.glass,
  };
  const tones = { ink: kit.INK, soft: kit.INK, bright: C.alloy.color, blue: new THREE.Color(HUES.blue), red: new THREE.Color(HUES.red), ochre: new THREE.Color(HUES.ochre) };

  const root = new THREE.Group();
  const body = new THREE.Group();                   // everything that stays put
  const door = new THREE.Group();                   // the driver's door: turns about its hinge
  const doorBody = new THREE.Group();               // ...and holds its parts in car coordinates
  door.position.set(DIM.hinge.x, 0, DIM.hinge.z);
  doorBody.position.set(-DIM.hinge.x, 0, -DIM.hinge.z);
  door.add(doorBody);
  root.add(body, door);

  const shell = makeBody(THREE);
  // drawn lines: each a THREE.Line the start screen turns into a chain of pieces
  const addLine = (parent, pts, tone = 'ink', gap = 1, size = 1) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), kit.lineMat);
    l.userData.tone = tone; l.userData.gap = gap; l.userData.size = size;
    parent.add(l);
    return l;
  };
  shell.lines().forEach((l) => addLine(l.door ? doorBody : body, l.pts, l.tone));

  /** A solid part: a toon mesh (for pieces) and its sharp edges (for ink lines). px: how its pieces are made. */
  const part = (parent, geo, mat, { edges = 32, px = null, tone = 'ink' } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    if (px) m.userData.px = px;
    parent.add(m);
    if (edges) {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, edges), kit.lineMat);
      l.userData.tone = tone;
      m.add(l);
    }
    return m;
  };
  // the shadow under the car: a faint patch on the road
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(2.75, 1, 1.18).translate(1.42, 0.004, 0), C.well);
  shadow.userData.px = { shadow: true };
  body.add(shadow);
  const ctx = { kit, THREE, C, DIM, shell, body, doorBody, part, addLine };
  const parts = buildParts(ctx);
  const cabin = buildCabin(ctx);

  return {
    root, body, door, doorBody, tones, parts, cabin,
    skins: shell.skins(), classify: shell.classify, fine: FINE,
    regions: {
      paint: { mat: C.paint, gloss: 1 }, trim: { mat: C.trim, rim: 0.5, border: 0.15, scale: 1.35 }, grille: { mat: C.trim, rim: 0.5, border: 0.15, scale: 1.35 }, intake: { mat: C.trim, rim: 0.5, border: 0.15, scale: 1.35 },
      vent: { mat: C.trim, rim: 0, border: 0.15, scale: 0.9 }, fabric: { mat: C.fabric, rim: 0.6, scale: 1.15 }, lamp: { mat: C.lens, rim: 0, border: 0.2, scale: 1.3, fine: true }, tail: { mat: C.tail, rim: 0, border: 0.25, scale: 1.3, fine: true },
    },
    // the default view: the whole car from the front left and a little above (az: degrees round from straight ahead, el: degrees up);
    // half: half the car's width and height on screen from there. Tall, narrow windows look more from the front and from higher up.
    view: {
      target: [1.42, 0.6, 0], radius: 2.62, light: [-0.25, 0.72, 0.64],
      wide: { az: 34, el: 16, half: [1.97, 1.09], fill: [0.57, 0.58] },
      narrow: { az: 17, el: 26, half: [1.72, 1.7], fill: [0.9, 0.58] },
    },
  };
}
