// Many small things: drawn a patch at a time, so that the ones out of view are
// left out, and more simply once they are only a few pixels high.

import * as T from "../vendor/three.module.min.js";

const FACES = 9000; // about how many triangles to a patch
const MOST = 32; // patches to a herd: each costs a draw

export const faces = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const instanced = (g) => Object.keys(g.attributes).filter((k) => g.attributes[k].isInstancedBufferAttribute);

/** Say how a shape may be simplified: [geometry, below], where `below` is its height
 *  in the frame, as a share of the frame's, under which the plainer one will do. */
export function plainer(geometry, ...levels) {
  geometry.userData.plainer = levels.map(([g, below]) => ({ geometry: g, below }));
  return geometry;
}

export const height = (g) => {
  g.boundingBox ?? g.computeBoundingBox();
  return g.boundingBox.max.z - Math.min(g.boundingBox.min.z, 0);
};

/** Whether there is enough of it to be worth cutting up. */
export const worth = (g, n) => faces(g) * n > 2 * FACES && n > 11;

/** Cut the places of `n` things into patches of near neighbours: lists of indices. */
export function patches(n, at, each) {
  const size = Math.max(Math.ceil(FACES / each), Math.ceil(n / MOST), 1);
  const cut = (list) => {
    if (list.length <= size) return [list];
    const span = [0, 1, 2].map((k) => {
      let [a, b] = [Infinity, -Infinity];
      for (const i of list) { const v = at(i)[k]; if (v < a) a = v; if (v > b) b = v; }
      return b - a;
    });
    const k = span.indexOf(Math.max(...span));
    list.sort((i, j) => at(i)[k] - at(j)[k]);
    const half = list.length >> 1;
    return [...cut(list.slice(0, half)), ...cut(list.slice(half))];
  };
  return cut(Array.from({ length: n }, (_, i) => i));
}

const part = (a, list) => {
  const k = a.itemSize;
  const out = new a.array.constructor(list.length * k);
  list.forEach((i, j) => out.set(a.array.subarray(i * k, i * k + k), j * k));
  return new T.InstancedBufferAttribute(out, k, a.normalized);
};

/** The same shape with its own share of whatever is given per instance. */
const share = (g, list) => {
  const out = new T.BufferGeometry();
  out.index = g.index;
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a.isInstancedBufferAttribute ? part(a, list) : a);
  return out;
};

/** The levels of one patch, for `pick` to choose from. `size` is the height of one thing. */
export const patch = (meshes, levels, sphere, size) => ({ meshes, below: levels.map((l) => l.below), sphere, size, now: -1 });

/** Cut up every still herd in the scene. The mesh stays, empty, as the parent of its
 *  patches, so that hiding it hides them. A herd whose shader moves it says by how far,
 *  in metres, in `userData.stirs`. */
export function settle(scene) {
  scene.updateMatrixWorld();
  const out = [];
  const herds = [];
  scene.traverse((o) => {
    if (o.userData.patches) out.push(...o.userData.patches);
    if (o.isInstancedMesh && o.userData.still && (o.frustumCulled || o.userData.stirs) && worth(o.geometry, o.count)) herds.push(o);
  });
  const [m4, v, s, q] = [new T.Matrix4(), new T.Vector3(), new T.Vector3(), new T.Quaternion()];
  for (const herd of herds) {
    const g = herd.geometry;
    const at = Array.from({ length: herd.count }, (_, i) => { const k = i * 16; const a = herd.instanceMatrix.array; return [a[k + 12], a[k + 13], a[k + 14]]; });
    const levels = [{ geometry: g }, ...(g.userData.plainer ?? [])];
    g.boundingSphere ?? g.computeBoundingSphere();
    const own = instanced(g);
    for (const list of patches(herd.count, (i) => at[i], faces(g))) {
      const ball = new T.Sphere();
      let tall = 0;
      list.forEach((i, j) => {
        herd.getMatrixAt(i, m4);
        const b = g.boundingSphere.clone().applyMatrix4(m4);
        b.radius += herd.userData.stirs ?? 0;
        j ? ball.union(b) : ball.copy(b);
        m4.decompose(v, q, s);
        tall += (s.z * height(g)) / list.length;
      });
      const [matrix, color] = [part(herd.instanceMatrix, list), herd.instanceColor && part(herd.instanceColor, list)];
      const extra = own.length ? share(g, list) : null;
      const meshes = levels.map((l, k) => {
        let shape = l.geometry;
        if (extra) {
          shape = k ? share(l.geometry, []) : extra;
          if (k) for (const name of own) shape.setAttribute(name, extra.attributes[name]);
        }
        const m = new T.InstancedMesh(shape, herd.material, 0);
        m.count = list.length;
        m.instanceMatrix = matrix;
        m.instanceColor = color;
        m.boundingSphere = ball;
        m.castShadow = herd.castShadow;
        m.receiveShadow = herd.receiveShadow;
        m.customDepthMaterial = herd.customDepthMaterial;
        m.renderOrder = herd.renderOrder;
        herd.add(m);
        return m;
      });
      out.push(patch(meshes, levels, ball, tall));
    }
    herd.count = 0;
  }
  return out;
}

const eye = new T.Vector3();
const centre = new T.Vector3();
/** Choose how plainly to draw each patch, as seen by `camera`. More `haste`, plainer. */
export function pick(list, camera, haste = 1) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  const frame = 2 * Math.tan((camera.fov * Math.PI) / 360); // height of the frame at one metre
  for (const p of list) {
    if (p.meshes.length < 2) continue;
    const far = Math.max(centre.copy(p.sphere.center).applyMatrix4(p.meshes[0].matrixWorld).distanceTo(eye) - p.sphere.radius, 0.1);
    const seen = p.size / (far * frame * haste);
    let level = 0;
    while (level + 1 < p.meshes.length && seen < p.below[level + 1]) level++;
    if (level === p.now) continue;
    p.meshes.forEach((m, i) => (m.visible = i === level));
    p.now = level;
  }
}
