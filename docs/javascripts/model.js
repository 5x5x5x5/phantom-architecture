/* Turnable models.

   Each entry's drawing is a view of a three-dimensional model. This script
   offers the model itself: hidden lines, shading and shadows are worked out by
   the graphics card for whatever angle and hour the reader picks. It has no
   dependencies, loads a model only when asked, and leaves the drawing alone if
   the browser has no WebGL 2. */

(() => {
  "use strict";

  const TREES = [
    [[0.03, 0], [0.03, 0.3], [0.26, 0.42], [0.33, 0.62], [0.22, 0.87], [0, 1]],
    [[0.02, 0], [0.02, 0.07], [0.09, 0.12], [0.11, 0.3], [0.07, 0.7], [0, 1]],
  ];
  const WIDTH = [1.9, 1.3, 0.85, 0.6, 0.45, 1.1, 0.7, 0.4]; // by weight class, in px
  const VIEWS = { Elevation: [0, 0], Plan: [0, 90], Axonometric: [-28, 22] };

  const HEAD = `#version 300 es
  precision highp float;
  uniform mat4 view, light;
  uniform vec4 turn[8];   // each moving part: pivot x, y, cosine, sine
  uniform vec4 cut;       // keep points with dot(cut.xyz, p) <= cut.w
  vec3 moved(vec3 p, int part) {
    if (part == 0) return p;
    vec4 t = turn[part - 1];
    vec2 q = p.xy - t.xy;
    return vec3(t.x + q.x * t.z - q.y * t.w, t.y + q.x * t.w + q.y * t.z, p.z);
  }
  vec3 spun(vec3 v, int part) {
    if (part == 0) return v;
    vec4 t = turn[part - 1];
    return vec3(v.x * t.z - v.y * t.w, v.x * t.w + v.y * t.z, v.z);
  }`;

  const FACE_VS = `${HEAD}
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 normal;
  layout(location=2) in float tag;
  out vec3 world; out vec3 nrm; flat out int kind; out vec4 lit;
  uniform float bias;
  uniform vec3 eye;
  void main() {
    int t = int(tag), part = t >> 3;
    kind = t & 7;
    world = moved(pos, part);
    nrm = spun(normal, part);
    lit = light * vec4(world + nrm * bias, 1.);
    gl_Position = view * vec4(world, 1.);
    // Where two solids touch, a cut through one must show its own inside.
    if ((kind & 4) == 0 && dot(nrm, eye) < 0.) gl_Position.z -= .0006;
  }`;

  const FACE_FS = `#version 300 es
  precision highp float;
  precision highp sampler2DShadow;
  in vec3 world; in vec3 nrm; flat in int kind; in vec4 lit;
  uniform sampler2DShadow shade;
  uniform vec4 cut;
  uniform vec3 sun, eye, ink, paper, mark;
  uniform float px;
  uniform int mode;       // 0 building, 1 ground
  out vec4 color;
  float rule(float gap, float wide) {
    float d = abs(mod(gl_FragCoord.x - gl_FragCoord.y, gap * 1.4142 * px) - gap * .7071 * px);
    return 1. - smoothstep(wide * px * .5, wide * px * .5 + .9, d * .7071);
  }
  void main() {
    if (dot(cut.xyz, world) > cut.w && mode != 1) discard;
    vec3 n = normalize(nrm);
    bool open = (kind & 4) != 0;
    if (dot(n, eye) < 0. && mode == 0) {
      if (!open && cut.x != 0. || !open && cut.y != 0.) { color = vec4(mark, 1.); return; }
      n = -n;
    }
    vec3 q = lit.xyz / lit.w * .5 + .5;
    float free = 0.;
    for (int i = 0; i < 4; i++)
      free += texture(shade, vec3(q.xy + vec2(i & 1, i >> 1) / 2048. - .5 / 2048., q.z));
    free /= 4.;
    if (q.z > 1. || any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, vec2(1.)))) free = 1.;
    float face = dot(n, sun);
    float dark = face <= 0. ? 1. : 1. - free;
    float ruled;
    if (mode == 1) {
      if (sun.z <= 0. || dark < .5) discard;
      color = vec4(mix(paper, ink, rule(4., .7) * .5), 1.);
      return;
    }
    int tone = kind & 3;
    if (dark > .5 || tone >= 2) ruled = rule(3.2, .75);
    else if (tone == 1 || face < .18) ruled = rule(6.4, .7);
    else if (face < .36) ruled = rule(12.8, .7);
    else ruled = 0.;
    color = vec4(mix(paper, ink, ruled * .62 + (tone == 3 ? .16 : 0.)), 1.);
  }`;

  const DARK_FS = `#version 300 es
  precision highp float;
  in vec3 world;
  uniform vec4 cut;
  void main() { if (dot(cut.xyz, world) > cut.w) discard; }`;

  const EDGE_VS = `${HEAD}
  layout(location=0) in vec2 end;     // which end, which side
  layout(location=1) in vec3 a;
  layout(location=2) in vec3 b;
  layout(location=3) in vec3 na;
  layout(location=4) in vec3 nb;
  layout(location=5) in vec4 look;    // width, faintness or −1, silhouette only, part
  uniform vec3 eye;
  uniform vec2 size;
  uniform float px, near;
  out vec3 world; out float faint;
  void main() {
    int part = int(look.w);
    float fa = dot(spun(na, part), eye), fb = dot(spun(nb, part), eye);
    bool face = dot(na, na) > 0.;
    faint = look.y;
    float wide = look.x;
    if (face && ((fa <= 0. && fb <= 0.) || (look.z > .5 && fa * fb > 0.))) {
      gl_Position = vec4(2., 2., 2., 1.); world = a; return;
    }
    if (face && fa * fb <= 0. && look.y < .5) wide *= 1.55;   // an outline
    vec3 p = moved(a, part), q = moved(b, part);
    world = end.x < .5 ? p : q;
    vec4 u = view * vec4(p, 1.), v = view * vec4(q, 1.);
    vec2 d = (v.xy - u.xy) * size;
    d = length(d) > 0. ? normalize(d) : vec2(1., 0.);
    vec4 at = end.x < .5 ? u : v;
    float half_ = max(wide, .55) * px;
    at.xy += (vec2(-d.y, d.x) * end.y + d * (end.x * 2. - 1.) * .5) * half_ / size;
    at.z -= near;             // sit just in front of the faces it bounds
    gl_Position = at;
  }`;

  const EDGE_FS = `#version 300 es
  precision highp float;
  in vec3 world; in float faint;
  uniform vec4 cut;
  uniform vec3 ink, paper, mark;
  out vec4 color;
  void main() {
    if (dot(cut.xyz, world) > cut.w) discard;
    color = vec4(faint < 0. ? mark : mix(ink, paper, faint), 1.);
  }`;

  // --- small matrix kit; x east, y north, z up -----------------------------

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
  ];
  const unit = (a) => { const k = Math.hypot(...a) || 1; return a.map((c) => c / k); };

  function frame(az, el) {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    return { right: [ca, sa, 0], up: [-sa * se, ca * se, ce], back: [sa * ce, -ca * ce, se] };
  }

  /** Parallel projection: right, up, back axes about a centre. */
  function ortho(f, at, sx, sy, sz, ox = 0, oy = 0) {
    const m = new Float32Array(16);
    [f.right, f.up, f.back].forEach((ax, i) => {
      const s = [sx, sy, -sz][i];
      for (let j = 0; j < 3; j++) m[j * 4 + i] = ax[j] * s;
      m[12 + i] = -dot(ax, at) * s;
    });
    m[12] += ox; m[13] += oy; m[15] = 1;
    return m;
  }

  function sunAt(lat, day, hour) {
    const r = Math.PI / 180;
    const la = lat * r, de = -23.44 * r * Math.cos(((day + 10) / 365) * 2 * Math.PI);
    const h = 15 * r * (hour - 12);
    return [
      -Math.cos(de) * Math.sin(h),
      Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(h),
      Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(h),
    ];
  }

  const rgb = (css) => {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    c.fillStyle = css; c.fillRect(0, 0, 1, 1);
    return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
  };

  // --- turning the file into buffers ---------------------------------------

  function unpack(d) {
    const k = d.step, faces = [], normals = [], tags = [], edges = [];
    const p = (i) => [d.v[i * 3] * k, d.v[i * 3 + 1] * k, d.v[i * 3 + 2] * k];
    const tri = [], none = [0, 0, 0];
    const push = (a, b, c, tag) => {
      const n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
      faces.push(...a, ...b, ...c); normals.push(...n, ...n, ...n); tags.push(tag, tag, tag);
      return n;
    };
    for (let i = 0; i < d.t.length; i += 4)
      tri.push([push(p(d.t[i]), p(d.t[i + 1]), p(d.t[i + 2]), d.t[i + 3]), d.t[i + 3] >> 3, d.t[i + 3] & 4]);
    const faint = (w) => (w === 5 ? -1 : w >= 6 ? 0.5 : w >= 4 ? 0.35 : 0); // −1: in red
    const edge = (a, b, na, nb, w, only, part) =>
      edges.push(...a, ...b, ...na, ...nb, WIDTH[w], faint(w), only, part);
    for (let i = 0; i < d.e.length; i += 5) {
      const f = tri[d.e[i + 2]], g = tri[d.e[i + 3]], w = d.e[i + 4];
      // a sheet with nothing behind it keeps its creases from either side
      const loose = f[2] && !(w & 2);
      edge(p(d.e[i]), p(d.e[i + 1]), loose ? none : f[0], loose ? none : g[0], w >> 2, (w & 2) / 2, f[1]);
    }
    for (const [w, part, ...run] of d.l)
      for (let i = 1; i < run.length; i++)
        edge(p(run[i - 1]), p(run[i]), none, none, w, 0, part);
    const spin = (x, y, z, prof, n, tag) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
        for (let j = 1; j < prof.length; j++) {
          const [r0, z0] = prof[j - 1], [r1, z1] = prof[j];
          const c = (r, t, h) => [x + r * Math.cos(t), y + r * Math.sin(t), z + h];
          if (r0) push(c(r0, a, z0), c(r0, b, z0), c(r1, b, z1), tag);
          if (r1) push(c(r0, a, z0), c(r1, b, z1), c(r1, a, z1), tag);
        }
      }
    };
    for (const [x, y, z, h, kind] of d.g)
      spin(x * k, y * k, z * k, TREES[kind].map(([r, t]) => [r * h * k, t * h * k]), 7, kind ? 6 : 5);
    for (const [x, y, z, h] of d.p)
      spin(x * k, y * k, z * k,
        [[0.1, 0], [0.16, 0.45], [0.2, 0.8], [0.08, 0.86], [0.11, 0.93], [0, 1]].map(([r, t]) => [r * h * k * 0.8, t * h * k]), 5, 6);
    return { faces, normals, tags, edges };
  }

  function program(gl, vs, fs) {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(prog, i).name.replace("[0]", "");
      at[name] = gl.getUniformLocation(prog, name);
    }
    return { prog, at };
  }

  // --- the viewer -----------------------------------------------------------

  class Viewer {
    constructor(canvas, data) {
      this.canvas = canvas; this.data = data;
      const gl = (this.gl = canvas.getContext("webgl2", { antialias: true }));
      if (!gl) throw new Error("no WebGL 2");
      this.az = -28; this.el = 22; this.zoom = 1; this.day = 171; this.hour = 15; this.cutting = false;
      if (data.view) [this.az, this.el] = data.view;
      if (data.sun) [this.day, this.hour] = data.sun;
      const { lo, hi } = data;
      this.mid = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2);
      this.half = [0, 1, 2].map((i) => (hi[i] - lo[i]) / 2);
      this.radius = Math.hypot(...this.half);
      this.flat = 0; // farthest point from the upright through the middle
      for (let i = 0; i < data.v.length; i += 3)
        this.flat = Math.max(this.flat, Math.hypot(data.v[i] * data.step - this.mid[0], data.v[i + 1] * data.step - this.mid[1]));
      const g = unpack(data);
      this.faceProg = program(gl, FACE_VS, FACE_FS);
      this.darkProg = program(gl, FACE_VS, DARK_FS); // depth only, for the sun's view
      this.edgeProg = program(gl, EDGE_VS, EDGE_FS);
      this.count = g.tags.length;
      this.faces = this.vao([[0, g.faces, 3], [1, g.normals, 3], [2, g.tags, 1]]);
      const r = this.radius * 9, [cx, cy] = this.mid, z = -this.radius * 0.004;
      this.floor = this.vao([
        [0, [cx - r, cy - r, z, cx + r, cy - r, z, cx + r, cy + r, z, cx - r, cy - r, z, cx + r, cy + r, z, cx - r, cy + r, z], 3],
        [1, Array(6).fill([0, 0, 1]).flat(), 3], [2, Array(6).fill(0), 1],
      ]);
      this.lines = gl.createVertexArray();
      gl.bindVertexArray(this.lines);
      this.attr(0, [0, -1, 1, -1, 1, 1, 0, -1, 1, 1, 0, 1], 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.edges), gl.STATIC_DRAW);
      let off = 0;
      [3, 3, 3, 3, 4].forEach((n, i) => {
        gl.enableVertexAttribArray(i + 1);
        gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, 64, off);
        gl.vertexAttribDivisor(i + 1, 1);
        off += n * 4;
      });
      this.lineCount = g.edges.length / 16;
      this.map = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
      for (const [k, v] of [
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.buffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      this.recolor();
    }

    attr(i, values, n) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
    }

    vao(attrs) {
      const v = this.gl.createVertexArray();
      this.gl.bindVertexArray(v);
      for (const a of attrs) this.attr(...a);
      return v;
    }

    recolor() {
      const css = getComputedStyle(this.canvas);
      const pick = (name, or) => rgb(css.getPropertyValue(name).trim() || or);
      this.colors = {
        ink: pick("--ink", "#1f1a14"), paper: pick("--paper", "#f4ecd8"), mark: pick("--mark", "#8b3a2e"),
      };
      this.draw();
    }

    turns() {
      const out = new Float32Array(32);
      const hours = this.day * 24 + this.hour;
      (this.data.parts || []).forEach((name, i) => {
        const t = (this.data.turns || {})[name] || [0, 0, 0];
        const a = t[2] ? ((hours % t[2]) / t[2]) * 2 * Math.PI : 0;
        out.set([t[0], t[1], Math.cos(a), Math.sin(a)], i * 4);
      });
      return out;
    }

    set(p, view, light, mode, eye) {
      const gl = this.gl, u = p.at;
      gl.useProgram(p.prog);
      gl.uniformMatrix4fv(u.view, false, view);
      if (u.light) gl.uniformMatrix4fv(u.light, false, light);
      gl.uniform4fv(u.turn, this.turning);
      const c = this.cutting && this.data.cut;
      gl.uniform4fv(u.cut, c ? c : [0, 0, 0, 1]);
      gl.uniform3fv(u.eye, eye);
      gl.uniform1f(u.px, mode === 2 ? 1 : this.dpr);
      if (u.mode) gl.uniform1i(u.mode, mode);
      if (u.ink) gl.uniform3fv(u.ink, this.colors.ink);
      if (u.paper) gl.uniform3fv(u.paper, this.colors.paper);
      if (u.mark) gl.uniform3fv(u.mark, this.colors.mark);
      if (u.sun) gl.uniform3fv(u.sun, this.sun);
      if (u.near) gl.uniform1f(u.near, 0.0012 / Math.max(this.zoom, 1));
      if (u.bias) gl.uniform1f(u.bias, this.radius * 0.004);
      if (u.shade) gl.uniform1i(u.shade, 0);
    }

    draw() {
      if (this.queued) return;
      this.queued = requestAnimationFrame(() => { this.queued = 0; this.paint(); });
    }

    paint() {
      const { gl, canvas, radius } = this;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = Math.round(canvas.clientWidth * this.dpr), h = Math.round(canvas.clientHeight * this.dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      this.sun = sunAt(this.data.lat, this.day, this.hour);
      this.turning = this.turns();

      // what the sun sees
      const s = this.sun, back = s[2] > 0.02 ? s : unit([s[0], s[1], 0.02]);
      const right = unit([-back[1], back[0], 0]);
      const lf = { right, up: cross(back, right), back };
      const light = ortho(lf, this.mid, 1 / radius, 1 / radius, 0.4 / radius);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer);
      gl.viewport(0, 0, 2048, 2048);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      this.set(this.darkProg, light, light, 2, back);
      gl.bindVertexArray(this.faces);
      gl.drawArrays(gl.TRIANGLES, 0, this.count);
      this.set(this.edgeProg, light, light, 2, back);
      gl.uniform2f(this.edgeProg.at.size, 2048, 2048);
      gl.bindVertexArray(this.lines);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.lineCount);

      // what the reader sees
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clearColor(...this.colors.paper, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const f = frame(this.az, this.el);
      // fit the model however it is turned, so that dragging does not change its size
      const tall = Math.abs(f.up[2]) * this.half[2] + Math.abs(f.back[2]) * this.flat;
      const scale = this.zoom * 0.92 * Math.min(w / 2 / this.flat, h / 2 / tall);
      this.metres = scale / this.dpr;
      const view = ortho(f, this.mid, scale / (w / 2), scale / (h / 2), 0.09 / radius);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.map);
      this.set(this.faceProg, view, light, 0, f.back);
      gl.bindVertexArray(this.faces);
      gl.drawArrays(gl.TRIANGLES, 0, this.count);
      if (this.el > 1 && this.sun[2] > 0.03) {
        gl.uniform1i(this.faceProg.at.mode, 1);
        gl.bindVertexArray(this.floor);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      this.set(this.edgeProg, view, light, 0, f.back);
      gl.uniform2f(this.edgeProg.at.size, w, h);
      gl.bindVertexArray(this.lines);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.lineCount);
      if (this.onpaint) this.onpaint();
    }
  }

  // --- the controls ---------------------------------------------------------

  const make = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = (day) => { const d = new Date(Date.UTC(2001, 0, 1 + +day)); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
  const clock = (h) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

  function mount(figure) {
    if (figure.dataset.ready) return;
    figure.dataset.ready = "1";
    const open = make("button", { type: "button", className: "model-open", textContent: "Turn the model" });
    figure.querySelector(".model-slot").append(open);
    let shown = null;
    open.onclick = async () => {
      if (shown) {
        shown.hidden = !shown.hidden;
        figure.classList.toggle("is-model", !shown.hidden);
        open.textContent = shown.hidden ? "Turn the model" : "Back to the drawing";
        if (!shown.hidden) shown.viewer.draw();
        return;
      }
      open.disabled = true;
      open.textContent = "Loading the model";
      try {
        const reply = await fetch(figure.dataset.model);
        if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
        shown = build(figure, await reply.json());
        open.textContent = "Back to the drawing";
      } catch (err) {
        console.error("model viewer:", err);
        open.textContent = "The model would not load";
        return;
      }
      open.disabled = false;
    };
  }

  function build(figure, data) {
    const canvas = make("canvas", { tabIndex: 0 });
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Turnable model: ${figure.dataset.name}. Arrow keys turn it.`);
    const bar = make("div", { className: "model-bar" });
    const panel = make("div", { className: "model" }, canvas, bar);
    figure.querySelector(".sheet-slot").after(panel);
    figure.classList.add("is-model");
    const viewer = (panel.viewer = new Viewer(canvas, data));

    const views = Object.entries({ ...VIEWS, Axonometric: data.view || VIEWS.Axonometric }).map(([name, [az, el]]) => {
      const b = make("button", { type: "button", textContent: name });
      b.onclick = () => { viewer.az = az; viewer.el = el; sync(); };
      b.at = [az, el];
      return b;
    });
    const row = make("div", { className: "model-row" }, ...views);
    if (data.cut) {
      const b = make("button", { type: "button", textContent: "Cut open" });
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        viewer.cutting = !viewer.cutting;
        b.setAttribute("aria-pressed", viewer.cutting);
        if (viewer.cutting) { // face the cut
          viewer.az = Math.atan2(data.cut[0], -data.cut[1]) * 180 / Math.PI;
          viewer.el = 10;
        }
        sync();
      };
      row.append(b);
    }
    for (const [sign, name, k] of [["−", "Zoom out", 1 / 1.3], ["+", "Zoom in", 1.3]]) {
      const b = make("button", { type: "button", textContent: sign, className: "model-zoom" });
      b.setAttribute("aria-label", name);
      b.onclick = () => { viewer.zoom = Math.min(8, Math.max(0.6, viewer.zoom * k)); sync(); };
      row.append(b);
    }
    const slider = (label, max, step, value, show, set) => {
      const out = make("output");
      const input = make("input", { type: "range", min: 0, max, step, value });
      const go = () => { set(+input.value); out.textContent = show(input.value); };
      input.oninput = () => { go(); viewer.draw(); };
      go();
      const line = make("label", {}, make("span", { textContent: label }), input, out);
      line.show = (v) => { input.value = v; out.textContent = show(v); };
      return line;
    };
    const dayLine = slider("Date", 364, 1, viewer.day, date, (v) => (viewer.day = v));
    const hourLine = slider("Hour", 23.98, 0.02, viewer.hour, clock, (v) => (viewer.hour = v));
    bar.append(row, dayLine, hourLine);
    if (data.turns) {
      const run = make("button", { type: "button", textContent: "Run the clock" });
      run.setAttribute("aria-pressed", "false");
      let last = 0;
      const tick = (t) => {
        if (run.getAttribute("aria-pressed") !== "true" || !canvas.isConnected) return;
        viewer.hour += last ? Math.min(t - last, 60) / 900 : 0;
        last = t;
        if (viewer.hour >= 24) { viewer.hour -= 24; viewer.day = (viewer.day + 1) % 365; dayLine.show(viewer.day); }
        hourLine.show(viewer.hour);
        viewer.draw();
        requestAnimationFrame(tick);
      };
      run.onclick = () => {
        const on = run.getAttribute("aria-pressed") !== "true";
        run.setAttribute("aria-pressed", on);
        last = 0;
        if (on) requestAnimationFrame(tick);
      };
      row.append(run);
    }

    const sync = () => {
      for (const b of views)
        b.setAttribute("aria-pressed", Math.abs(b.at[0] - viewer.az) < 0.5 && Math.abs(b.at[1] - viewer.el) < 0.5);
      viewer.draw();
    };
    let drag = null;
    canvas.onpointerdown = (e) => { drag = [e.clientX, e.clientY, viewer.az, viewer.el]; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = (e) => {
      if (!drag) return;
      viewer.az = drag[2] - (e.clientX - drag[0]) * 0.4;
      viewer.el = Math.min(90, Math.max(0, drag[3] + (e.clientY - drag[1]) * 0.4));
      sync();
    };
    canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
    canvas.onkeydown = (e) => {
      const d = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
      if (!d) return;
      e.preventDefault();
      viewer.az += d[0];
      viewer.el = Math.min(90, Math.max(0, viewer.el + d[1]));
      sync();
    };
    new ResizeObserver(() => viewer.draw()).observe(canvas);
    new MutationObserver(() => viewer.recolor()).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
    sync();
    return panel;
  }

  const start = () => {
    if (!window.WebGL2RenderingContext) return;
    document.querySelectorAll("figure[data-model]").forEach(mount);
  };
  // Material swaps pages without a reload and announces each one here.
  if (window.document$) window.document$.subscribe(start);
  else if (document.readyState !== "loading") start();
  else document.addEventListener("DOMContentLoaded", start);
})();
