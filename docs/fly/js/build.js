// Geometry, gathered into as few meshes as possible.
//
// A Builder collects triangles with a normal, a colour and four spare numbers
// (`aux`) that the shaders use for detail too fine to model: rivets, windows.

import * as T from "../vendor/three.module.min.js";

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(...a);
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
export const TAU = Math.PI * 2;

/** A repeatable random number source. */
export function dice(seed) {
  let s = seed >>> 0;
  return (a = 0, b = 1) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}

export class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.a = [];
    this.i = [];
    this.color = [1, 1, 1];
    this.map = null; // moves each point as it goes in
    this.turn = null; // and each normal
  }

  vertex(p, n, aux = [0, 0, 0, 0]) {
    if (this.map) [p, n] = [this.map(p), this.turn ? this.turn(n) : n];
    if (!(n[0] || n[1] || n[2])) n = [0, 0, 1]; // a face folded flat has no normal, and a shader cannot use none
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.c.push(...this.color);
    this.a.push(aux[0], aux[1], aux[2], aux[3]);
    return this.p.length / 3 - 1;
  }

  /** Four corners, anticlockwise from outside. */
  quad(a, b, c, d, aux, normals) {
    const n = unit(cross(sub(c, a), sub(d, b)));
    const k = [a, b, c, d].map((p, j) => this.vertex(p, normals ? normals[j] : n, aux?.[j]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }

  tri(a, b, c, aux) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    this.i.push(...[a, b, c].map((p, j) => this.vertex(p, n, aux?.[j])));
  }

  /** A flat region with holes, given as 2D rings and a way to place them. */
  flat(outer, holes, place, normal, aux) {
    const ring = (r) => r.map((q) => new T.Vector2(q[0], q[1]));
    const all = [outer, ...holes];
    const faces = T.ShapeUtils.triangulateShape(ring(outer), holes.map(ring));
    const ids = all.flat().map((q) => this.vertex(place(q), normal, aux?.(q)));
    const pts = all.flat();
    for (const [a, b, c] of faces) {
      const [p, q, r] = [a, b, c].map((k) => place(pts[k]));
      const ok = dot(cross(sub(q, p), sub(r, p)), normal) > 0;
      this.i.push(ids[a], ids[ok ? b : c], ids[ok ? c : b]);
    }
  }

  /** A box turned about the vertical. */
  box([x, y, z0], [dx, dy, dz], turn = 0) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u, w, z) => [x + u * c - w * s, y + u * s + w * c, z];
    const [a, b] = [dx / 2, dy / 2];
    const lo = [at(-a, -b, z0), at(a, -b, z0), at(a, b, z0), at(-a, b, z0)];
    const hi = lo.map((p) => [p[0], p[1], z0 + dz]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const w = i % 2 ? dy : dx;
      this.quad(lo[i], lo[j], hi[j], hi[i], [[0, 0, w, dz], [w, 0, w, dz], [w, dz, w, dz], [0, dz, w, dz]]);
    }
    this.quad(...hi, [[0, 0, dx, dy], [dx, 0, dx, dy], [dx, dy, dx, dy], [0, dy, dx, dy]]);
    this.quad(...[...lo].reverse(), [[0, 0, dx, dy], [dx, 0, dx, dy], [dx, dy, dx, dy], [0, dy, dx, dy]]);
  }

  /** Walls and a lid on a ring of 2D points running anticlockwise. */
  prism(ring, z0, z1, { top = 1, lid = true, about = [0, 0], floor = false } = {}) {
    const hi = ring.map(([x, y]) => [about[0] + (x - about[0]) * top, about[1] + (y - about[1]) * top]);
    let u = 0;
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      const w = Math.hypot(ring[j][0] - p[0], ring[j][1] - p[1]);
      const h = z1 - z0;
      this.quad([...p, z0], [...ring[j], z0], [...hi[j], z1], [...hi[i], z1], [[u, 0, w, h], [u + w, 0, w, h], [u + w, h, w, h], [u, h, w, h]]);
      u += w;
    });
    if (lid) this.flat(hi, [], (q) => [...q, z1], [0, 0, 1], (q) => [q[0], q[1], -1, 0]);
    if (floor) this.flat(ring, [], (q) => [...q, z0], [0, 0, -1], (q) => [q[0], q[1], -1, 0]);
  }

  /** A straight bar of oblong section; `side` is the way its width runs. */
  beam(a, b, width, depth, side = [0, 0, 1], ends = true) {
    const d = unit(sub(b, a));
    let u = sub(side, mul(d, dot(side, d)));
    if (len(u) < 1e-4) u = sub([1, 0, 0], mul(d, d[0]));
    u = unit(u);
    const w = cross(d, u);
    const L = len(sub(b, a));
    const at = (p, i, j) => add(p, add(mul(u, (i * width) / 2), mul(w, (j * depth) / 2)));
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [ring[i], ring[(i + 1) % 4]];
      const wide = i % 2 ? depth : width;
      this.quad(at(a, ...p), at(a, ...q), at(b, ...q), at(b, ...p), [[0, 0, L, wide], [0, wide, L, wide], [L, wide, L, wide], [L, 0, L, wide]]);
    }
    if (ends) {
      this.quad(at(a, -1, -1), at(a, -1, 1), at(a, 1, 1), at(a, 1, -1));
      this.quad(at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1));
    }
  }

  /** A round bar along a path. */
  tube(path, radius, sides = 6, closed = false) {
    const m = path.length;
    let side = [0, 0, 1];
    let run = 0;
    const rows = path.map((p, i) => {
      const before = path[closed ? (i + m - 1) % m : Math.max(i - 1, 0)];
      const after = path[closed ? (i + 1) % m : Math.min(i + 1, m - 1)];
      const d = unit(sub(after, before));
      let u = sub(side, mul(d, dot(side, d)));
      if (len(u) < 1e-3) u = sub([1, 0.2, 0], mul(d, dot([1, 0.2, 0], d)));
      side = u = unit(u);
      const w = cross(d, u);
      if (i) run += len(sub(p, path[i - 1]));
      const r = typeof radius === "function" ? radius(i / (m - 1)) : radius;
      return Array.from({ length: sides + 1 }, (_, k) => {
        const t = (TAU * k) / sides;
        const n = add(mul(u, Math.cos(t)), mul(w, Math.sin(t)));
        return this.vertex(add(p, mul(n, r)), n, [run, (k / sides) * TAU * r, 0, 0]);
      });
    });
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const [r, q] = [rows[i], rows[(i + 1) % m]];
      for (let k = 0; k < sides; k++) this.i.push(r[k], r[k + 1], q[k + 1], r[k], q[k + 1], q[k]);
    }
  }

  /** An oblong section carried along a path; `frame(i)` gives its two axes. */
  sweep(path, frame, width, depth, ends = true) {
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    let run = 0;
    const rows = path.map((p, i) => {
      if (i) run += len(sub(p, path[i - 1]));
      const [u, w] = frame(i);
      return { run, u, w, pts: ring.map(([a, b]) => add(p, add(mul(u, (a * width) / 2), mul(w, (b * depth) / 2)))) };
    });
    for (let i = 0; i + 1 < rows.length; i++) {
      const [r, q] = [rows[i], rows[i + 1]];
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        const wide = k % 2 ? depth : width;
        const nr = k === 0 ? mul(r.w, -1) : k === 1 ? r.u : k === 2 ? r.w : mul(r.u, -1);
        const nq = k === 0 ? mul(q.w, -1) : k === 1 ? q.u : k === 2 ? q.w : mul(q.u, -1);
        const corners = [r.pts[k], q.pts[k], q.pts[j], r.pts[j]];
        const aux = [[r.run, 0, 1e4, wide], [q.run, 0, 1e4, wide], [q.run, wide, 1e4, wide], [r.run, wide, 1e4, wide]];
        const face = cross(sub(corners[2], corners[0]), sub(corners[3], corners[1]));
        if (dot(face, nr) >= 0) this.quad(...corners, aux, [nr, nq, nq, nr]);
        else this.quad(corners[0], corners[3], corners[2], corners[1], [aux[0], aux[3], aux[2], aux[1]], [nr, nr, nq, nq]);
      }
    }
    if (ends) for (const r of [rows[0], rows.at(-1)]) {
      this.quad(...r.pts);
      this.quad(...[...r.pts].reverse());
    }
  }

  /** A profile of [radius, height] turned about the vertical, shaded smooth
   *  except where it bends by more than about 30 degrees. */
  lathe(profile, [x, y, z] = [0, 0, 0], sides = 32, { from = 0, to = TAU, flip = 1 } = {}) {
    const whole = Math.abs(to - from - TAU) < 1e-6;
    let run = 0;
    const seg = profile.slice(1).map((q, i) => {
      const p = profile[i];
      const [dr, dz] = [q[0] - p[0], q[1] - p[1]];
      const l = Math.hypot(dr, dz) || 1;
      return { n: [(dz / l) * flip, (-dr / l) * flip], l };
    });
    seg.forEach((s, i) => {
      const [p, q] = [profile[i], profile[i + 1]];
      const near = (o) => (o && o.n[0] * s.n[0] + o.n[1] * s.n[1] > 0.86 ? unit([o.n[0] + s.n[0], o.n[1] + s.n[1], 0]) : s.n);
      const [np, nq] = [near(seg[i - 1]), near(seg[i + 1])];
      const row = (r, h, n, at) => Array.from({ length: sides + 1 }, (_, k) => {
        const t = from + ((to - from) * (whole && k === sides ? 0 : k)) / sides;
        const [c, d] = [Math.cos(t), Math.sin(t)];
        return this.vertex([x + r * c, y + r * d, z + h], [n[0] * c, n[0] * d, n[1]], [((to - from) * k * Math.max(p[0], q[0])) / sides, at, s.l, 0]);
      });
      const [a, b] = [row(...p, np, run), row(...q, nq, run + s.l)];
      run += s.l;
      for (let k = 0; k < sides; k++) {
        const [c, d] = flip > 0 ? [a[k + 1], b[k + 1]] : [b[k + 1], a[k + 1]];
        if (p[0] > 1e-6) this.i.push(a[k], c, d);
        if (q[0] > 1e-6) this.i.push(...(flip > 0 ? [a[k], b[k + 1], b[k]] : [a[k], b[k], b[k + 1]]));
      }
    });
  }

  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aux", new T.Float32BufferAttribute(this.a, 4));
    g.setIndex(this.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1));
    return g;
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const m = new T.Mesh(this.geometry(), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}
