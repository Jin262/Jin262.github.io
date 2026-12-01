/* Small geometry helpers for the car's parts. All sizes in metres. */
export function makeShapes(THREE) {
  const V3 = THREE.Vector3;
  const tmp = new V3();

  /**
   * A surface from a function: fn(u, v, out) writes the point for u, v in 0..1.
   * Its front (where the pieces show) is the side that d/du x d/dv points to; `flip` turns it over.
   */
  function patch(nu, nv, fn, flip = false) {
    const row = nv + 1, pos = new Float32Array((nu + 1) * row * 3), idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      fn(i / nu, j / nv, tmp);
      pos.set([tmp.x, tmp.y, tmp.z], (i * row + j) * 3);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * row + j, b = a + row, c = b + 1, d = a + 1;
      if (flip) idx.push(a, d, b, b, d, c); else idx.push(a, b, d, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  /** A flat four-sided panel through corners a, b, c, d (in order round the panel); front = (b - a) x (d - a). */
  function quad(a, b, c, d, n = 1) {
    const A = new V3(...a), B = new V3(...b), C = new V3(...c), D = new V3(...d), p = new V3(), q = new V3();
    return patch(n, n, (u, v, out) => { p.copy(A).lerp(B, u); q.copy(D).lerp(C, u); out.copy(p).lerp(q, v); });
  }
  /** A round tube through points. */
  function tube(points, radius, seg = 24, radial = 8, closed = false) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new V3(...p))), closed, 'centripetal');
    return new THREE.TubeGeometry(c, seg, radius, radial, closed);
  }
  /** A flat outline [[u, v], ...] pushed out to a slab `depth` thick (along +z), edges rounded by `bevel`. */
  function slab(outline, depth, bevel = 0, holes = []) {
    const s = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
    holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, v)))));
    const b = Math.min(bevel, depth / 2 - 1e-4);
    const g = new THREE.ExtrudeGeometry(s, b > 0
      ? { depth: depth - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 }
      : { depth, bevelEnabled: false, curveSegments: 10 });
    if (b > 0) g.translate(0, 0, b);
    return g;
  }
  const roundRect = (w, h, r, n = 5) => {
    const out = [], hw = w / 2, hh = h / 2;
    [[hw - r, hh - r, 0], [-hw + r, hh - r, 90], [-hw + r, -hh + r, 180], [hw - r, -hh + r, 270]].forEach(([cx, cy, a0]) => {
      for (let k = 0; k <= n; k++) { const a = ((a0 + (90 * k) / n) * Math.PI) / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    });
    return out;
  };
  /** A box w (x) by h (y) by d (z) with rounded edges, centred on the origin. */
  function rbox(w, h, d, r) {
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const g = slab(roundRect(w, h, r), d, r);
    g.translate(0, 0, -d / 2);
    return g;
  }
  /** A turned part: profile [[radius, along], ...] spun about the z axis. Walk the profile with the outside on your right. */
  function lathe(profile, seg = 48) {
    return new THREE.LatheGeometry(profile.map(([r, a]) => new THREE.Vector2(r, a)), seg).rotateX(Math.PI / 2);
  }
  /** A disc or ring facing +z. */
  const disc = (r, seg = 32, inner = 0) => (inner ? new THREE.RingGeometry(inner, r, seg) : new THREE.CircleGeometry(r, seg));
  /** A cylinder whose axis is z, centred on the origin. */
  const zCyl = (r, len, seg = 24, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, len, seg, 1, open).rotateX(Math.PI / 2);
  /** A cylinder whose axis is x. */
  const xCyl = (r, len, seg = 24, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, len, seg, 1, open).rotateZ(-Math.PI / 2);
  /** Turns a surface over (its pieces then show on the other side). */
  function flipped(g) {
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return g;
  }
  const circle = (r, n = 40, cx = 0, cy = 0, z = 0) => Array.from({ length: n + 1 }, (_, k) => new V3(cx + Math.cos((k / n) * Math.PI * 2) * r, cy + Math.sin((k / n) * Math.PI * 2) * r, z));

  return { patch, quad, tube, slab, roundRect, rbox, lathe, disc, zCyl, xCyl, flipped, circle };
}
