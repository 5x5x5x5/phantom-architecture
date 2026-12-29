// A level sheet of water that mirrors what stands over it.

import * as T from "../vendor/three.module.min.js";
import { shader } from "./air.js";

export class Water {
  constructor({ size = 9000, deep = [0.012, 0.02, 0.022], swell = 1, share = 0.5, ice = 0, height = 0, lit = "1.0", head = "", uniforms = {}, wide = 0, hole = null } = {}) {
    this.share = share;
    this.height = height;
    this.target = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType });
    this.eye = new T.PerspectiveCamera();
    this.eye.up.set(0, 0, 1);
    this.view = new T.Matrix4();
    this.material = shader({
      uniforms: {
        ...uniforms,
        wide: { value: wide },
        mirror: { value: this.target.texture },
        view: { value: this.view },
        deep: { value: new T.Vector3(...deep) },
        swell: { value: swell },
        ice: { value: ice },
        sunlight: { value: new T.Vector3() },
      },
      vertexShader: `varying vec3 vWorld; varying vec4 vMirror; uniform mat4 view;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vMirror = view * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld; varying vec4 vMirror;
        uniform sampler2D mirror; uniform vec3 deep, sunlight; uniform float swell, ice, wide;
        ${head}
        vec2 slope(vec2 p, float t){
          const float e = 0.35; float a = vnoise(p + vec2(t, t * 0.6)), b = vnoise(p * 1.7 - vec2(t * 0.8, -t));
          return vec2(vnoise(p + vec2(e + t, t * 0.6)) - a + vnoise(p * 1.7 + vec2(e - t * 0.8, t)) - b,
                      vnoise(p + vec2(t, e + t * 0.6)) - a + vnoise(p * 1.7 + vec2(-t * 0.8, e + t)) - b) / e;
        }
        void main(){
          ${hole ? `if (${hole}) discard;` : ""}
          vec3 r = vWorld - cameraPosition; float dist = length(r); vec3 look = r / dist;
          vec2 s = slope(vWorld.xy * 0.045, uClock * 0.16) * 0.42 * (wide > 0.0 ? ss(5200.0, 700.0, dist) : 1.0);
          float sunny = ${lit};
          s += slope(vWorld.xy * 0.21, uClock * 0.5) * 0.46 * ss(1500.0, 60.0, dist);
          s += slope(vWorld.xy * 0.9, uClock * 1.1) * 0.34 * ss(260.0, 10.0, dist);
          s *= swell;
          vec3 n = normalize(vec3(-s * 0.09, 1.0));
          float facing = max(dot(-look, n), 0.0);
          float f = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
          vec2 at = vMirror.xy / vMirror.w * 0.5 + 0.5;
          float fall = 1.0 / (1.0 + dist * 0.0022);
          vec2 off = s * vec2(0.012, 0.045) * fall * swell;
          vec3 m = vec3(0.0); float w = 0.0;
          float smear = (0.004 + 0.012 * swell) * fall * (0.3 + 0.7 * ss(0.0, 400.0, dist));
          for (int i = -2; i <= 2; i++) { float k = 1.0 - abs(float(i)) * 0.28; m += k * texture2D(mirror, clamp(at + off + vec2(0.0, float(i) * smear), 0.002, 0.998)).rgb; w += k; }
          m /= w;
          vec3 body = deep * (0.35 + 2.4 * dot(uHorizon, vec3(0.333)));
          vec3 c = mix(body, m, clamp(f, 0.0, 0.94));
          if (wide > 0.0) {
            /* seen from the air: cat's-paws, and shoals along the shore */
            float paws = fbm(vWorld.xy * 0.0011 + vec2(uClock * 0.0015, 3.0)) - 0.5 + 0.5 * (vnoise(vWorld.xy * vec2(0.012, 0.004)) - 0.5) * ss(9000.0, 1500.0, dist);
            c *= 1.0 + wide * paws * 0.55;
            c = mix(c * 0.52, c, 0.25 + 0.75 * sunny);
          }
          vec3 h = normalize(uSun - look);
          vec3 rough = normalize(vec3(-s * 0.35, 1.0));
          float spec = pow(max(dot(rough, h), 0.0), 340.0) * 9.0 + pow(max(dot(rough, h), 0.0), 60.0) * 0.35;
          if (wide > 0.0) spec += pow(max(dot(normalize(vec3(-s * 0.12, 1.0)), h), 0.0), 26.0) * 0.14 * wide;
          c += sunlight * spec * f * 3.0 * sunny;
          if (ice > 0.0) {
            /* pancake ice, gathered in drifts */
            float drift = ss(0.50, 0.70, fbm(vWorld.xy * 0.009 + vec2(5.0, uClock * 0.004)));
            vec2 q = vWorld.xy * 0.27 + vec2(uClock * 0.02, 0.0), id = floor(q); float near = 9.0, next = 9.0, size = 0.0;
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
              vec2 o = vec2(float(i), float(j)); vec2 h = hash2(id + o);
              float e = length(o + 0.15 + 0.7 * h - fract(q));
              if (e < near) { next = near; near = e; size = h.y; } else next = min(next, e);
            }
            float px = fwidth(q.x) + fwidth(q.y);
            float floe = clamp((next - near - 0.10) / (px + 0.05), 0.0, 1.0) * step(size, drift * 1.1);
            floe = mix(floe, drift * 0.55, ss(0.4, 1.2, px)) * ice;
            vec3 snow = uHorizon * 0.7 + uZenith * 0.5 + sunlight * max(uSun.z, 0.0) * 0.35;
            c = mix(c, snow * (0.42 + 0.3 * size), floe * 0.8);
          }
          gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0);
        }`,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(size, size), this.material);
    this.mesh.position.z = height;
    this.mesh.frustumCulled = false;
    this.hide = [];
  }

  reflect(renderer, scene, camera, w, h) {
    if (camera.position.z <= this.height || !this.mesh.visible) return;
    const e = this.eye;
    const [tw, th] = [Math.max(2, Math.round(w * this.share)), Math.max(2, Math.round(h * this.share))];
    if (this.target.width !== tw || this.target.height !== th) this.target.setSize(tw, th);
    const d = camera.getWorldDirection(new T.Vector3());
    e.position.copy(camera.position);
    e.position.z = 2 * this.height - e.position.z;
    e.fov = Math.min(camera.fov + 3, 120);
    e.aspect = camera.aspect;
    e.near = camera.near;
    e.far = camera.far;
    e.updateProjectionMatrix();
    e.lookAt(e.position.x + d.x, e.position.y + d.y, e.position.z - d.z);
    e.updateMatrixWorld();
    this.view.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    this.mesh.visible = false;
    const hidden = [...this.hide, ...(this.skip?.(camera.position) ?? [])].filter((m) => m.visible);
    hidden.forEach((m) => (m.visible = false));
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, e);
    this.mesh.visible = true;
    hidden.forEach((m) => (m.visible = true));
  }
}
