/**
 * Post-processing chain for the campus map.
 * Full tier: SSAO, SSR, motion blur, god rays, bloom, grade, ACES.
 * Phone tier: AO-lite, bloom, grade, ACES.
 * With Cinematic off only the tone map runs. UI stays in the DOM.
 */

export const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

const DEPTH = `
uniform sampler2D tDepth;
uniform vec2 uNF;
uniform vec2 uTan;
float linZ(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
vec3 vpos(vec2 uv){ float z = linZ(texture(tDepth, uv).r); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
vec3 vnorm(vec2 uv, vec3 p, vec2 t){
  vec3 r = vpos(uv + vec2(t.x, 0.0)) - p, l = p - vpos(uv - vec2(t.x, 0.0));
  vec3 u = vpos(uv + vec2(0.0, t.y)) - p, d = p - vpos(uv - vec2(0.0, t.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l;
  vec3 dy = abs(u.z) < abs(d.z) ? u : d;
  return normalize(cross(dx, dy));
}`;

const AO_FS = HEAD + DEPTH + `
uniform vec2 uTexel;
uniform int uN;
void main(){
  float d = texture(tDepth, vUv).r;
  if (d >= 1.0) { o = vec4(1.0); return; }
  vec3 p = vpos(vUv);
  vec3 n = vnorm(vUv, p, uTexel);
  float z = -p.z;
  float R = clamp(z * 0.035, 1.2, 9.0);
  vec2 rad = R / (z * uTan) * 0.5;
  float a0 = ign(gl_FragCoord.xy) * 6.2831;
  float occ = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= uN) break;
    float f = (float(i) + 0.5) / float(uN);
    float a = a0 + float(i) * 2.39996;
    vec3 v = vpos(vUv + vec2(cos(a), sin(a)) * rad * f) - p;
    float l = length(v);
    occ += max(dot(v / max(l, 1e-4), n) - 0.2, 0.0) * (1.0 - smoothstep(R * 0.5, R * 1.6, l));
  }
  float ao = clamp(1.0 - occ / float(uN) * 2.2, 0.0, 1.0);
  o = vec4(ao, ao, ao, 1.0);
}`;

const SSR_FS = HEAD + DEPTH + `
uniform sampler2D tCol;
uniform sampler2D tAux;
uniform vec2 uTexel;
uniform float uTime;
vec2 proj(vec3 p){ return p.xy / (-p.z * uTan) * 0.5 + 0.5; }
void main(){
  o = vec4(0.0);
  float refl = texture(tAux, vUv).b;
  if (refl < 0.02) return;
  vec3 p = vpos(vUv);
  vec3 n = vnorm(vUv, p, uTexel);
  vec3 v = normalize(p);
  float ripple = refl > 0.85 ? 0.012 : 0.006;
  n = normalize(n + ripple * vec3(sin(p.x * 1.7 + uTime * 1.3), 0.0, cos(p.z * 2.1 + uTime)));
  vec3 r = reflect(v, n);
  float z = -p.z;
  float st = max(0.25, z * 0.012);
  vec3 q = p + n * (0.1 + z * 0.004) + r * st * ign(gl_FragCoord.xy);
  for (int i = 0; i < 40; i++) {
    q += r * st;
    if (q.z > -uNF.x) break;
    vec2 uv = proj(q);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float d = texture(tDepth, uv).r;
    float dz = -q.z - linZ(d);
    if (dz > 0.0 && dz < st * 2.5 + 0.5 && d < 1.0) {
      vec2 e = smoothstep(0.0, 0.12, uv) * smoothstep(0.0, 0.12, 1.0 - uv);
      float fres = 0.08 + 0.92 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
      float w = e.x * e.y * (1.0 - float(i) / 40.0) * min(1.0, fres * 1.6 + 0.1) * min(refl * 1.2, 1.0);
      o = vec4(texture(tCol, uv).rgb, w);
      return;
    }
    st *= 1.09;
  }
}`;

const COMP_FS = HEAD + `
uniform sampler2D tCol, tAux, tAO, tSSR, tDepth;
uniform mat4 uInvVP, uPrevVP;
uniform float uAO, uSSR, uMotion, uObjMotion;
uniform vec2 uAoTexel;
void main(){
  vec3 c = texture(tCol, vUv).rgb;
  if (uSSR > 0.5) { vec4 s = texture(tSSR, vUv); c = mix(c, s.rgb, s.a * 0.85); }
  vec4 aux = texture(tAux, vUv);
  if (uMotion > 0.0 || uObjMotion > 0.0) {
    float d = texture(tDepth, vUv).r;
    vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    vec4 pv = uPrevVP * vec4(w.xyz / w.w, 1.0);
    vec2 vel = (vUv - (pv.xy / max(pv.w, 1e-4) * 0.5 + 0.5)) * uMotion + aux.rg * uObjMotion;
    float l = length(vel);
    if (l > 0.02) vel *= 0.02 / l;
    if (l > 0.0008) {
      vec3 acc = c;
      float j = ign(gl_FragCoord.xy) - 0.5;
      for (int i = 0; i < 8; i++) acc += texture(tCol, vUv + vel * ((float(i) + j) / 7.0 - 0.5)).rgb;
      c = acc / 9.0;
    }
  }
  float ao = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 k = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0);
    ao += texture(tAO, vUv + k * uAoTexel).r;
  }
  c *= mix(1.0, 0.35 + 0.65 * ao * 0.25, uAO);
  o = vec4(c, 1.0);
}`;

const BRIGHT_FS = HEAD + `
uniform sampler2D tCol;
uniform float uThresh;
uniform vec2 uTexel;
void main(){
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) c += clamp(texture(tCol, vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uTexel * 2.0).rgb, vec3(0.0), vec3(12.0));
  c *= 0.25;
  float l = lum(c);
  float k = clamp(l - uThresh + 0.5, 0.0, 1.0);
  k = max(k * k * 0.5, l - uThresh);
  o = vec4(c * k / max(l, 1e-4), 1.0);
}`;

const BLUR_FS = HEAD + `
uniform sampler2D tCol;
uniform vec2 uDir;
void main(){
  vec3 c = texture(tCol, vUv).rgb * 0.227027;
  c += (texture(tCol, vUv + uDir * 1.384615).rgb + texture(tCol, vUv - uDir * 1.384615).rgb) * 0.316216;
  c += (texture(tCol, vUv + uDir * 3.230769).rgb + texture(tCol, vUv - uDir * 3.230769).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

const RAY_FS = HEAD + `
uniform sampler2D tDepth;
uniform vec2 uSun;
uniform float uAspect;
void main(){
  vec2 delta = (uSun - vUv) / 40.0 * 0.9;
  vec2 uv = vUv + delta * ign(gl_FragCoord.xy);
  float acc = 0.0, w = 1.0;
  for (int i = 0; i < 40; i++) {
    uv += delta;
    vec2 q = clamp(uv, 0.001, 0.999);
    float sky = step(1.0, texture(tDepth, q).r);
    float r = length((uv - uSun) * vec2(uAspect, 1.0));
    acc += sky * exp(-r * 3.2) * w;
    w *= 0.965;
  }
  o = vec4(vec3(acc / 40.0), 1.0);
}`;

const GRADE_FS = HEAD + `
uniform sampler2D tCol, tBloom, tBloom2, tRays, tAux, tDepth;
uniform float uExp, uCine, uBloom, uRays, uDof, uTime, uWarm, uSat;
uniform vec3 uRayCol;
uniform vec2 uTexel, uNF;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float linZ(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = texture(tCol, vUv).rgb;
  if (uDof > 1.0) {
    float z = linZ(texture(tDepth, vUv).r);
    float coc = clamp((abs(z - uDof) / uDof - 0.6) * 0.8, 0.0, 1.0);
    if (coc > 0.02) {
      vec3 acc = c;
      for (int i = 0; i < 10; i++) {
        float a = float(i) * 2.39996;
        acc += texture(tCol, vUv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * uTexel * 5.0 * coc).rgb;
      }
      c = acc / 11.0;
    }
  }
  if (uCine > 0.5) {
    c += (texture(tBloom, vUv).rgb * 0.5 + texture(tBloom2, vUv).rgb * 0.8) * uBloom;
    c += texture(tRays, vUv).r * uRayCol * uRays;
  }
  c *= uExp;
  if (uCine > 0.5) {
    float l = lum(c);
    vec3 tint = mix(vec3(0.92, 0.99, 1.12), vec3(1.08, 1.01, 0.90), smoothstep(0.04, 0.6, l));
    c *= mix(vec3(1.0), tint, 0.6 + 0.6 * uWarm);
    vec2 v = (vUv - 0.5) * vec2(1.0, 0.85);
    c *= mix(1.0, 0.72, smoothstep(0.3, 0.75, length(v)));
  }
  c = aces(c);
  float l = lum(c);
  c = max(mix(vec3(l), c, uSat), 0.0);
  // Selection outline from the mask in the aux alpha. Ignore edges where this
  // pixel is clearly closer than the selected surface (trees/props in front).
  float m = texture(tAux, vUv).a;
  if (m < 0.5) {
    float e = 0.0;
    float z0 = linZ(texture(tDepth, vUv).r);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398;
      vec2 uvn = vUv + vec2(cos(a), sin(a)) * uTexel * 2.5;
      float s = texture(tAux, uvn).a;
      if (s < 0.5) continue;
      float z1 = linZ(texture(tDepth, uvn).r);
      if (z0 + 1.5 < z1) continue;
      e = max(e, s);
    }
    c = mix(c, vec3(1.0, 0.62, 0.12), e * 0.95);
  }
  c = pow(c, vec3(1.0 / 2.2));
  if (uCine > 0.5) c += (hash(gl_FragCoord.xy + fract(uTime) * 311.0) - 0.5) * 0.022;
  o = vec4(c, 1.0);
}`;

export function makeProgram(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const cache = new Map();
  const loc = (n) => {
    if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
    return cache.get(n);
  };
  return {
    use() { gl.useProgram(p); return this; },
    f(n, v) { gl.uniform1f(loc(n), v); return this; },
    i(n, v) { gl.uniform1i(loc(n), v); return this; },
    v2(n, a, b) { gl.uniform2f(loc(n), a, b); return this; },
    v3(n, v) { gl.uniform3fv(loc(n), v); return this; },
    v4(n, v) { gl.uniform4fv(loc(n), v); return this; },
    m4(n, m) { gl.uniformMatrix4fv(loc(n), false, m); return this; },
    tex(n, unit, t, target = gl.TEXTURE_2D) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, t);
      gl.uniform1i(loc(n), unit);
      return this;
    },
  };
}

export function invert4(m) {
  const a = [];
  for (let r = 0; r < 4; r++) {
    a[r] = [];
    for (let c = 0; c < 4; c++) a[r][c] = m[c * 4 + r];
    for (let c = 0; c < 4; c++) a[r][4 + c] = r === c ? 1 : 0;
  }
  for (let i = 0; i < 4; i++) {
    let piv = i;
    for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[piv][i])) piv = r;
    if (Math.abs(a[piv][i]) < 1e-14) return null;
    const tmp = a[i];
    a[i] = a[piv];
    a[piv] = tmp;
    const d = a[i][i];
    for (let c = 0; c < 8; c++) a[i][c] /= d;
    for (let r = 0; r < 4; r++) {
      if (r === i) continue;
      const f = a[r][i];
      for (let c = 0; c < 8; c++) a[r][c] -= f * a[i][c];
    }
  }
  const inv = new Float32Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) inv[c * 4 + r] = a[r][4 + c];
  return inv;
}

/** Minimal RGBE loader. Returns float RGB and size. */
export async function loadHdr(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const bytes = new Uint8Array(buf);
  let p = 0;
  const line = () => {
    let s = "";
    while (p < bytes.length) {
      const c = bytes[p++];
      if (c === 10) break;
      s += String.fromCharCode(c);
    }
    return s;
  };
  let w = 0, h = 0;
  for (let i = 0; i < 40; i++) {
    const s = line();
    const m = /-Y\s+(\d+)\s+\+X\s+(\d+)/.exec(s);
    if (m) {
      h = Number(m[1]);
      w = Number(m[2]);
      break;
    }
  }
  if (!w || !h) throw new Error("bad hdr " + url);
  const rgb = new Float32Array(w * h * 3);
  const scan = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    if (bytes[p] === 2 && bytes[p + 1] === 2) {
      p += 4;
      for (let ch = 0; ch < 4; ch++) {
        let x = 0;
        while (x < w) {
          const count = bytes[p++];
          if (count > 128) {
            const val = bytes[p++];
            for (let k = 0; k < count - 128; k++) scan[(x++) * 4 + ch] = val;
          } else {
            for (let k = 0; k < count; k++) scan[(x++) * 4 + ch] = bytes[p++];
          }
        }
      }
    } else {
      for (let x = 0; x < w; x++) {
        scan[x * 4] = bytes[p++];
        scan[x * 4 + 1] = bytes[p++];
        scan[x * 4 + 2] = bytes[p++];
        scan[x * 4 + 3] = bytes[p++];
      }
    }
    for (let x = 0; x < w; x++) {
      const e = scan[x * 4 + 3];
      const f = e ? Math.pow(2, e - 136) : 0;
      const i = (y * w + x) * 3;
      rgb[i] = scan[x * 4] * f;
      rgb[i + 1] = scan[x * 4 + 1] * f;
      rgb[i + 2] = scan[x * 4 + 2] * f;
    }
  }
  return { w, h, rgb };
}


function tex2d(gl, w, h, hdr, filter = gl.LINEAR) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function target(gl, w, h, hdr, scene = false) {
  w = Math.max(1, Math.floor(w));
  h = Math.max(1, Math.floor(h));
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const t = { fbo, w, h, tex: tex2d(gl, w, h, hdr), all: [] };
  t.all.push(t.tex);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  if (scene) {
    t.aux = tex2d(gl, w, h, hdr, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t.aux, 0);
    t.depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t.depth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    t.all.push(t.aux, t.depth);
  }
  return t;
}

export function createPost(gl, { full }) {
  const hdr = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  const vao = gl.createVertexArray();
  const P = {};
  for (const [k, fs] of Object.entries({ ao: AO_FS, ssr: SSR_FS, comp: COMP_FS, bright: BRIGHT_FS, blur: BLUR_FS, ray: RAY_FS, grade: GRADE_FS })) {
    P[k] = makeProgram(gl, QUAD_VS, fs);
  }
  const black = tex2d(gl, 1, 1, false);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let T = null;
  let prevVP = null;

  function pass(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : gl.drawingBufferWidth, t ? t.h : gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function blur(a, b, k = 1) {
    P.blur.use().tex("tCol", 0, a.tex).v2("uDir", k / a.w, 0);
    pass(b);
    P.blur.tex("tCol", 0, b.tex).v2("uDir", 0, k / a.h);
    pass(a);
  }

  return {
    hdr,
    begin(w, h) {
      if (!T || T.scene.w !== w || T.scene.h !== h) {
        if (T) for (const t of Object.values(T)) { gl.deleteFramebuffer(t.fbo); t.all.forEach((x) => gl.deleteTexture(x)); }
        T = {
          scene: target(gl, w, h, hdr, true),
          ao: target(gl, w / 2, h / 2, false),
          ssr: target(gl, full ? w / 2 : 1, full ? h / 2 : 1, hdr),
          comp: target(gl, w, h, hdr),
          b1: target(gl, w / 4, h / 4, hdr), b1t: target(gl, w / 4, h / 4, hdr),
          b2: target(gl, w / 12, h / 12, hdr), b2t: target(gl, w / 12, h / 12, hdr),
          rays: target(gl, w / 4, h / 4, hdr), rayst: target(gl, w / 4, h / 4, hdr),
        };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.scene.fbo);
      gl.viewport(0, 0, w, h);
    },
    end(o) {
      const S = T.scene;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      const depthU = (p) => p.tex("tDepth", 0, S.depth).v2("uNF", o.near, o.far).v2("uTan", o.tanX, o.tanY);
      let src = S.tex;
      let rays = 0;
      if (o.cine) {
        depthU(P.ao.use()).v2("uTexel", 1 / S.w, 1 / S.h).i("uN", full ? 14 : 6);
        pass(T.ao);
        if (full) {
          depthU(P.ssr.use()).tex("tCol", 1, S.tex).tex("tAux", 2, S.aux).v2("uTexel", 1 / S.w, 1 / S.h).f("uTime", o.time);
          pass(T.ssr);
        }
        const motion = full && prevVP ? o.motion : 0;
        P.comp.use().tex("tCol", 0, S.tex).tex("tAux", 1, S.aux).tex("tAO", 2, T.ao.tex).tex("tSSR", 3, T.ssr.tex)
          .tex("tDepth", 4, S.depth).m4("uInvVP", o.invVP).m4("uPrevVP", prevVP || o.vp)
          .f("uAO", 1).f("uSSR", full ? 1 : 0).f("uMotion", motion).f("uObjMotion", full ? o.objMotion : 0)
          .v2("uAoTexel", 1 / T.ao.w, 1 / T.ao.h);
        pass(T.comp);
        src = T.comp.tex;
        P.bright.use().tex("tCol", 0, src).f("uThresh", o.bloomThresh / o.exposure).v2("uTexel", 1 / S.w, 1 / S.h);
        pass(T.b1);
        blur(T.b1, T.b1t);
        P.blur.use().tex("tCol", 0, T.b1.tex).v2("uDir", 1.5 / T.b1.w, 1.5 / T.b1.h);
        pass(T.b2);
        blur(T.b2, T.b2t, 1.5);
        if (full && o.rays > 0.01) {
          rays = o.rays;
          P.ray.use().tex("tDepth", 0, S.depth).v2("uSun", o.sunUv[0], o.sunUv[1]).f("uAspect", S.w / S.h);
          pass(T.rays);
          blur(T.rays, T.rayst);
        }
      }
      prevVP = o.vp;
      P.grade.use().tex("tCol", 0, src).tex("tBloom", 1, o.cine ? T.b1.tex : black).tex("tBloom2", 2, o.cine ? T.b2.tex : black)
        .tex("tRays", 3, rays ? T.rays.tex : black).tex("tAux", 4, S.aux).tex("tDepth", 5, S.depth)
        .f("uExp", o.exposure).f("uCine", o.cine ? 1 : 0).f("uBloom", 0.35).f("uRays", rays).v3("uRayCol", o.rayCol)
        .f("uDof", o.cine && full ? o.dof : 0).f("uTime", o.time).f("uWarm", o.warm).f("uSat", o.sat)
        .v2("uTexel", 1 / S.w, 1 / S.h).v2("uNF", o.near, o.far);
      pass(null);
      gl.bindVertexArray(null);
    },
  };
}
