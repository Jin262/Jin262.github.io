/* Evenly spaced points on surfaces and along lines: where the triangular pieces go. */
export function makeSamplers(THREE) {
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), pt = new THREE.Vector3(), nn = new THREE.Vector3();
  const cellKey = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;

  /** Points at least `gap` apart on a mesh's surface (dart throwing on a grid). Returns { n, pos, nrm }. */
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

  /** Points `gap` apart along line segments ('segments'), a closed loop ('loop') or an open strip ('strip'). */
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

  return { sampleSurface, sampleLines };
}
