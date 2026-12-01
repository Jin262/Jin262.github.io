/* =========================================================================
   Mechanism: an AI agent loop drawn as an inline-4 four-stroke engine.
   Driver variable theta = crank degrees. One cycle = 720 (two crank turns).
   Everything below is closed-form from theta: crank, rods, pistons, cams,
   valves, belt, gas colour, spark, particles, heat.
   ========================================================================= */
import { HUES, mod, clamp01, smooth, D2R } from '../kit.js?v=4c5a87b9';

// ---------- geometry (scene units) ----------
const R = 0.45;                 // crank throw (half the stroke)
const L = 1.4;                  // con-rod centre to centre
const PIN_TO_CROWN = 0.3;
const CROWN_TDC = R + L + PIN_TO_CROWN;
const HEAD_Y = CROWN_TDC + 0.1; // -> compression ratio 10:1
const BORE = 0.42;
const CYL_X = [-1.725, -0.575, 0.575, 1.725];
const THROW = [0, 180, 180, 0];         // crank-pin angle per cylinder
const OFFSET = [0, 540, 180, 360];      // place in the 720 cycle -> fires 1-3-4-2
const VALVE_TILT = 18 * D2R;
const VALVE_Z = 0.2;
const CAM_DIST = 1.0;
const CAM_RB = 0.15;
const LIFT = 0.1;
const IN_MID = 105, EX_MID = 615, VALVE_DUR = 234;
const SPARK_AT = 345;           // 15 deg before top dead centre
const BELT_X = 2.66;
const CRANK_PULLEY = 0.22, CAM_PULLEY = 0.44;   // 2:1, cams turn at half speed
const PLENUM = { y: 2.78, z: -2.05 };

const camYZ = (side) => [HEAD_Y + CAM_DIST * Math.cos(VALVE_TILT), side * (VALVE_Z + CAM_DIST * Math.sin(VALVE_TILT))];

// ---------- kinematics ----------
const pinHeight = (aDeg) => { const a = aDeg * D2R; return R * Math.cos(a) + Math.sqrt(L * L - R * R * Math.sin(a) ** 2); };
const chamber = (phi) => HEAD_Y - (pinHeight(phi) + PIN_TO_CROWN);
const V_MAX = chamber(180);
function valveLift(phi, mid) {
  const d = mod(phi - mid + 360, 720) - 360, half = VALVE_DUR / 2;
  if (Math.abs(d) >= half) return 0;
  const c = Math.cos((Math.PI / 2) * d / half);
  return LIFT * c * c;
}
function pressure(phi, thr) {
  const pin = 0.35 + 0.65 * thr;           // manifold pressure: the throttle decides
  const n = 1.3, rise = 1.2 + 1.1 * thr;
  if (phi < 180) return 1.05 + (pin - 1.05) * smooth(0, 30, phi);
  if (phi < 540) return pin * Math.pow(V_MAX / chamber(phi), n) * (1 + rise * smooth(350, 392, phi));
  return 1.05 + (pin * (1 + rise) - 1.05) * Math.exp(-(phi - 540) / 14);
}

const ROLES = ['플래너', '리서처', '코더', '리뷰어'];   // the four sub-agents, one per cylinder
const C = { in: HUES.blue, co: HUES.ochre, pw: HUES.red, ex: HUES.grey };

export default {
  id: 'agent',
  meta: {
    pageTitle: 'AI 에이전트는 엔진처럼 돈다',
    fig: 'Fig. 02',
    caption: 'AI 에이전트 · 4행정 루프 · 단면도',
    title: '<em>AI 에이전트</em>는 자동차 엔진처럼 돈다',
    lede: '입력, 계획, 실행, 점검. 네 서브 에이전트가 번갈아 폭발하며 일을 앞으로 밀고 갑니다. 아주 천천히 돌려서 보세요.',
    titleBlock: { title: 'Agent loop engine', dwg: 'AGT-4S-002' },
    alt: 'AI 에이전트 루프를 4기통 엔진 단면도에 빗댄 인터랙티브 3D',
    layout: 'sheet',
  },
  cycle: 720,
  start: 30,
  phases: [
    { name: '입력 받기', nick: '읽기', list: '읽기', short: '입력', key: '맥락 유입', color: C.in,
      text: '흡기 밸브가 열리고 피스톤이 내려가면 공기와 연료가 빨려 들어옵니다. 에이전트는 이때 사용자의 요청, 기억, 검색 결과를 맥락으로 빨아들입니다. 스로틀(토큰 예산)은 한 번에 얼마나 많이 넣을지만 정합니다.' },
    { name: '계획 세우기', nick: '추리', list: '추리', short: '계획', key: '압축된 계획', color: C.co,
      text: '두 밸브가 닫히고 피스톤이 올라오며 혼합기를 10분의 1로 압축합니다. 에이전트도 방대한 맥락을 꾹 짜서 "무엇을 어떤 순서로 할까"라는 작고 단단한 계획으로 만듭니다. 잘 압축할수록 힘이 셉니다.' },
    { name: '도구 실행', nick: '행동', list: '행동', short: '실행', key: '실행 중', color: C.pw,
      text: '점화 플러그에서 불꽃이 튀면 폭발이 피스톤을 아래로 밀어냅니다. 에이전트에서는 도구 호출이 그 불꽃입니다. 검색, 코드 실행, 파일 쓰기처럼 세상에 실제로 일을 하는 단계는 이것 하나뿐입니다.' },
    { name: '결과 점검', nick: '점검', list: '점검', short: '점검', key: '결과 배출', color: C.ex,
      text: '배기 밸브가 열리고 타고 남은 가스가 밀려 나갑니다. 에이전트는 도구 결과가 성공인지 확인하고, 배운 것을 기억에 남기고, 응답을 내보냅니다. 곧바로 다음 흡입이 시작되어 루프가 이어집니다.' },
  ],
  instances: { count: 4, label: '서브 에이전트', short: 'Agent', offset: OFFSET },
  driver: {
    inputLabel: '자율도',
    inputHint: '스로틀을 열듯 맥락과 도구를 더 허용하면 한 번에 더 큰 일을 더 빠르게 합니다.',
    input: 0.15,
    start: 850,
    target: (x) => 800 + 5600 * Math.pow(x, 1.15),     // loops per minute (the engine's rpm)
    inertia: 1.4,
    degPerSec: (rpm) => (rpm / 60) * 360,
  },
  speeds: [200, 60, 12],
  speed: 60,
  gauge: { max: 8000, red: 6500, minor: 250, major: 1000, tick: (v) => v / 1000, label: 'x1000 루프/분', unit: '루프/분',
    value: (s) => s.rate, readout: (v) => Math.round(v / 10) * 10 },
  plot: { label: '작업 압력 vs 맥락 크기', x: (phi) => chamber(phi) / V_MAX, y: (phi, s) => pressure(phi, s.input), yUnit: '부하', xTicks: ['압축', '맥락 크기', '확장'], yMin: 20 },
  chart: {
    label: '점화 순서표',
    note: '점화 순서 1-3-4-2: 어느 순간에도 한 서브 에이전트는 실행 단계에 있습니다. 드래그해서 이동하고, 행을 눌러 따라가 보세요.',
    markers: [{ at: SPARK_AT, kind: 'spark' }],
  },
  layers: [{ key: 'casing', label: '프레임', on: true }, { key: 'flow', label: '데이터 흐름', on: true }, { key: 'explode', label: '분해', on: false, forces: 'callouts' }],
  view: { target: [0, 1.15, 0], dir: [6.4, 4.0, -9.0], radius: 3.9, radiusCompact: 4.7, radiusFigure: 3.75, minDist: 7, maxDist: 30,
    box: [[-3.0, -1.2, -2.1], [3.1, 3.5, 1.9]] },
  compactCallouts: [1, 3, 5, 6, 7],

  build(kit, { state }) {
    const { THREE, part, ghost, ghostRings, toon, M, lineMat, xCyl, aimX, markLine, inkRing, gearGeometry, springGeometry, hull, flash, stream, scene, INK } = kit;
    const engine = new THREE.Group();
    scene.add(engine);
    const tmpV = new THREE.Vector3();
    const tmpColor = new THREE.Color();

    /* ---------- exploded view: every part type rides in a slot that drifts outward ---------- */
    // slot.position is the explode offset. pose() keeps moving the part inside its slot, so the engine keeps running while apart.
    const slots = [];
    const slotOf = (obj, dir, delay = 0) => {
      const g = new THREE.Group();
      engine.add(g);
      g.add(obj);
      slots.push({ g, dir: new THREE.Vector3(...dir), delay });
      return g;
    };
    let exTarget = 0, exT = 0;                       // 0 = assembled, 1 = fully apart
    const easeOutBack = (x) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
    const C_IN = new THREE.Color(C.in), C_CO = new THREE.Color(C.co), C_PW = new THREE.Color(C.pw), C_EX = new THREE.Color(C.ex);
    const C_HOT = new THREE.Color('#ffc93a'), C_EMBER = new THREE.Color('#a3341f'), EX_BASE = new THREE.Color('#aab4c2');

    /* ---------- crankshaft ---------- */
    const crank = new THREE.Group();
    engine.add(crank);
    const WEB = (() => {
      const s = new THREE.Shape();
      s.absarc(0, 0, 0.6, Math.PI * 0.6, Math.PI * 1.4, false);
      s.lineTo(R, -0.21);
      s.absarc(R, 0, 0.21, -Math.PI / 2, Math.PI / 2, false);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 });
      g.rotateY(Math.PI / 2);
      g.translate(-0.06, 0, 0);
      return g;
    })();
    [-2.3, -1.15, 0, 1.15, 2.3].forEach((x) => { const j = part(xCyl(0.16, 0.26), M.steel); j.position.x = x; crank.add(j); });
    CYL_X.forEach((cx, i) => {
      const t = THROW[i] * D2R;
      const pin = part(xCyl(0.15, 0.3), M.steel);
      pin.position.set(cx, R * Math.cos(t), R * Math.sin(t));
      crank.add(pin);
      [-0.21, 0.21].forEach((dx) => {
        const w = part(WEB, M.steel);
        w.position.x = cx + dx;
        w.rotation.x = aimX(Math.cos(t), Math.sin(t));
        crank.add(w);
      });
    });
    const nose = part(xCyl(0.12, 0.36), M.steel); nose.position.x = 2.5; crank.add(nose);
    const crankPulley = part(xCyl(CRANK_PULLEY, 0.14, 40), M.dark); crankPulley.position.x = BELT_X; crank.add(crankPulley);
    const flywheel = part(gearGeometry(1.05, 48, 0.14), M.dark, { edges: 40 }); flywheel.position.x = -2.62; crank.add(flywheel);
    const flyHub = part(xCyl(0.3, 0.2), M.steel); flyHub.position.x = -2.5; crank.add(flyHub);
    const fwMark = markLine(0.55, 0.4); fwMark.position.x = -2.7; crank.add(fwMark);
    const cpMark = markLine(0.16, 0.04); cpMark.position.x = BELT_X + 0.08; crank.add(cpMark);
    const crankSlot = slotOf(crank, [-0.9, -2.6, 0.4], 0.0);

    /* ---------- rods + pistons + gas ---------- */
    const ROD_BEAM = new THREE.BoxGeometry(0.08, L - 0.3, 0.13).translate(0, L / 2, 0);
    const ROD_BIG = xCyl(0.2, 0.12, 28), ROD_SMALL = xCyl(0.1, 0.1, 20);
    const PISTON = new THREE.CylinderGeometry(BORE - 0.012, BORE - 0.012, 0.5, 40).translate(0, 0.05, 0);
    const WRIST = xCyl(0.06, 0.66, 12);
    const cyl = CYL_X.map((cx, i) => {
      const rod = new THREE.Group();
      rod.add(part(ROD_BEAM, M.steel), part(ROD_BIG, M.steel));
      const se = part(ROD_SMALL, M.steel); se.position.y = L; rod.add(se);
      rod.position.x = cx;
      engine.add(rod);
      slotOf(rod, [cx * 0.55, -1.15, 0.6], 0.06 + i * 0.03);
      const piston = new THREE.Group();
      piston.add(part(PISTON, M.alloy), part(WRIST, M.steel, { outline: false }));
      [0.24, 0.19, 0.13].forEach((y) => piston.add(inkRing(BORE - 0.009, y)));
      piston.position.x = cx;
      engine.add(piston);
      slotOf(piston, [cx * 0.55, 0.45, 0.0], 0.1 + i * 0.03);
      const gasMat = new THREE.MeshBasicMaterial({ color: C_IN, transparent: true, opacity: 0.3, depthWrite: false });
      const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.014, BORE - 0.014, 1, 40).translate(0, 0.5, 0), gasMat);
      gas.position.x = cx;
      gas.renderOrder = 2;
      engine.add(gas);
      return { cx, i, rod, piston, gas, gasMat, heat: 0, inFlow: 0, exFlow: 0, valves: {}, lift: { in: 0, ex: 0 } };
    });

    /* ---------- valvetrain ---------- */
    const LOBE = (() => {   // the lobe is extruded from the same lift profile the valves use
      const s = new THREE.Shape(), Nn = 96, half = VALVE_DUR / 2;
      for (let k = 0; k <= Nn; k++) {
        const psi = (k / Nn) * Math.PI * 2;
        const dCrank = mod(psi / D2R * 2 + 360, 720) - 360;
        let lift = 0;
        if (Math.abs(dCrank) < half) { const c = Math.cos((Math.PI / 2) * dCrank / half); lift = LIFT * c * c; }
        const r = CAM_RB + lift;
        k === 0 ? s.moveTo(r * Math.cos(psi), r * Math.sin(psi)) : s.lineTo(r * Math.cos(psi), r * Math.sin(psi));
      }
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-0.08, 0, 0);
      return g;
    })();
    let camInSlot;
    const camshafts = [-1, 1].map((side) => {
      const [y, z] = camYZ(side);
      const g = new THREE.Group();
      g.position.set(0, y, z);
      engine.add(g);
      const cs = slotOf(g, [0.5, 1.8, side * 3.0], 0.2);
      if (side < 0) camInSlot = cs;
      const shaft = part(xCyl(0.07, 5.0, 16), M.steel); shaft.position.x = 0.1; g.add(shaft);
      const pulley = part(xCyl(CAM_PULLEY, 0.14, 48), M.dark); pulley.position.x = BELT_X; g.add(pulley);
      const mk = markLine(0.3, 0.08); mk.position.x = BELT_X + 0.08; g.add(mk);
      // each lobe's nose points down its valve exactly when that valve is fully open
      const aimAngle = aimX(-Math.cos(VALVE_TILT), -side * Math.sin(VALVE_TILT));
      const mid = side < 0 ? IN_MID : EX_MID;
      CYL_X.forEach((cx, i) => {
        const lobe = part(LOBE, M.steel);
        lobe.position.x = cx;
        lobe.rotation.x = aimAngle - ((OFFSET[i] + mid) * D2R) / 2;
        g.add(lobe);
      });
      return g;
    });
    const SPRING = springGeometry(0.07, 6, 0.009);
    const springMat = new THREE.MeshBasicMaterial({ color: INK });
    kit.onTheme((dark) => { EX_BASE.set(dark ? '#56627a' : '#aab4c2'); springMat.color.copy(INK); });
    const STEM = new THREE.CylinderGeometry(0.025, 0.025, 0.8, 10).translate(0, 0.42, 0);
    const VHEAD = new THREE.CylinderGeometry(0.135, 0.06, 0.06, 28).translate(0, 0.02, 0);
    const BUCKET = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 22).translate(0, 0.8, 0);
    cyl.forEach((c) => {
      [-1, 1].forEach((side) => {
        const fixed = new THREE.Group();
        fixed.position.set(c.cx, HEAD_Y, side * VALVE_Z);
        fixed.rotation.x = side * VALVE_TILT;
        engine.add(fixed);
        slotOf(fixed, [c.cx * 0.55, 1.2, side * 2.1], 0.14 + (c.i % 2) * 0.04);
        const moving = new THREE.Group();
        moving.add(part(STEM, M.valve, { outline: false }), part(VHEAD, M.valve), part(BUCKET, M.valve));
        fixed.add(moving);
        const spring = new THREE.Mesh(SPRING, springMat);
        spring.position.y = 0.38;
        fixed.add(spring);
        c.valves[side < 0 ? 'in' : 'ex'] = { fixed, moving, spring };
      });
      const plug = new THREE.Group();
      plug.position.set(c.cx, HEAD_Y, 0);
      plug.add(
        part(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), M.copper, { outline: false }),
        part(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 16).translate(0, 0.17, 0), M.steel),
        part(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 6).translate(0, 0.38, 0), M.steel),
        part(new THREE.CylinderGeometry(0.045, 0.065, 0.55, 18).translate(0, 0.72, 0), M.ceramic),
        part(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10).translate(0, 1.05, 0), M.steel, { outline: false }));
      engine.add(plug);
      slotOf(plug, [c.cx * 0.55, 1.7, 0.3], 0.18 + c.i * 0.03);
      c.plug = plug;
      c.spark = flash();
      c.spark.position.set(c.cx, HEAD_Y - 0.06, 0);
      engine.add(c.spark);
    });

    /* ---------- timing belt ---------- */
    function beltLoop(extra) {
      const circles = [[0, 0, CRANK_PULLEY], [...camYZ(-1), CAM_PULLEY], [...camYZ(1), CAM_PULLEY]];
      const pts = [];
      circles.forEach(([y, z, r]) => { for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; pts.push([y + (r + extra) * Math.cos(a), z + (r + extra) * Math.sin(a)]); } });
      return hull(pts).map(([y, z]) => new THREE.Vector3(BELT_X, y, z));
    }
    const belt = new THREE.Group();
    engine.add(belt);
    const beltSlot = slotOf(belt, [2.4, 1.0, -0.3], 0.3);
    [beltLoop(0.01), beltLoop(0.055)].forEach((loop) => belt.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(loop), lineMat)));
    const beltCurve = new THREE.CatmullRomCurve3(beltLoop(0.032), true, 'catmullrom', 0);
    const beltLen = beltCurve.getLength();
    const BELT_TEETH = 70;
    const beltPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BELT_TEETH * 3), 3)),
      new THREE.PointsMaterial({ color: 0x161b26, size: 3, sizeAttenuation: false }));
    belt.add(beltPts);

    /* ---------- manifolds ---------- */
    const intake = new THREE.Group(), exhaust = new THREE.Group();
    engine.add(intake, exhaust);
    const intakeSlot = slotOf(intake, [0.9, 1.1, -2.4], 0.12);
    const exhaustSlot = slotOf(exhaust, [-1.2, 0.5, 2.8], 0.16);
    const plenum = part(xCyl(0.27, 4.8, 36), M.glass, { outline: false });
    plenum.position.set(0.2, PLENUM.y, PLENUM.z);
    intake.add(plenum);
    const tbody = part(xCyl(0.22, 0.5, 32, true), M.steel, { outline: false });
    tbody.position.set(2.85, PLENUM.y, PLENUM.z);
    intake.add(tbody);
    const plate = new THREE.Group();
    plate.position.set(2.88, PLENUM.y, PLENUM.z);
    plate.add(part(xCyl(0.2, 0.025, 28), M.valve, { outline: false }));
    plate.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.3), new THREE.Vector3(0, 0, 0.3)]), lineMat));
    intake.add(plate);
    intake.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.08, PLENUM.y, PLENUM.z), new THREE.Vector3(3.45, PLENUM.y + 0.05, PLENUM.z), new THREE.Vector3(3.75, PLENUM.y + 0.35, PLENUM.z - 0.1)]), 20, 0.19, 24), M.glass, { edges: false, outline: false }));
    const exhaustMats = [];
    CYL_X.forEach((cx) => {
      const run = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, 2.5, -0.32), new THREE.Vector3(cx, 2.62, -0.85), new THREE.Vector3(cx, 2.72, -1.4), new THREE.Vector3(cx, PLENUM.y, PLENUM.z + 0.08)]);
      intake.add(part(new THREE.TubeGeometry(run, 28, 0.12, 18), M.glass, { edges: false, outline: false }));
      intake.add(ghostRings(run, 0.12));
      const em = toon('#aab4c2');
      exhaustMats.push(em);
      const hdr = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, 2.5, 0.32), new THREE.Vector3(cx, 2.6, 0.85), new THREE.Vector3(cx, 2.32, 1.35), new THREE.Vector3(cx * 0.55, 1.55, 1.66), new THREE.Vector3(cx * 0.12, 1.02, 1.76)]);
      exhaust.add(part(new THREE.TubeGeometry(hdr, 40, 0.1, 16), em, { edges: false }));
    });
    const pipeMat = toon('#aab4c2');
    exhaust.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 1.0, 1.76), new THREE.Vector3(-1.2, 0.74, 1.8), new THREE.Vector3(-2.6, 0.62, 1.8), new THREE.Vector3(-3.8, 0.6, 1.8)]), 30, 0.15, 20), pipeMat, { edges: false }));

    /* ---------- gas-flow particles ---------- */
    const flow = new THREE.Group();
    engine.add(flow);
    cyl.forEach((c) => {
      const cx = c.cx;
      c.inStream = stream([
        new THREE.Vector3(3.75, PLENUM.y + 0.35, PLENUM.z - 0.1), new THREE.Vector3(3.2, PLENUM.y, PLENUM.z),
        new THREE.Vector3((cx + 3.0) / 2, PLENUM.y, PLENUM.z), new THREE.Vector3(cx, PLENUM.y, PLENUM.z + 0.08),
        new THREE.Vector3(cx, 2.72, -1.4), new THREE.Vector3(cx, 2.62, -0.85), new THREE.Vector3(cx, 2.48, -0.3),
        new THREE.Vector3(cx, 2.1, -0.1), new THREE.Vector3(cx, 1.8, 0.05)], C_IN, { parent: flow });
      c.exStream = stream([
        new THREE.Vector3(cx, 1.95, 0.05), new THREE.Vector3(cx, 2.3, 0.2), new THREE.Vector3(cx, 2.5, 0.32),
        new THREE.Vector3(cx, 2.6, 0.85), new THREE.Vector3(cx, 2.32, 1.35), new THREE.Vector3(cx * 0.55, 1.55, 1.66),
        new THREE.Vector3(cx * 0.12, 1.02, 1.76), new THREE.Vector3(-1.2, 0.74, 1.8), new THREE.Vector3(-3.9, 0.6, 1.8)], C_EX, { parent: flow });
    });

    /* ---------- casing (hidden-line ghost) ---------- */
    const casing = new THREE.Group();
    engine.add(casing);
    const box = (w, hh, d, y) => { const g = ghost(new THREE.BoxGeometry(w, hh, d)); g.position.y = y; casing.add(g); };
    box(4.75, 2.6, 1.5, HEAD_Y - 1.3);
    box(4.75, 1.25, 1.75, HEAD_Y + 0.625);
    box(4.4, 0.75, 1.3, -0.725);
    CYL_X.forEach((cx) => {
      const liner = ghost(new THREE.CylinderGeometry(BORE + 0.02, BORE + 0.02, 1.35, 40, 1, true));
      liner.position.set(cx, HEAD_Y - 0.675, 0);
      casing.add(liner);
    });

    // focus ring on the deck of the followed cylinder
    const focusRing = inkRing(BORE + 0.1, 0, new THREE.LineBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.95 }), 64);
    focusRing.renderOrder = 6;
    focusRing.position.y = HEAD_Y;
    engine.add(focusRing);

    /* ---------- pose: everything from theta ---------- */
    const layerOn = { casing: true, flow: true };
    let lastTheta = state.theta;
    function pose(theta, dt, s) {
      const dTheta = theta - lastTheta;
      lastTheta = theta;
      const opening = exTarget > exT;
      exT += Math.sign(exTarget - exT) * Math.min(Math.abs(exTarget - exT), dt / 1.8);   // 1.8 s to spread or to close
      slots.forEach((sl) => {
        const k = clamp01((exT - sl.delay) / (1 - sl.delay));                // later parts start a little after the first
        sl.g.position.copy(sl.dir).multiplyScalar(opening || exT === 1 ? easeOutBack(k) : smooth(0, 1, k));   // spread with a small overshoot, close smoothly
      });
      const intact = exT < 0.02;
      casing.visible = layerOn.casing && intact;
      flow.visible = layerOn.flow && intact;
      cyl.forEach((c) => { c.gas.visible = layerOn.flow && intact; c.spark.visible = intact; });
      focusRing.visible = intact;
      const thr = s.input;
      crank.rotation.x = theta * D2R;
      camshafts.forEach((g) => { g.rotation.x = (theta / 2) * D2R; });
      const s0 = mod((theta * D2R * CRANK_PULLEY) / beltLen, 1);   // belt teeth move at pulley surface speed
      const bp = beltPts.geometry.attributes.position;
      for (let k = 0; k < BELT_TEETH; k++) { beltCurve.getPointAt(mod(s0 + k / BELT_TEETH, 1), tmpV); bp.setXYZ(k, tmpV.x, tmpV.y, tmpV.z); }
      bp.needsUpdate = true;
      plate.rotation.y = thr * 1.35;

      cyl.forEach((c, i) => {
        const a = theta + THROW[i], ar = a * D2R;
        const py = R * Math.cos(ar), pz = R * Math.sin(ar), wy = pinHeight(a);
        c.rod.position.set(c.cx, py, pz);
        c.rod.rotation.x = Math.atan2(-pz, wy - py);
        c.piston.position.y = wy;
        const crown = wy + PIN_TO_CROWN;
        c.gas.position.y = crown;
        c.gas.scale.y = Math.max(0.001, HEAD_Y - crown);

        const phi = s.phi[i];
        const li = valveLift(phi, IN_MID), le = valveLift(phi, EX_MID);
        c.lift.in = li; c.lift.ex = le;
        for (const [k, lift] of [['in', li], ['ex', le]]) { c.valves[k].moving.position.y = -lift; c.valves[k].spring.scale.y = 0.37 - lift; }

        let col, op;
        if (phi < 180) { col = C_IN; op = 0.12 + 0.3 * (phi / 180) * (0.45 + 0.55 * thr); }
        else if (phi < SPARK_AT) { const k = (phi - 180) / (SPARK_AT - 180); col = tmpColor.copy(C_IN).lerp(C_CO, k); op = 0.42 + 0.33 * k; }
        else if (phi < 540) {
          const k = clamp01((phi - SPARK_AT) / (540 - SPARK_AT));
          col = k < 0.12 ? tmpColor.copy(C_CO).lerp(C_HOT, k / 0.12) : k < 0.45 ? tmpColor.copy(C_HOT).lerp(C_PW, (k - 0.12) / 0.33) : tmpColor.copy(C_PW).lerp(C_EMBER, (k - 0.45) / 0.55);
          op = 0.9 - 0.3 * k;
        } else { const k = (phi - 540) / 180; col = tmpColor.copy(C_EMBER).lerp(C_EX, Math.min(1, k * 2.5)); op = 0.6 - 0.45 * k; }
        c.gasMat.color.copy(col);
        c.gasMat.opacity = op;

        const sk = phi >= SPARK_AT - 2 && phi < SPARK_AT + 26 ? 1 - Math.abs(phi - (SPARK_AT + 6)) / 22 : 0;
        c.spark.scale.setScalar(Math.max(0.001, sk) * (0.55 + 0.35 * thr));
        c.spark.material.opacity = clamp01(sk * 1.4);

        // flow and heat follow how far the crank actually moved (scrub-safe)
        const step = Math.abs(dTheta) < 200 ? dTheta : 0;
        const inRate = (li / LIFT) * (0.35 + 0.65 * thr), exRate = le / LIFT;
        c.inStream.advance(step * inRate * 0.0042);
        c.exStream.advance(step * exRate * 0.0036);
        c.inFlow += ((li > 0.004 ? 1 : 0) - c.inFlow) * Math.min(1, dt * 6);
        c.exFlow += ((le > 0.004 ? 1 : 0) - c.exFlow) * Math.min(1, dt * 6);
        c.inStream.mat.opacity = c.inFlow * (0.5 + 0.5 * thr);
        c.exStream.mat.opacity = c.exFlow * 0.9;
        c.heat = Math.min(1, c.heat * Math.exp(-dt * 0.5) + exRate * Math.abs(step) * 0.004 * (0.5 + thr));
        exhaustMats[i].color.copy(EX_BASE).lerp(C_PW, c.heat * 0.8);   // heat = colour, not emissive (washes out on white)
      });
      const avgHeat = cyl.reduce((a, c) => a + c.heat, 0) / 4;
      pipeMat.color.copy(EX_BASE).lerp(C_PW, avgHeat * 0.55);
      const f = cyl[s.focus];
      focusRing.position.x = f.cx;
      focusRing.material.color.set(phaseColor(f, s));
    }
    const phaseColors = [C.in, C.co, C.pw, C.ex];
    const phaseColor = (f, s) => phaseColors[Math.floor(s.phi[f.i] / 180)];

    const focused = () => cyl[state.focus];
    const valveText = (lift) => (lift > 0.003 ? { text: `열림 ${Math.round(lift / LIFT * 100)}%`, cls: 'on' } : '닫힘');
    return {
      root: engine,
      pose,
      fitScale: () => 1 + 0.85 * smooth(0, 1, exT),     // pull the camera back as the parts spread
      setLayer(key, on) {
        if (key === 'casing' || key === 'flow') layerOn[key] = on;
        if (key === 'explode') exTarget = on ? 1 : 0;
      },
      tagAnchor(i, v, where) {
        const cx = CYL_X[i];
        if (where === 'below') return v.set(cx, -1.4, -0.7);
        if (where === 'above') return v.set(cx, HEAD_Y + 2.05, 0);
        return v.set(cx, HEAD_Y + 1.15, 0);     // 'point': top of the spark plug
      },
      callouts: [
        { n: 1, name: '도구 호출', at: (v) => focused().plug.localToWorld(v.set(0, 1.08, 0)) },
        { n: 2, name: '플래너', at: (v) => v.set(-1.15, ...camYZ(-1)).add(camInSlot.position) },
        { n: 3, name: '입력 게이트', at: (v) => focused().valves.in.fixed.localToWorld(v.set(0, 0.55, 0)) },
        { n: 4, name: '출력 게이트', at: (v) => focused().valves.ex.fixed.localToWorld(v.set(0, 0.5, 0)) },
        { n: 5, name: '추론', at: (v) => focused().piston.localToWorld(v.set(0, 0.05, -BORE)) },
        { n: 6, name: '사고의 사슬', at: (v) => focused().rod.localToWorld(v.set(0, L * 0.4, 0)) },
        { n: 7, name: '에이전트 루프', at: (v) => v.set(-0.6, -0.35, -0.3).add(crankSlot.position) },
        { n: 8, name: '장기 기억', at: (v) => v.set(-2.7, -0.75, -0.7).add(crankSlot.position) },
        { n: 9, name: '오케스트레이터', at: (v) => v.set(BELT_X, 1.4, -0.6).add(beltSlot.position) },
        { n: 10, name: '토큰 예산', at: (v) => v.set(2.88, PLENUM.y + 0.22, PLENUM.z).add(intakeSlot.position) },
        { n: 11, name: '맥락 창', at: (v) => v.set(-1.9, PLENUM.y + 0.2, PLENUM.z).add(intakeSlot.position) },
        { n: 12, name: '응답과 로그', at: (v) => v.set(-1.6, 0.72, 1.8).add(exhaustSlot.position) },
      ],
      readouts: [
        { label: '루프 각도', value: ({ phi }) => `${Math.round(phi)}° / 720°` },
        { label: '역할', value: ({ i }) => ROLES[i] },
        { label: '입력 게이트', value: () => valveText(focused().lift.in) },
        { label: '도구 호출', value: ({ phi }) => (phi >= SPARK_AT - 2 && phi < SPARK_AT + 30 ? { text: '실행!', cls: 'hot' }
          : phi >= 180 && phi < SPARK_AT ? `${Math.round(SPARK_AT - phi)}° 뒤` : '대기') },
        { label: '작업 부하', value: ({ phi, s }) => `${pressure(phi, s.input).toFixed(1)} 단위` },
      ],
    };
  },
};

// exported for the sound script and tests
export { pressure, chamber, SPARK_AT };
