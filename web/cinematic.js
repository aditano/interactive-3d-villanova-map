/**
 * Cinematic post chain for the campus map.
 * Desktop: AO, soft composite, bloom, god rays, optional motion blur, ACES grade.
 * Phone: grade, bloom, AO-lite. UI stays in the DOM and is never blurred.
 */

const QUAD_VS = `#version 300 es
precision highp float;
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 v_uv;
void main(){
  vec2 p = P[gl_VertexID];
  v_uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const COPY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 outColor;
void main(){ outColor = texture(u_tex, v_uv); }`;

const AO_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_depth;
uniform vec2 u_texel;
uniform float u_radius;
uniform float u_samples;
out vec4 outColor;
float dz(vec2 uv){ return texture(u_depth, uv).r; }
void main(){
  float z = dz(v_uv);
  if (z > 0.999) { outColor = vec4(1.0); return; }
  float occ = 0.0;
  float n = max(u_samples, 4.0);
  for (int i = 0; i < 12; i++) {
    if (float(i) >= n) break;
    float a = float(i) * 2.399963;
    float r = (float(i) + 0.5) / n;
    vec2 o = vec2(cos(a), sin(a)) * u_texel * u_radius * (0.35 + r);
    float sz = dz(v_uv + o);
    float diff = z - sz;
    occ += smoothstep(0.0004, 0.004, diff) * (1.0 - smoothstep(0.01, 0.04, diff));
  }
  float ao = 1.0 - occ / n * 0.85;
  outColor = vec4(vec3(ao), 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_dir;
out vec4 outColor;
void main(){
  vec3 c = texture(u_tex, v_uv).rgb * 0.227027;
  c += texture(u_tex, v_uv + u_dir * 1.384615).rgb * 0.316216;
  c += texture(u_tex, v_uv - u_dir * 1.384615).rgb * 0.316216;
  c += texture(u_tex, v_uv + u_dir * 3.230769).rgb * 0.070270;
  c += texture(u_tex, v_uv - u_dir * 3.230769).rgb * 0.070270;
  outColor = vec4(c, 1.0);
}`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_thresh;
out vec4 outColor;
void main(){
  vec3 c = texture(u_tex, v_uv).rgb;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  outColor = vec4(c * smoothstep(u_thresh, u_thresh + 0.6, l), 1.0);
}`;

const RAY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_depth;
uniform vec2 u_sun;
uniform float u_strength;
out vec4 outColor;
void main(){
  // Scene depth sits just under 1.0. A 0.995 sky test treated distant roofs
  // and trees as sky, so the shafts washed the frame instead of breaking.
  const float SKY = 0.9992;
  vec2 uv = v_uv;
  vec2 delta = (u_sun - uv) / 48.0;
  vec3 acc = vec3(0.0);
  float decay = 1.0;
  float gaps = 0.0;
  float prevSky = texture(u_depth, v_uv).r > SKY ? 1.0 : 0.0;
  for (int i = 0; i < 48; i++) {
    uv += delta;
    float sky = step(SKY, texture(u_depth, uv).r);
    if (sky > 0.5 && prevSky < 0.5) gaps += decay;
    vec3 c = texture(u_tex, uv).rgb;
    float bright = sky * smoothstep(0.28, 1.1, dot(c, vec3(0.3, 0.59, 0.11)));
    acc += c * bright * decay;
    prevSky = sky;
    decay *= 0.955;
  }
  acc /= 48.0;
  float here = texture(u_depth, v_uv).r;
  float fall = pow(clamp(1.0 - length(v_uv - u_sun) * 0.95, 0.0, 1.0), 1.25);
  float mask = here > SKY ? 0.18 : 1.0;
  vec3 beam = (acc * 2.4 + vec3(1.05, 0.64, 0.28) * gaps * 0.08) * fall * mask;
  outColor = vec4(beam * u_strength, 1.0);
}`;

const MOTION_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_depth;
uniform sampler2D u_vel;
uniform mat4 u_invVp;
uniform mat4 u_prevVp;
uniform float u_amount;
out vec4 outColor;
void main(){
  float d = texture(u_depth, v_uv).r;
  vec4 clip = vec4(v_uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 world = u_invVp * clip;
  world /= max(world.w, 1e-5);
  vec4 prev = u_prevVp * world;
  prev /= max(prev.w, 1e-5);
  // Camera blur stays small so a normal orbit remains readable. Vehicle
  // velocity is separate and still blurs moving cars and buses.
  vec2 vel = (v_uv - (prev.xy * 0.5 + 0.5)) * min(u_amount, 1.0);
  vel += texture(u_vel, v_uv).rg * 1.15;
  vel = clamp(vel, vec2(-0.028), vec2(0.028));
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float t = float(i) / 5.0 - 0.5;
    c += texture(u_tex, v_uv + vel * t).rgb;
  }
  outColor = vec4(c / 6.0, 1.0);
}`;

const GRADE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_bloom;
uniform sampler2D u_ao;
uniform sampler2D u_rays;
uniform float u_bloomAmt;
uniform float u_rayAmt;
uniform float u_grain;
uniform float u_vignette;
uniform float u_time;
uniform float u_dof;
uniform float u_warm;
uniform vec2 u_texel;
out vec4 outColor;
vec3 aces(vec3 x){
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
float hash(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main(){
  vec3 col = texture(u_tex, v_uv).rgb;
  if (u_dof > 0.01) {
    vec2 o = u_texel * (1.5 + 4.0 * u_dof);
    vec3 blur = texture(u_tex, v_uv + vec2(o.x, 0.0)).rgb
      + texture(u_tex, v_uv - vec2(o.x, 0.0)).rgb
      + texture(u_tex, v_uv + vec2(0.0, o.y)).rgb
      + texture(u_tex, v_uv - vec2(0.0, o.y)).rgb;
    float edge = smoothstep(0.18, 0.48, abs(v_uv.y - 0.5));
    col = mix(col, blur * 0.25, edge * u_dof);
  }
  float ao = texture(u_ao, v_uv).r;
  col *= mix(0.84, 1.0, ao);
  col += texture(u_bloom, v_uv).rgb * u_bloomAmt;
  // Shafts stay additive and local. A large multiply turned the church frame cream.
  col += texture(u_rays, v_uv).rgb * u_rayAmt;
  // Cool shadows, warm highlights, then a filmic exposure before ACES.
  float l = dot(col, vec3(0.3, 0.59, 0.11));
  col *= mix(vec3(0.90, 0.94, 1.06), vec3(1.06, 1.01, 0.92), smoothstep(0.03, 0.32, l));
  col *= mix(vec3(1.0), vec3(1.03, 1.0, 0.96), clamp(u_warm, 0.0, 1.0) * 0.35);
  // A 0.16 pivot drove shadowed plazas to black. Keep contrast, hold the floor.
  col = (col - vec3(0.06)) * 1.08 + vec3(0.06);
  col += vec3(0.003, 0.003, 0.004);
  col = max(col, vec3(0.0));
  col = aces(col * 1.02);
  float vig = 1.0 - smoothstep(0.38, 0.98, length(v_uv - 0.5));
  col *= mix(1.0, vig, u_vignette);
  float g = hash(v_uv * vec2(1920.0, 1080.0) + u_time) - 0.5;
  col += g * u_grain;
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || "cinematic shader");
  }
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "cinematic link");
  }
  return p;
}

function makeTarget(gl, w, h, depth) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  let depthTex = null;
  if (depth) {
    depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const hdr = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, depthTex, velTex: null, w, h };
}

function attachVelocity(gl, target) {
  const velTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, velTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const hdr = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, target.w, target.h, 0, gl.RG, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, target.w, target.h, 0, gl.RG, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, velTex, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  target.velTex = velTex;
}

function invert4(m) {
  const a = [];
  for (let r = 0; r < 4; r++) {
    a[r] = [];
    for (let c = 0; c < 4; c++) a[r][c] = m[c * 4 + r];
    for (let c = 0; c < 4; c++) a[r][4 + c] = r === c ? 1 : 0;
  }
  for (let i = 0; i < 4; i++) {
    let piv = i;
    for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[piv][i])) piv = r;
    if (Math.abs(a[piv][i]) < 1e-8) return null;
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

function uploadHdr(gl, hdr) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const rgba = new Float32Array(hdr.w * hdr.h * 4);
  for (let i = 0, j = 0; i < hdr.rgb.length; i += 3, j += 4) {
    let r = hdr.rgb[i];
    let g = hdr.rgb[i + 1];
    let b = hdr.rgb[i + 2];
    // SwiftShader turns very bright HDRI sun texels cyan. Compress the disk on upload.
    const peak = Math.max(r, g, b);
    if (peak > 12) {
      const s = 12 / peak;
      r *= s;
      g *= s;
      b *= s;
    }
    rgba[j] = r;
    rgba[j + 1] = g;
    rgba[j + 2] = b;
    rgba[j + 3] = 1;
  }
  const ok = gl.getExtension("OES_texture_float_linear") || gl.getExtension("EXT_color_buffer_float");
  // Radiance rows start at the zenith. Flip so shader v=1 samples the sky above the horizon.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  if (ok) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, hdr.w, hdr.h, 0, gl.RGBA, gl.FLOAT, rgba);
  else {
    const bytes = new Uint8Array(hdr.w * hdr.h * 4);
    for (let i = 0, j = 0; i < hdr.rgb.length; i += 3, j += 4) {
      bytes[j] = Math.min(255, hdr.rgb[i] * 40);
      bytes[j + 1] = Math.min(255, hdr.rgb[i + 1] * 40);
      bytes[j + 2] = Math.min(255, hdr.rgb[i + 2] * 40);
      bytes[j + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, hdr.w, hdr.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  return tex;
}

export function createCinematic(gl, options = {}) {
  const phone = !!options.phone;
  const vao = gl.createVertexArray();
  const prog = {
    copy: program(gl, QUAD_VS, COPY_FS),
    ao: program(gl, QUAD_VS, AO_FS),
    blur: program(gl, QUAD_VS, BLUR_FS),
    bright: program(gl, QUAD_VS, BRIGHT_FS),
    ray: program(gl, QUAD_VS, RAY_FS),
    motion: program(gl, QUAD_VS, MOTION_FS),
    grade: program(gl, QUAD_VS, GRADE_FS),
  };
  let scene = null;
  let ao = null;
  let bloomA = null;
  let bloomB = null;
  let rays = null;
  let motion = null;
  let prevVp = null;
  const hdris = {};

  function resize(w, h) {
    if (scene && scene.w === w && scene.h === h) return;
    scene = makeTarget(gl, w, h, true);
    attachVelocity(gl, scene);
    const aw = Math.max(1, Math.floor(w * (phone ? 0.5 : 0.7)));
    const ah = Math.max(1, Math.floor(h * (phone ? 0.5 : 0.7)));
    ao = makeTarget(gl, aw, ah, false);
    bloomA = makeTarget(gl, Math.max(1, w >> 2), Math.max(1, h >> 2), false);
    bloomB = makeTarget(gl, Math.max(1, w >> 2), Math.max(1, h >> 2), false);
    rays = makeTarget(gl, Math.max(1, w >> 2), Math.max(1, h >> 2), false);
    motion = makeTarget(gl, w, h, false);
  }

  function blit(progObj, target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : gl.drawingBufferWidth, target ? target.h : gl.drawingBufferHeight);
    gl.useProgram(progObj);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function bindTex(progObj, name, tex, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(gl.getUniformLocation(progObj, name), unit);
  }

  return {
    phone,
    hdris,
    async loadSkies(base) {
      const names = ["dawn", "day", "golden", "night"];
      for (const name of names) {
        try {
          hdris[name] = uploadHdr(gl, await loadHdr(`${base}${name}_1k.hdr`));
        } catch (err) {
          console.warn("HDRI", name, err);
        }
      }
    },
    skyForPhase(phase) {
      if (phase === "night") return hdris.night || hdris.day;
      if (phase === "golden" || phase === "dawn" || phase === "dusk") return hdris.golden || hdris.dawn || hdris.day;
      return hdris.day || hdris.golden;
    },
    begin(w, h) {
      resize(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, w, h);
    },
    sceneTargets() {
      return scene;
    },
    end(opts) {
      const w = scene.w;
      const h = scene.h;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.useProgram(prog.ao);
      bindTex(prog.ao, "u_depth", scene.depthTex, 0);
      gl.uniform2f(gl.getUniformLocation(prog.ao, "u_texel"), 1 / w, 1 / h);
      gl.uniform1f(gl.getUniformLocation(prog.ao, "u_radius"), phone ? 2.2 : 3.4);
      gl.uniform1f(gl.getUniformLocation(prog.ao, "u_samples"), phone ? 6 : 12);
      blit(prog.ao, ao);

      let src = scene.tex;
      if (!phone && (opts.motion > 0.012 || opts.objectMotion) && prevVp && scene.velTex) {
        const inv = invert4(opts.vp);
        if (inv) {
          gl.useProgram(prog.motion);
          bindTex(prog.motion, "u_tex", src, 0);
          bindTex(prog.motion, "u_depth", scene.depthTex, 1);
          bindTex(prog.motion, "u_vel", scene.velTex, 2);
          gl.uniformMatrix4fv(gl.getUniformLocation(prog.motion, "u_invVp"), false, inv);
          gl.uniformMatrix4fv(gl.getUniformLocation(prog.motion, "u_prevVp"), false, prevVp);
          gl.uniform1f(gl.getUniformLocation(prog.motion, "u_amount"), Math.min(1, opts.motion || 0));
          blit(prog.motion, motion);
          src = motion.tex;
        }
      }
      prevVp = new Float32Array(opts.vp);

      gl.useProgram(prog.bright);
      bindTex(prog.bright, "u_tex", src, 0);
      gl.uniform1f(gl.getUniformLocation(prog.bright, "u_thresh"), opts.warm > 0.5 ? 1.85 : 1.05);
      blit(prog.bright, bloomA);
      gl.useProgram(prog.blur);
      bindTex(prog.blur, "u_tex", bloomA.tex, 0);
      gl.uniform2f(gl.getUniformLocation(prog.blur, "u_dir"), 1 / bloomA.w, 0);
      blit(prog.blur, bloomB);
      bindTex(prog.blur, "u_tex", bloomB.tex, 0);
      gl.uniform2f(gl.getUniformLocation(prog.blur, "u_dir"), 0, 1 / bloomA.h);
      blit(prog.blur, bloomA);

      if (!phone && opts.rays > 0.02) {
        gl.useProgram(prog.ray);
        bindTex(prog.ray, "u_tex", src, 0);
        bindTex(prog.ray, "u_depth", scene.depthTex, 1);
        gl.uniform2f(gl.getUniformLocation(prog.ray, "u_sun"), opts.sunUv[0], opts.sunUv[1]);
        gl.uniform1f(gl.getUniformLocation(prog.ray, "u_strength"), opts.rays);
        blit(prog.ray, rays);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, rays.fbo);
        gl.viewport(0, 0, rays.w, rays.h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }

      gl.useProgram(prog.grade);
      bindTex(prog.grade, "u_tex", src, 0);
      bindTex(prog.grade, "u_bloom", bloomA.tex, 1);
      bindTex(prog.grade, "u_ao", ao.tex, 2);
      bindTex(prog.grade, "u_rays", rays.tex, 3);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_bloomAmt"), phone ? 0.12 : (opts.warm > 0.5 ? 0.16 : 0.28));
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_rayAmt"), phone ? 0 : 1.15);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_grain"), 0.028);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_vignette"), 0.24);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_time"), opts.time || 0);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_dof"), opts.dof || 0);
      gl.uniform1f(gl.getUniformLocation(prog.grade, "u_warm"), opts.warm || 0);
      gl.uniform2f(gl.getUniformLocation(prog.grade, "u_texel"), 1 / w, 1 / h);
      blit(prog.grade, null);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
  };
}
