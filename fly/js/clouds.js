// A sheet of broken cloud: thin slices, one above another, each keeping only
// the parts of one pattern that are thick enough to reach its height.

import * as T from "../vendor/three.module.min.js";
import { shader } from "./air.js";

/** A pattern that repeats without a seam: soft lumps in red, fine ones in green. */
function pattern(size = 512, seed = 7) {
  const data = new Uint8Array(size * size * 4);
  const hash = (x, y, k) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const layer = (cells, k) => {
    // one octave on a grid of cells that wraps round
    const grid = Float32Array.from({ length: cells * cells }, (_, i) => hash(i % cells, (i / cells) | 0, k));
    return (x, y) => {
      const [u, v] = [(x / size) * cells, (y / size) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      let [f, g] = [u - i, v - j];
      f = f * f * (3 - 2 * f);
      g = g * g * (3 - 2 * g);
      const at = (a, b) => grid[(b % cells) * cells + (a % cells)];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    };
  };
  const big = [6, 13, 27, 55, 110].map((c, k) => layer(c, k));
  const fine = [32, 64, 128].map((c, k) => layer(c, k + 9));
  for (let y = 0, o = 0; y < size; y++) {
    for (let x = 0; x < size; x++, o += 4) {
      let [s, a, sum] = [0, 0.5, 0];
      for (const n of big) {
        s += a * n(x, y);
        sum += a;
        a *= 0.52;
      }
      data[o] = 255 * Math.min(Math.max((s / sum - 0.18) / 0.64, 0), 1);
      data[o + 1] = 255 * (0.5 * fine[0](x, y) + 0.3 * fine[1](x, y) + 0.2 * fine[2](x, y));
      data[o + 3] = 255;
    }
  }
  const t = new T.DataTexture(data, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** What a shader needs to ask how thick the cloud is over a point. */
export const CLOUD = /* glsl */ `
uniform sampler2D uLumps; uniform vec4 uSheet; /* threshold, drift, bank round the tower, its reach */
float thick(vec2 p){
  vec2 q = p / 9200.0 + vec2(uSheet.y, uSheet.y * 0.3);
  float d = texture2D(uLumps, q).r * 0.80 + texture2D(uLumps, q * 3.7 + 0.31).r * 0.20;
  return d + uSheet.z * exp(-dot(p, p) / (uSheet.w * uSheet.w));
}
/* how much sun comes through the sheet to a point below it */
float dapple(vec3 p, float height){
  if (p.z > height) return 1.0;
  vec2 q = p.xy + uSun.xy / max(uSun.z, 0.09) * (height - p.z);
  return 1.0 - 0.72 * ss(0.04, 0.26, uSun.z) * ss(uSheet.x + 0.02, uSheet.x + 0.15, thick(q));
}`;

export class Clouds {
  constructor({ low = 1050, high = 1190, slices = 14, span = 30000 } = {}) {
    this.low = low;
    this.high = high;
    this.uniforms = { uLumps: { value: pattern() }, uSheet: { value: new T.Vector4(0.6, 0, 0, 500) } };
    this.levels = Array.from({ length: slices }, (_, i) => low + ((high - low) * i) / (slices - 1));
    const g = new T.BufferGeometry();
    const p = [];
    for (const z of this.levels) p.push(-span, -span, z, span, -span, z, span, span, z, -span, span, z);
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(slices * 6), 1));
    this.lit = { value: new T.Vector3() };
    this.mesh = new T.Mesh(
      g,
      shader({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { ...this.uniforms, sunlight: this.lit, range: { value: new T.Vector3(low, high, span) }, gap: { value: (high - low) / (slices - 1) } },
        vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
        fragmentShader: /* glsl */ `
          varying vec3 vWorld; uniform vec3 sunlight, range; uniform float gap;
          ${CLOUD}
          void main(){
            vec3 r = vWorld - cameraPosition; float dist = length(r);
            /* each pixel looks a little above or below its slice, or the slices would show */
            float j = gap * (hash1(gl_FragCoord.xy * 0.7137 + vWorld.z) - 0.5) * ss(0.02, 0.16, abs(r.z) / dist);
            vec3 p = vWorld + r * j / (r.z < 0.0 ? min(r.z, -0.04 * dist) : max(r.z, 0.04 * dist));
            float h = clamp((p.z - range.x) / (range.y - range.x), 0.0, 1.0);
            float d = thick(p.xy);
            float need = uSheet.x + 0.02 + 0.20 * pow(h, 1.35) + 0.05 * ss(0.16, 0.0, h);
            if (d < need - 0.05) discard;
            /* frayed close to, but smooth where the slices are seen edge on and would show */
            float steep = abs(r.z) / dist;
            float fray = (texture2D(uLumps, p.xy / 1100.0 + vec2(uClock * 0.0005, 0.0)).g - 0.5) * 0.16 * ss(0.06, 0.5, steep) * ss(9000.0, 1500.0, dist);
            float a = ss(need, need + 0.13, d + fray);
            a *= 0.62 * ss(range.z * 0.98, range.z * 0.55, dist) * ss(0.0, 9.0, abs(r.z));
            /* round the eye the mist in "hazed" takes over */
            if (uMist.z > 0.0) a *= ss(uMist.w * 0.45, uMist.w * 1.3, dist);
            if (a < 0.004) discard;
            float toward = thick(p.xy + normalize(uSun.xy + 1e-4) * 210.0);
            float bright = clamp(0.30 + 0.75 * h + (d - toward) * 3.2, 0.0, 1.25);
            float s = max(dot(r / dist, uSun), 0.0);
            vec3 c = uHorizon * 0.42 + uZenith * 0.42 + sunlight * (0.05 + 0.33 * bright);
            c += uGlow * (0.35 * pow(s, 5.0) * (1.0 - 0.5 * a));
            gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), a);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /** Farthest slice first: up to the eye from below it, down to it from above. */
  sort(eye) {
    const ix = this.mesh.geometry.index;
    const n = this.levels.length;
    const below = this.levels.filter((z) => z <= eye.z).length;
    let k = 0;
    const put = (i) => {
      for (const c of [0, 1, 2, 0, 2, 3]) ix.array[k++] = i * 4 + c;
    };
    for (let i = 0; i < below; i++) put(i);
    for (let i = n - 1; i >= below; i--) put(i);
    ix.needsUpdate = true;
  }
}
