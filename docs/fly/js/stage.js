// The camera's flight, and the picture it takes: high dynamic range, a little
// bloom, film-like tone, and a resolution that follows what the device can do.

import * as T from "../vendor/three.module.min.js";
import { pick, settle } from "./herd.js";

/** A smooth curve through values at given times: a natural cubic spline that
 *  starts and stops at rest. */
export class Curve {
  constructor(times, rows) {
    this.t = times;
    this.y = rows;
    const n = times.length;
    const dims = rows[0].length;
    this.m = rows.map(() => new Array(dims).fill(0)); // second derivatives
    for (let d = 0; d < dims; d++) {
      const a = [], b = [], c = [], r = [];
      for (let i = 0; i < n; i++) {
        const h0 = i ? times[i] - times[i - 1] : 0;
        const h1 = i < n - 1 ? times[i + 1] - times[i] : 0;
        const s0 = i ? (rows[i][d] - rows[i - 1][d]) / h0 : 0;
        const s1 = i < n - 1 ? (rows[i + 1][d] - rows[i][d]) / h1 : 0;
        a.push(h0 / 6);
        b.push((h0 + h1) / 3);
        c.push(h1 / 6);
        r.push(s1 - s0);
      }
      for (let i = 1; i < n; i++) {
        const w = a[i] / b[i - 1];
        b[i] -= w * c[i - 1];
        r[i] -= w * r[i - 1];
      }
      for (let i = n - 1; i >= 0; i--) this.m[i][d] = (r[i] - (i < n - 1 ? c[i] * this.m[i + 1][d] : 0)) / b[i];
    }
  }

  at(time) {
    const { t, y, m } = this;
    const x = Math.min(Math.max(time, t[0]), t.at(-1));
    let i = 0;
    while (i < t.length - 2 && t[i + 1] < x) i++;
    const h = t[i + 1] - t[i];
    const [a, b] = [(t[i + 1] - x) / h, (x - t[i]) / h];
    return y[i].map((p, d) => a * p + b * y[i + 1][d] + (((a ** 3 - a) * m[i][d] + (b ** 3 - b) * m[i + 1][d]) * h * h) / 6);
  }
}

/** Straight lines between values, eased at each; never overshoots. */
export function ramp(keys, time) {
  if (time <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b] = keys[i];
    if (time <= t1) {
      const [t0, a] = keys[i - 1];
      let k = (time - t0) / (t1 - t0);
      k = k * k * (3 - 2 * k);
      return a + (b - a) * k;
    }
  }
  return keys.at(-1)[1];
}

export const smooth = (a, b, x) => {
  const k = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
};

const PASS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Stage {
  constructor(canvas, { scale = Math.min(devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.5 : 1.75), samples = 4 } = {}) {
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: "high-performance" }));
    r.setPixelRatio(1);
    r.toneMapping = T.NoToneMapping;
    r.outputColorSpace = T.LinearSRGBColorSpace; // the last pass does its own
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.info.autoReset = false;
    this.canvas = canvas;
    this.camera = new T.PerspectiveCamera(50, 1, 1, 14000);
    this.camera.up.set(0, 0, 1);
    this.max = this.scale = scale;
    this.thrift = 0; // 1 and 2 redraw the shadows and the reflections less often
    this.frames = 0;
    const opts = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    this.hdr = new T.WebGLRenderTarget(8, 8, { ...opts, depthBuffer: true, samples });
    this.mips = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(8, 8, opts));
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flatScene = new T.Scene().add(this.quad);
    this.flatCamera = new T.Camera();
    const raw = (fragmentShader, uniforms, extra = {}) =>
      new T.ShaderMaterial({ vertexShader: PASS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.down = raw(/* glsl */ `
      varying vec2 vUv; uniform sampler2D src; uniform vec2 px; uniform float first;
      vec3 s(float x, float y){ vec3 c = texture2D(src, vUv + vec2(x, y) * px).rgb; return first > 0.5 ? clamp(c, vec3(0.0), vec3(24.0)) : c; }
      void main(){
        vec3 a = s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.);
        vec3 b = s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.);
        vec3 c = s(0., -2.) + s(0., 2.) + s(-2., 0.) + s(2., 0.);
        vec3 o = a * 0.125 + b * 0.03125 + c * 0.0625 + s(0., 0.) * 0.125;
        if (first > 0.5) { float l = max(o.r, max(o.g, o.b)); o *= smoothstep(0.75, 2.6, l); }
        gl_FragColor = vec4(o, 1.0);
      }`, { src: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = raw(/* glsl */ `
      varying vec2 vUv; uniform sampler2D src; uniform vec2 px;
      vec3 s(float x, float y){ return texture2D(src, vUv + vec2(x, y) * px).rgb; }
      void main(){
        vec3 o = s(0., 0.) * 4.0 + (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) * 2.0 + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.);
        gl_FragColor = vec4(o / 16.0 * 0.9, 1.0);
      }`, { src: { value: null }, px: { value: new T.Vector2() } }, { blending: T.AdditiveBlending });
    this.last = raw(/* glsl */ `
      varying vec2 vUv; uniform sampler2D src, glow; uniform float exposure, bloom, clock, fade, aspect, charcoal; uniform vec3 fadeTo;
      float tooth(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      vec3 curve(vec3 x){ vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
      vec3 agx(vec3 c){
        const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 w = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        c = clamp((log2(max(m * c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
        c = curve(c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = pow(max(c, 0.0), vec3(1.26)); l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (c - l) * 1.28;
        return w * c;
      }
      void main(){
        vec3 c = texture2D(src, vUv).rgb;
        c = mix(c, c + texture2D(glow, vUv).rgb, bloom) * exposure;
        vec2 q = (vUv - 0.5) * vec2(min(aspect, 1.6), 1.0);
        c *= 1.0 - 0.42 * smoothstep(0.25, 1.05, length(q));
        c = mix(c, fadeTo, fade);
        c = agx(c);
        if (charcoal > 0.0) { /* rubbed on paper with a tooth */
          float l = dot(clamp(c, 0.0, 1.0), vec3(0.3, 0.55, 0.15)); vec2 p = gl_FragCoord.xy;
          float t = 0.5 * tooth(p * 0.55) + 0.3 * tooth(p * 0.23 + 7.0) + 0.2 * tooth(vec2(p.x * 0.9 + p.y * 0.25, p.y * 0.06));
          l = clamp(l + (t - 0.5) * 0.30 * l * (1.15 - l) + (t - 0.5) * 0.03, 0.0, 1.0);
          c = mix(c, mix(vec3(0.050, 0.047, 0.045), vec3(0.93, 0.90, 0.84), smoothstep(0.02, 0.98, l)), charcoal);
        }
        float g = fract(sin(dot(gl_FragCoord.xy + fract(clock) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0) + g * 0.016, 1.0);
      }`, { src: { value: null }, glow: { value: null }, exposure: { value: 1 }, bloom: { value: 0.5 }, clock: { value: 0 }, fade: { value: 0 }, charcoal: { value: 0 }, fadeTo: { value: new T.Vector3() }, aspect: { value: 1 } });
    this.size();
  }

  size() {
    const w = Math.max(2, Math.round(this.canvas.clientWidth * this.scale));
    const h = Math.max(2, Math.round(this.canvas.clientHeight * this.scale));
    if (w === this.w && h === this.h) return;
    [this.w, this.h] = [w, h];
    this.renderer.setSize(w, h, false);
    this.hdr.setSize(w, h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.flatScene, this.flatCamera);
  }

  /** `fov` is what a squarish frame would see; tall screens see more height. */
  lens(fov, near = 1) {
    const c = this.camera;
    const aspect = this.w / this.h;
    const k = aspect < 1.25 ? (1.25 / aspect) ** 0.7 : 1;
    c.fov = Math.min((Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 360) / Math.PI, 96);
    c.aspect = aspect;
    c.near = near;
    c.updateProjectionMatrix();
  }

  draw(scene, { exposure = 1, bloom = 0.5, charcoal = 0, fade = 0, fadeTo = [0, 0, 0], clock = 0, water = null, shadows = false } = {}) {
    const r = this.renderer;
    r.info.reset();
    r.autoClear = false;
    this.camera.updateMatrixWorld();
    // shadows and reflections each draw the scene again: a slow device takes them in turn
    const every = 2 ** this.thrift;
    const turn = this.frames++ % every;
    if (this.scene !== scene) this.herds = settle((this.scene = scene));
    this.stale ||= shadows;
    r.shadowMap.needsUpdate = this.stale && !turn;
    if (!turn) this.stale = false;
    if (water && turn === every >> 1) {
      pick(this.herds, this.camera, 2); // a reflection is half as sharp
      water.reflect(r, scene, this.camera, this.w, this.h);
    }
    pick(this.herds, this.camera);
    r.setRenderTarget(this.hdr);
    r.clear();
    r.render(scene, this.camera);
    this.triangles = r.info.render.triangles;
    this.calls = r.info.render.calls;
    let src = this.hdr;
    this.mips.forEach((m, i) => {
      this.down.uniforms.src.value = src.texture;
      this.down.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.down.uniforms.first.value = i ? 0 : 1;
      this.pass(this.down, m);
      src = m;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.uniforms.src.value = this.mips[i].texture;
      this.up.uniforms.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.pass(this.up, this.mips[i - 1]);
    }
    const u = this.last.uniforms;
    u.src.value = this.hdr.texture;
    u.glow.value = this.mips[0].texture;
    u.exposure.value = exposure;
    u.bloom.value = bloom;
    u.fade.value = fade;
    u.charcoal.value = charcoal;
    u.fadeTo.value.set(...fadeTo);
    u.clock.value = clock;
    u.aspect.value = this.w / this.h;
    this.pass(this.last, null);
  }

  /** Follow the frame rate: a softer picture is better than a jerky flight. */
  pace(ms) {
    this._ms = (this._ms ?? 16) * 0.93 + Math.min(ms, 120) * 0.07;
    this._n = (this._n ?? 0) + 1;
    this._since = (this._since ?? 0) + ms;
    if (this._n < 24 || this._since < 750) return;
    if (this._ms > 25 && this.thrift < 2 && this.scale < this.max * [0.85, 0.72][this.thrift]) this.thrift++;
    else if (this._ms > 25 && this.scale > 0.55) this.scale = Math.max(this.scale * 0.84, 0.55);
    else if (this._ms < 14 && this.scale < this.max && (this._ups ?? 0) < 3) {
      this._ups = (this._ups ?? 0) + 1;
      this.scale = Math.min(this.scale * 1.12, this.max);
    } else return;
    this._n = this._since = 0;
    this.size();
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
