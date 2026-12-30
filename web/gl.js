/**
 * Minimal WebGL2 renderer for Blood-generated meshes.
 * Geometry comes from Blood; sun direction/elevation drive shading, sky, and shadows.
 */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec3 a_col;
layout(location=3) in float a_pick;
uniform mat4 u_vp;
uniform mat4 u_lightVp;
out vec3 v_col;
out vec3 v_nrm;
out vec3 v_pos;
out float v_pick;
out vec4 v_lightClip;
void main(){
  v_col = a_col;
  v_nrm = a_nrm;
  v_pos = a_pos;
  v_pick = a_pick;
  v_lightClip = u_lightVp * vec4(a_pos, 1.0);
  gl_Position = u_vp * vec4(a_pos, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec3 v_col;
in vec3 v_nrm;
in vec3 v_pos;
in float v_pick;
in vec4 v_lightClip;
uniform mediump float u_selected;
uniform mediump vec3 u_sun;
uniform mediump vec3 u_sunColor;
uniform mediump vec3 u_ambient;
uniform mediump float u_night;
uniform mediump float u_shadowStrength;
uniform sampler2D u_shadowMap;
out vec4 outColor;

float shadowFactor(vec3 n) {
  if (u_shadowStrength < 0.01) return 1.0;
  vec3 proj = v_lightClip.xyz / max(v_lightClip.w, 1e-5);
  vec2 uv = proj.xy * 0.5 + 0.5;
  float depth = proj.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || depth > 1.0) {
    return 1.0;
  }
  float bias = max(0.002, 0.005 * (1.0 - clamp(dot(n, normalize(u_sun)), 0.0, 1.0)));
  // Single tap — cheaper on phones / software GL than a 3×3 PCF kernel.
  float closest = texture(u_shadowMap, uv).r;
  float lit = depth - bias > closest ? 0.0 : 1.0;
  return mix(1.0, lit, u_shadowStrength);
}

void main(){
  vec3 n = normalize(v_nrm);
  vec3 L = normalize(u_sun);
  float ndl = clamp(dot(n, L), 0.0, 1.0);
  float sh = shadowFactor(n);
  vec3 col = v_col * (u_ambient + u_sunColor * ndl * sh);

  // Subtle night windows on vertical faces (hashed so they feel occupied, not random noise).
  float side = 1.0 - abs(n.y);
  if (u_night > 0.05 && side > 0.55) {
    float wx = fract(v_pos.x * 0.42 + v_pos.z * 0.17);
    float wy = fract(v_pos.y * 0.55);
    float cell = step(0.58, wx) * step(0.42, wy) * step(wy, 0.88);
    float hash = fract(sin(dot(floor(vec2(v_pos.x * 0.42, v_pos.y * 0.55)), vec2(12.9898, 78.233))) * 43758.5453);
    float on = step(0.35, hash) * cell;
    col += on * u_night * vec3(1.0, 0.82, 0.48) * 0.55;
  }

  if (u_selected > 0.5 && abs(v_pick - u_selected) < 0.1) {
    float hi = mix(0.55, 0.72, u_night);
    col = mix(col, vec3(1.0, 0.78, 0.28), hi);
  }

  // Soft contact grounding under walls.
  col *= mix(1.0, 0.9, side * 0.28);

  // Night floor visibility floor — never pitch black.
  col = max(col, vec3(0.06 + 0.04 * u_night));
  outColor = vec4(col, 1.0);
}`;

const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
uniform mat4 u_lightVp;
void main(){
  gl_Position = u_lightVp * vec4(a_pos, 1.0);
}`;

const DEPTH_FS = `#version 300 es
precision mediump float;
void main(){}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "shader compile failed");
  }
  return s;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "link failed");
  }
  return prog;
}

function ortho(left, right, bottom, top, near, far) {
  const lr = 1 / (left - right);
  const bt = 1 / (bottom - top);
  const nf = 1 / (near - far);
  return new Float32Array([
    -2 * lr, 0, 0, 0,
    0, -2 * bt, 0, 0,
    0, 0, 2 * nf, 0,
    (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1,
  ]);
}

function lookAt(eye, center, up) {
  let zx = eye[0] - center[0];
  let zy = eye[1] - center[1];
  let zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

function lightViewProj(sunDir) {
  const L = normalize3(sunDir);
  // Center on campus origin; cover main/south/west/Commons extents.
  const center = [80, 0, 40];
  const dist = 1400;
  const eye = [center[0] + L[0] * dist, center[1] + L[1] * dist, center[2] + L[2] * dist];
  const view = lookAt(eye, center, Math.abs(L[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0]);
  const proj = ortho(-950, 950, -950, 950, 100, 2800);
  return mul4(proj, view);
}

function normalize3(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Map solar elevation (deg) to sky / light palette. */
export function lightingFromElevation(elevDeg) {
  const e = elevDeg;
  // Full night only well below the horizon; dawn/dusk keep warm sky + soft sun.
  const night = smoothstep(0, -8, e); // 0 at horizon, 1 by −8°
  const day = smoothstep(4, 20, e);
  const golden = clamp01(1 - Math.abs(e - 6) / 10) * (1 - night) * (e > -2 ? 1 : 0.35);
  const dawnDusk = clamp01(1 - Math.abs(e - 1) / 7) * (1 - day);

  const skyDay = [0.62, 0.78, 0.92];
  const skyGolden = [0.95, 0.58, 0.32];
  const skyDawn = [0.72, 0.55, 0.62];
  const skyNight = [0.08, 0.11, 0.18];

  let sky = mix3(skyNight, skyDawn, smoothstep(-14, -1, e));
  sky = mix3(sky, skyGolden, Math.max(golden, dawnDusk * 0.55));
  sky = mix3(sky, skyDay, day);

  const sunDay = [1.0, 0.96, 0.88];
  const sunGolden = [1.0, 0.62, 0.28];
  const sunNight = [0.12, 0.16, 0.28];
  let sunColor = mix3(sunNight, sunGolden, smoothstep(-6, 3, e));
  sunColor = mix3(sunColor, sunDay, day);

  const ambDay = [0.48, 0.52, 0.58];
  const ambNight = [0.22, 0.26, 0.36];
  const ambGolden = [0.46, 0.36, 0.28];
  let ambient = mix3(ambNight, ambGolden, Math.max(golden, dawnDusk));
  ambient = mix3(ambient, ambDay, day);
  // Night readability floor.
  ambient = mix3(ambient, [0.28, 0.32, 0.42], night * 0.7);

  const sunStrength = clamp01(smoothstep(-2, 10, e));
  const shadowStrength = clamp01(smoothstep(0.5, 14, e)) * 0.72;

  // Window glow only once it's truly night.
  const windowNight = clamp01(smoothstep(-1, -6, e));

  return {
    sky,
    sunColor: sunColor.map((c) => c * (0.22 + 0.78 * sunStrength)),
    ambient,
    night: windowNight,
    dawnDusk,
    shadowStrength,
    phase: phaseName(e, windowNight, golden, day),
  };
}

function phaseName(e, night, golden, day) {
  if (night > 0.65) return "night";
  if (e < 4 && e > -4) return e >= 0 ? "dawn" : "dusk";
  if (golden > 0.45 && e < 14) return "golden";
  if (day > 0.5) return "day";
  return e >= 0 ? "day" : "night";
}

function mix3(a, b, t) {
  const u = clamp01(t);
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL2 required");

  // Cast shadows are too heavy for software GL (SwiftShader / LLVMpipe) used in
  // headless CI; keep directional shading but skip the shadow map there.
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const softwareGl = /swiftshader|llvmpipe|softpipe|software/i.test(gpuName);
  const shadowsEnabled = !softwareGl;

  const prog = linkProgram(gl, VS, FS);
  const depthProg = shadowsEnabled ? linkProgram(gl, DEPTH_VS, DEPTH_FS) : null;

  const uVp = gl.getUniformLocation(prog, "u_vp");
  const uSel = gl.getUniformLocation(prog, "u_selected");
  const uSun = gl.getUniformLocation(prog, "u_sun");
  const uSunColor = gl.getUniformLocation(prog, "u_sunColor");
  const uAmbient = gl.getUniformLocation(prog, "u_ambient");
  const uNight = gl.getUniformLocation(prog, "u_night");
  const uShadowStrength = gl.getUniformLocation(prog, "u_shadowStrength");
  const uLightVp = gl.getUniformLocation(prog, "u_lightVp");
  const uShadowMap = gl.getUniformLocation(prog, "u_shadowMap");
  const uDepthLightVp = depthProg ? gl.getUniformLocation(depthProg, "u_lightVp") : null;

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  let indexCount = 0;

  const routeVao = gl.createVertexArray();
  const routeVbo = gl.createBuffer();
  const routeIbo = gl.createBuffer();
  let routeIndexCount = 0;

  // Phone-friendly default; bump slightly on large canvases.
  let shadowSize = 384;
  let shadowTex = gl.createTexture();
  let shadowFbo = null;
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  if (shadowsEnabled) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowSize, shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  } else {
    // Dummy depth texel so the sampler uniform stays valid when shadows are off.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (shadowsEnabled) {
    shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  let lighting = lightingFromElevation(45);
  let sunDir = [0.45, 0.82, 0.35];
  let lightVp = lightViewProj(sunDir);
  let lastShadowKey = "";

  function ensureShadowSize(cssW) {
    if (!shadowsEnabled || !shadowTex) return;
    const want = cssW < 700 ? 256 : 512;
    if (want === shadowSize) return;
    shadowSize = want;
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowSize, shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    lastShadowKey = "";
  }

  function uploadMesh(targetVao, targetVbo, targetIbo, vertices, indices) {
    gl.bindVertexArray(targetVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, targetVbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, targetIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const stride = 40;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.bindVertexArray(null);
  }

  function renderShadow() {
    if (!shadowsEnabled || !shadowFbo || !depthProg || !indexCount || lighting.shadowStrength < 0.02) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.colorMask(false, false, false, false);
    // Reduce shadow acne / peter-panning.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.1, 2.0);
    gl.useProgram(depthProg);
    gl.uniformMatrix4fv(uDepthLightVp, false, lightVp);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  return {
    gl,
    resize(cssW, cssH, dpr) {
      const w = Math.max(1, Math.floor(cssW * dpr));
      const h = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ensureShadowSize(cssW);
      gl.viewport(0, 0, w, h);
    },
    setMesh(vertices, indices) {
      uploadMesh(vao, vbo, ibo, vertices, indices);
      indexCount = indices.length;
      lastShadowKey = "";
    },
    setRoute(vertices, indices) {
      uploadMesh(routeVao, routeVbo, routeIbo, vertices, indices);
      routeIndexCount = indices.length;
    },
    /**
     * @param {{ dir: number[], elevation: number }} sun
     *   dir toward sun in world space; elevation in degrees.
     */
    setSun(sun) {
      const elev = Number(sun.elevation) || 0;
      let d = normalize3(sun.dir || [0.45, 0.82, 0.35]);
      // Below the horizon the geometric sun would light undersides; lift to a soft
      // fill from the same azimuth so night stays readable without inverted shade.
      if (elev < 0 || d[1] < 0.08) {
        const azX = d[0];
        const azZ = d[2];
        const horiz = Math.hypot(azX, azZ) || 1;
        d = normalize3([azX / horiz * 0.55, 0.75, azZ / horiz * 0.55]);
      }
      sunDir = d;
      lighting = lightingFromElevation(elev);
      if (!shadowsEnabled) lighting.shadowStrength = 0;
      lightVp = lightViewProj(d);
      // Coarse key so live clock ticks do not rebuild the shadow map every second.
      const key = `${d[0].toFixed(2)}|${d[1].toFixed(2)}|${d[2].toFixed(2)}|${shadowSize}|${lighting.shadowStrength > 0.05 ? 1 : 0}`;
      if (key !== lastShadowKey) {
        if (lighting.shadowStrength >= 0.02) renderShadow();
        lastShadowKey = key;
      }
      return lighting;
    },
    draw(vp, selectedPick) {
      const sky = lighting.sky;
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(sky[0], sky[1], sky[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uVp, false, vp);
      gl.uniformMatrix4fv(uLightVp, false, lightVp);
      gl.uniform1f(uSel, selectedPick || 0);
      gl.uniform3f(uSun, sunDir[0], sunDir[1], sunDir[2]);
      gl.uniform3f(uSunColor, lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
      gl.uniform3f(uAmbient, lighting.ambient[0], lighting.ambient[1], lighting.ambient[2]);
      gl.uniform1f(uNight, lighting.night);
      gl.uniform1f(uShadowStrength, shadowsEnabled ? lighting.shadowStrength : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(uShadowMap, 0);

      if (indexCount) {
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
      }
      if (routeIndexCount) {
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(routeVao);
        gl.uniform1f(uSel, 0);
        // Boost route brightness at night so the path stays legible.
        const boost = 0.35 + 0.65 * (1 - lighting.night);
        gl.uniform3f(uAmbient, Math.max(lighting.ambient[0], 0.55 * boost + 0.35), Math.max(lighting.ambient[1], 0.45), 0.2);
        gl.uniform3f(uSunColor, 1.0, 0.85, 0.35);
        gl.uniform1f(uShadowStrength, 0);
        gl.drawElements(gl.TRIANGLES, routeIndexCount, gl.UNSIGNED_INT, 0);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.bindVertexArray(null);
      return lighting;
    },
  };
}
