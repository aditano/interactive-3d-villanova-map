/**
 * WebGL2 renderer for Blood meshes — textured 3D style with TOD lighting.
 * Vertex layout (10 floats): pos3, nrm3, u/v/mat3, pick1.
 * mat >= 0 → textured material; mat < -1 → solid color (u,v,-(mat+1)).
 */
import { createCinematic } from "./cinematic.js";
import { sampleTerrain } from "./terrain.js";
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec3 a_uvm; // u, v, mat
layout(location=3) in float a_pick;
uniform mat4 u_vp;
uniform mat4 u_lightVp;
out vec3 v_uvm;
out vec3 v_nrm;
out vec3 v_pos;
out float v_pick;
out vec4 v_lightClip;
void main(){
  v_uvm = a_uvm;
  v_nrm = a_nrm;
  v_pos = a_pos;
  v_pick = a_pick;
  v_lightClip = u_lightVp * vec4(a_pos, 1.0);
  gl_Position = u_vp * vec4(a_pos, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec3 v_uvm;
in vec3 v_nrm;
in vec3 v_pos;
in float v_pick;
in vec4 v_lightClip;
uniform mediump float u_selected;
uniform mediump vec3 u_sun;
uniform mediump vec3 u_sunColor;
uniform mediump vec3 u_ambient;
uniform mediump vec3 u_haze;
uniform mediump vec3 u_cam;
uniform mediump float u_night;
uniform mediump float u_shadowStrength;
uniform mediump float u_fog;
uniform mediump float u_quality;
uniform sampler2D u_shadowMap;
uniform sampler2D u_ground;
uniform sampler2D u_stone;
uniform sampler2D u_brick;
uniform sampler2D u_slate;
uniform sampler2D u_grass;
uniform sampler2D u_concrete;
uniform sampler2D u_asphalt;
uniform mediump float u_cine;
uniform mediump float u_wet;
uniform mediump float u_ssr;
uniform sampler2D u_hdri;
uniform sampler2D u_hdriB;
uniform mediump float u_hdriMix;
uniform mediump float u_skyRot;
uniform mediump float u_golden;
uniform sampler2D u_prevColor;
uniform sampler2D u_prevDepth;
uniform highp mat4 u_vp;
uniform mediump vec2 u_view;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outVel;

float hash21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
}
vec3 toLin(vec3 c){ return pow(max(c, vec3(0.0)), vec3(2.2)); }
float lum(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
float relDetail(sampler2D t, vec2 uv){
  float l = lum(texture(t, uv).rgb);
  return (l / max(lum(texture(t, vec2(0.5)).rgb), 0.02)) - 1.0;
}
float boxMask(vec2 p, vec2 a, vec2 b, float aa){
  vec2 s = smoothstep(a - aa, a + aa, p) * (1.0 - smoothstep(b - aa, b + aa, p));
  return s.x * s.y;
}
float shadowFactor(vec3 n) {
  if (u_shadowStrength < 0.01) return 1.0;
  vec3 proj = v_lightClip.xyz / max(v_lightClip.w, 1e-5);
  vec2 uv = proj.xy * 0.5 + 0.5;
  float depth = proj.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || depth > 1.0) {
    return 1.0;
  }
  float bias = max(0.0015, 0.004 * (1.0 - clamp(dot(n, normalize(u_sun)), 0.0, 1.0)));
  if (u_cine < 0.5) {
    float closest = texture(u_shadowMap, uv).r;
    float lit = depth - bias > closest ? 0.0 : 1.0;
    return mix(1.0, lit, u_shadowStrength);
  }
  // PCSS: penumbra grows with distance from the caster.
  float blocker = 0.0;
  float blockers = 0.0;
  float search = 0.007;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.399963;
    vec2 o = vec2(cos(a), sin(a)) * search * (0.45 + float(i) * 0.1);
    float s = texture(u_shadowMap, uv + o).r;
    if (depth - bias > s) { blocker += s; blockers += 1.0; }
  }
  if (blockers < 0.5) return 1.0;
  blocker /= blockers;
  float penumbra = clamp((depth - blocker) * 46.0, 1.1, 7.5);
  float lit = 0.0;
  float radius = penumbra / float(textureSize(u_shadowMap, 0).x) * 3.2;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.399963;
    float r = sqrt((float(i) + 0.5) / 12.0);
    vec2 o = vec2(cos(a), sin(a)) * radius * r;
    float s = texture(u_shadowMap, uv + o).r;
    lit += depth - bias > s ? 0.0 : 1.0;
  }
  return mix(1.0, lit / 12.0, u_shadowStrength);
}
vec3 exposeHdri(vec3 hdr) {
  // Golden HDRI horizons sit near 3–4; the solar disk is tens of thousands.
  // Compress the glow so the sun blooms without washing the sky to white.
  hdr *= 0.48;
  float peak = max(hdr.r, max(hdr.g, hdr.b));
  float knee = 1.05;
  if (peak > knee) {
    float rolled = knee + (1.0 - exp(-(peak - knee) * 0.42)) * 1.35;
    hdr *= rolled / peak;
  }
  return hdr;
}
vec3 sampleHdri(vec3 dir) {
  vec3 d = normalize(dir);
  vec2 uv = vec2(fract(atan(d.z, d.x) * 0.1591549 + 0.5 + u_skyRot), asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5);
  vec3 a = texture(u_hdri, uv).rgb;
  vec3 b = texture(u_hdriB, uv).rgb;
  return exposeHdri(mix(a, b, clamp(u_hdriMix, 0.0, 1.0)));
}
vec3 bumpNormal(vec3 n, vec3 p, float h, float scale) {
  vec3 dp1 = dFdx(p);
  vec3 dp2 = dFdy(p);
  float dh1 = dFdx(h);
  float dh2 = dFdy(h);
  vec3 r1 = cross(dp2, n);
  vec3 r2 = cross(n, dp1);
  float det = dot(dp1, r1);
  vec3 grad = sign(det) * (dh1 * r1 + dh2 * r2);
  return normalize(abs(det) * n - grad * scale);
}
float materialRough(int m, vec3 p) {
  if (m == 0 || m == 14) return 0.92;
  if (m == 12) return 0.06;
  if (m == 10) return 0.05;
  if (m == 7) {
    float puddle = smoothstep(0.42, 0.72, vnoise(p.xz * 0.085) * 0.65 + vnoise(p.xz * 0.31) * 0.35);
    return mix(0.62, mix(0.55, 0.08, puddle), u_wet);
  }
  if (m == 8 || m == 4 || m == 9) return mix(0.78, 0.28, u_wet * 0.65);
  if (m == 5 || m == 6) return 0.7;
  return 0.82;
}
vec2 groundUv(vec3 p){
  // Matches bake: x -900..1100, z -1100..900 over 2000 m
  return vec2((p.x + 900.0) / 2000.0, 1.0 - (p.z + 1100.0) / 2000.0);
}
vec3 masonry(vec2 uv, vec3 base){
  float t = relDetail(u_stone, uv / 5.0);
  float row = floor(uv.y / 0.45);
  float col = floor(uv.x / 0.9 + hash21(vec2(row, 1.0)));
  float blk = hash21(vec2(col, row)) - 0.5;
  float mac = vnoise(uv * 0.25) - 0.5;
  return base * (1.0 + 0.22 * blk + 0.18 * mac + 0.28 * t);
}
vec3 sampleAlb(int m, vec2 uv, float Hh){
  vec3 stone = toLin(vec3(0.62, 0.59, 0.54));
  vec3 brick = toLin(vec3(0.58, 0.34, 0.28));
  vec3 stucco = toLin(vec3(0.86, 0.84, 0.80));
  // Church limestone: gray/beige Downingtown rubble (west-front refs).
  vec3 church = toLin(vec3(0.76, 0.73, 0.67));
  // Precast / ashlar trim — cream for Drosdick + church quoins.
  vec3 trim = toLin(vec3(0.90, 0.86, 0.78));
  vec3 gl = toLin(vec3(0.10, 0.13, 0.16));
  vec3 alb = stone;
  float glass = 0.0;
  if (m == 0) {
    alb = toLin(texture(u_grass, uv / 8.0).rgb) * vec3(0.85, 0.95, 0.75);
  } else if (m == 1) {
    // Multi-tone fieldstone (Drosdick) — cooler blue-grays + tan flecks.
    vec3 field = toLin(vec3(0.52, 0.51, 0.48));
    alb = masonry(uv, field);
    alb = mix(alb, toLin(vec3(0.40, 0.43, 0.46)), 0.22 * hash21(floor(uv * 1.7)));
    alb = mix(alb, toLin(vec3(0.58, 0.52, 0.44)), 0.14 * hash21(floor(uv * 0.9 + 3.1)));
  } else if (m == 2) {
    alb = brick * (1.0 + 0.4 * relDetail(u_brick, uv / 3.0) + 0.15 * (vnoise(uv * 0.3) - 0.5));
  } else if (m == 3) {
    alb = stucco * (0.97 + 0.06 * vnoise(uv * 0.5));
  } else if (m == 4) {
    alb = toLin(texture(u_concrete, uv / 10.0).rgb) * 0.95;
  } else if (m == 5) {
    // Darker blue-gray slate for church spires / roofs
    alb = toLin(texture(u_slate, uv / 3.2).rgb) * vec3(0.72, 0.74, 0.78);
  } else if (m == 6) {
    alb = toLin(vec3(0.56, 0.38, 0.30)) * (1.0 + 0.4 * relDetail(u_slate, uv / 4.0));
  } else if (m == 7) {
    alb = toLin(texture(u_asphalt, uv / 14.0).rgb) * (u_cine > 0.5 ? 1.28 : 0.9);
    if (u_cine > 0.5) alb *= mix(1.0, 0.62, u_wet);
  } else if (m == 8) {
    // Warm path / brick pavers near core via reddish tint
    float brickish = 1.0 - smoothstep(20.0, 80.0, length(v_pos.xz - vec2(40.0, -80.0)));
    alb = mix(toLin(texture(u_concrete, uv / 9.0).rgb) * vec3(1.05, 1.02, 0.95),
              toLin(vec3(0.55, 0.40, 0.34)) * (1.0 + 0.25 * relDetail(u_brick, uv / 5.0)),
              brickish * 0.85);
    if (u_cine > 0.5) alb *= 1.12;
  } else if (m == 9) {
    alb = toLin(texture(u_concrete, uv / 8.0).rgb) * vec3(1.08, 1.05, 0.98);
  } else if (m == 10) {
    alb = toLin(vec3(0.30, 0.42, 0.48));
  } else if (m == 11) {
    alb = masonry(uv, church);
    alb = mix(alb, toLin(vec3(0.64, 0.61, 0.56)), 0.16 * hash21(floor(uv * 1.3)));
  } else if (m == 12) {
    alb = gl; glass = 1.0;
  } else if (m == 13) {
    alb = toLin(vec3(0.55, 0.56, 0.58));
  } else if (m == 14) {
    vec2 gu = clamp(groundUv(v_pos), 0.0, 1.0);
    alb = toLin(texture(u_ground, gu).rgb);
    float det = relDetail(u_grass, v_pos.xz / 3.2) * 0.55 + relDetail(u_grass, v_pos.zx / 11.0) * 0.28;
    float gr = clamp((alb.g - alb.r) * 10.0, 0.0, 1.0);
    alb *= 1.0 + clamp(det, -0.5, 0.5) * 0.45 * gr;
    if (u_cine > 0.5) {
      float n1 = vnoise(v_pos.xz * 0.045);
      float n2 = vnoise(v_pos.xz * 0.16 + 17.0);
      float n3 = vnoise(v_pos.zx * 0.55);
      alb *= vec3(0.94 + 0.10 * n1, 0.96 + 0.12 * n2, 0.90 + 0.08 * n3);
      alb = mix(alb, alb * vec3(1.04, 1.01, 0.90), smoothstep(0.62, 0.88, n1) * gr * 0.45);
    }
  } else if (m == 15) {
    alb = trim;
  } else {
    alb = stone;
  }

  // Procedural windows on vertical wall materials
  bool wallish = (m <= 4 || m == 11 || m == 15) && abs(v_nrm.y) < 0.35;
  float L = max(v_uvm.x, 0.01);
  // For walls, UV.x is edge length at the far corner — approximate bay from world tangent length stored in u.
  // Use fragment UV: walls emit u along edge (0..edgeLen) and v = height.
  if (wallish && u_quality > 0.5) {
    float edgeLen = max(fwidth(v_uvm.x) * 64.0, abs(v_uvm.x) + abs(dFdx(v_uvm.x)) * 8.0);
    // Prefer stored u as meters along wall; use absolute u for bay index.
    float uu = v_uvm.x;
    float vv = v_uvm.y;
    float Hh2 = max(Hh, max(vv, 4.0));
    float bay = m == 11 ? 4.0 : 3.4;
    // Reconstruct approximate edge length from local neighborhood is hard; use world-space hash windows instead.
    float wx = fract(v_pos.x * 0.29 + v_pos.z * 0.17);
    float wy = fract(vv * 0.28);
    float cellX = step(0.18, wx) * step(wx, 0.55);
    float cellY = step(0.22, wy) * step(wy, 0.78);
    float cell = cellX * cellY * step(1.2, vv) * step(vv, Hh2 - 0.6);
    float hsh = hash21(floor(vec2(v_pos.x * 0.29 + v_pos.z * 0.17, vv * 0.28)));
    float on = step(0.28, hsh) * cell;
    vec3 gcol = gl * (0.7 + 0.5 * hsh);
    // Night: lit windows
    if (u_night > 0.05) {
      gcol = mix(gcol, toLin(vec3(1.0, 0.82, 0.48)), u_night * step(0.4, hsh));
    }
    alb = mix(alb, mix(gcol, trim * 0.85, 0.15), on);
    glass = max(glass, on * (1.0 - u_night * 0.3));
  } else if (wallish && u_quality <= 0.5) {
    // Phone tier: cheaper hashed windows
    float side = 1.0 - abs(v_nrm.y);
    float wx = fract(v_pos.x * 0.42 + v_pos.z * 0.17);
    float wy = fract(v_pos.y * 0.55);
    float cell = step(0.58, wx) * step(0.42, wy) * step(wy, 0.88) * side;
    float hash = hash21(floor(vec2(v_pos.x * 0.42, v_pos.y * 0.55)));
    float on = step(0.35, hash) * cell * step(1.0, v_pos.y);
    vec3 gcol = mix(gl, toLin(vec3(1.0, 0.82, 0.48)), u_night * step(0.4, hash));
    alb = mix(alb, gcol, on * (0.55 + 0.45 * u_night));
  }
  return alb;
}

void main(){
  vec3 n = normalize(v_nrm);
  float mat = v_uvm.z;
  int m = int(mat + 0.5);
  vec3 alb;
  if (mat < -0.5) {
    // Solid color path (routes / markers): u,v = r,g ; blue = -(mat+1)
    alb = toLin(vec3(v_uvm.x, v_uvm.y, clamp(-(mat + 1.0), 0.0, 1.0)));
  } else {
    alb = sampleAlb(m, v_uvm.xy, max(v_pos.y, v_uvm.y));
  }

  if (u_cine > 0.5 && mat > -0.5) {
    float h = lum(alb);
    if (m == 14 || m == 0) h = lum(texture(u_grass, v_pos.xz / 7.0).rgb) + vnoise(v_pos.xz * 0.35) * 0.15;
    else if (m == 7) h = lum(texture(u_asphalt, v_pos.xz / 12.0).rgb);
    else if (m == 2) h = lum(texture(u_brick, v_uvm.xy / 3.0).rgb);
    else if (m == 1 || m == 11) h = lum(texture(u_stone, v_uvm.xy / 5.0).rgb);
    else if (m == 5 || m == 6) h = lum(texture(u_slate, v_uvm.xy / 3.2).rgb);
    float bump = (m == 12 || m == 10) ? 0.06 : (m == 14 || m == 0 || m == 7 ? 0.55 : 0.16);
    n = bumpNormal(n, v_pos, h, bump);
  }

  vec3 L = normalize(u_sun);
  float ndl = clamp(dot(n, L), 0.0, 1.0);
  float sh = shadowFactor(n);
  if (u_cine > 0.5) sh = mix(0.76, 1.0, sh);
  float ao = mix(0.74, 1.0, smoothstep(0.0, 4.0, v_pos.y));
  if (abs(n.y) > 0.85) ao = 1.0;
  vec3 ambient = u_ambient;
  if (u_cine > 0.5) {
    ambient = mix(u_ambient, sampleHdri(n) * 0.28 + u_ambient * 0.72, 0.45);
    ambient *= mix(1.0, 1.12, u_golden);
  }
  float sunBoost = u_cine > 0.5 ? 1.28 : 1.0;
  vec3 col = alb * (ambient * ao * (u_cine > 0.5 ? 1.0 : 1.0) + u_sunColor * ndl * sh * sunBoost);
  if (u_cine > 0.5) {
    col *= mix(0.78, 1.08, ndl * sh);
    col = max(col, alb * (ambient * 1.12 + vec3(0.07, 0.062, 0.048)));
    // Golden sun is orange. Lawns should stay green under that light.
    if (m == 0 || m == 14) {
      col.g = max(col.g, col.r * 0.96);
      col.b = min(col.b, col.g * 0.72);
    }
  }

  vec3 V = normalize(u_cam - v_pos);
  // Soft specular on slate / glass
  if (mat > 4.5 && mat < 7.5) {
    vec3 H = normalize(V + L);
    float sp = pow(max(dot(n, H), 0.0), 48.0) * (1.0 - 0.5 * abs(n.y));
    col += u_sunColor * sp * sh * 0.35;
  }

  if (u_cine > 0.5 && mat > -0.5) {
    float rough = materialRough(m, v_pos);
    float ndv = clamp(dot(n, V), 0.0, 1.0);
    float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    vec3 R = reflect(-V, n);
    if (m == 10) {
      R.xz += vec2(sin(v_pos.x * 1.7 + v_pos.z), cos(v_pos.z * 1.4 - v_pos.x)) * 0.035;
      R = normalize(R);
    }
    vec3 env = sampleHdri(R);
    float gloss = (1.0 - rough);
    float refl = (m == 12 || m == 10) ? 0.72 : ((m == 7 || m == 8) ? 0.78 * u_wet : 0.0);
    col = mix(col, env * 0.92, fres * gloss * refl);
    vec3 H = normalize(V + L);
    float specPow = mix(12.0, 180.0, gloss);
    col += u_sunColor * pow(max(dot(n, H), 0.0), specPow) * gloss * sh * 0.65;

    if (u_ssr > 0.5 && gloss > 0.35) {
      vec3 rp = v_pos;
      vec3 rd = R;
      float hit = 0.0;
      vec2 hitUv = vec2(0.0);
      for (int i = 0; i < 10; i++) {
        rp += rd * (1.6 + float(i) * 1.8);
        vec4 clip = u_vp * vec4(rp, 1.0);
        if (clip.w <= 0.0) break;
        vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float sd = texture(u_prevDepth, uv).r;
        float rdpt = clip.z / clip.w * 0.5 + 0.5;
        if (rdpt > sd && rdpt - sd < 0.02) {
          hit = 1.0;
          hitUv = uv;
          break;
        }
      }
      if (hit > 0.5) {
        vec3 refl = texture(u_prevColor, hitUv).rgb;
        col = mix(col, refl, fres * gloss * 0.55);
      }
    }
  }

  if (u_selected > 0.5 && abs(v_pick - u_selected) < 0.1) {
    // Keep materials readable: a light warm lift, not a flat wash.
    col = mix(col, col * vec3(1.12, 1.05, 0.88) + vec3(0.05, 0.035, 0.01), 0.28);
  }

  // Distance haze / aerial perspective. Cinematic lighting is linear, so haze
  // colors are linearized and kept below the display white that washed the map.
  float dist = length(v_pos - u_cam);
  float fogStart = u_cine > 0.5 ? mix(280.0, 150.0, u_golden) : 380.0;
  float fogDen = u_cine > 0.5 ? mix(0.00042, 0.00085, u_golden) : 0.00085;
  float fogAmt = (1.0 - exp(-max(dist - fogStart, 0.0) * fogDen * u_fog));
  vec3 hazeLin = pow(max(u_haze, vec3(0.0)), vec3(2.2));
  vec3 haze = u_cine > 0.5 ? mix(hazeLin, vec3(0.42, 0.30, 0.18), 0.28 * u_golden) : u_haze;
  col = mix(col, haze, clamp(fogAmt, 0.0, u_cine > 0.5 ? 0.22 : 0.72));

  outVel = vec2(0.0);
  if (u_cine > 0.5) {
    outColor = vec4(max(col, vec3(0.0)), 1.0);
  } else {
    col = max(col, vec3(0.05 + 0.04 * u_night));
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    outColor = vec4(col, 1.0);
  }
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

const TREE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_inst;  // x, z, radius, height
layout(location=4) in float a_seed;
uniform mat4 u_vp;
uniform mat4 u_lightVp;
uniform sampler2D u_height;
uniform vec4 u_terrain; // minX, minZ, step, cols
out vec3 v_pos;
out vec3 v_nrm;
out vec2 v_uv;
out float v_seed;
out vec4 v_lightClip;
float terrainY(vec2 xz){
  if (u_terrain.z < 0.5) return 0.0;
  vec2 g = (xz - u_terrain.xy) / u_terrain.z;
  vec2 uv = (g + 0.5) / vec2(u_terrain.w, u_terrain.w * 0.0 + 126.0);
  return texture(u_height, uv).r;
}
void main(){
  float a = a_seed * 6.2831853;
  float c = cos(a); float s = sin(a);
  vec3 p = a_pos;
  p.xz = mat2(c, s, -s, c) * p.xz;
  vec3 n = a_nrm;
  n.xz = mat2(c, s, -s, c) * n.xz;
  float r = a_inst.z;
  float h = a_inst.w;
  float gy = terrainY(a_inst.xy);
  vec3 w = vec3(a_inst.x, gy + h - r * 0.95, a_inst.y) + p * vec3(r, r * 0.95, r);
  v_pos = w;
  v_nrm = n;
  v_uv = a_uv;
  v_seed = a_seed;
  v_lightClip = u_lightVp * vec4(w, 1.0);
  gl_Position = u_vp * vec4(w, 1.0);
}`;

const TREE_FS = `#version 300 es
precision mediump float;
in vec3 v_pos;
in vec3 v_nrm;
in vec2 v_uv;
in float v_seed;
in vec4 v_lightClip;
uniform mediump vec3 u_sun;
uniform mediump vec3 u_sunColor;
uniform mediump vec3 u_ambient;
uniform mediump vec3 u_haze;
uniform mediump vec3 u_cam;
uniform mediump float u_night;
uniform mediump float u_shadowStrength;
uniform mediump float u_fog;
uniform sampler2D u_shadowMap;
uniform sampler2D u_leaf;
uniform mediump float u_cine;
uniform mediump float u_golden;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outVel;
float hash21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float shadowFactor(vec3 n) {
  if (u_shadowStrength < 0.01) return 1.0;
  vec3 proj = v_lightClip.xyz / max(v_lightClip.w, 1e-5);
  vec2 uv = proj.xy * 0.5 + 0.5;
  float depth = proj.z * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || depth > 1.0) return 1.0;
  float bias = 0.003;
  float closest = texture(u_shadowMap, uv).r;
  float lit = depth - bias > closest ? 0.0 : 1.0;
  return mix(1.0, lit, u_shadowStrength * 0.85);
}
void main(){
  vec4 leaf = texture(u_leaf, v_uv);
  if (leaf.a < 0.18) discard;
  vec3 n = normalize(v_nrm);
  float ndl = clamp(dot(n, normalize(u_sun)), 0.0, 1.0);
  float sh = shadowFactor(n);
  vec3 base = mix(vec3(0.045, 0.08, 0.03), vec3(0.08, 0.13, 0.045), fract(v_seed * 17.3));
  base = mix(base, pow(max(leaf.rgb, vec3(0.0)), vec3(2.2)) * vec3(0.40, 0.58, 0.30), 0.92);
  // Night: darken canopy slightly so buildings stay readable
  base *= mix(1.0, 0.55, u_night);
  vec3 col = base * (u_ambient * 0.9 + u_sunColor * ndl * sh);
  if (u_cine > 0.5) {
    // Soft wrap keeps leaf texture. Translucency tints the leaf itself so
    // backlit crowns glow without turning into flat yellow cards.
    float wrap = mix(ndl, clamp(dot(n, normalize(u_sun)) * 0.5 + 0.5, 0.0, 1.0), 0.42);
    float back = pow(clamp(dot(normalize(u_cam - v_pos), -normalize(u_sun)), 0.0, 1.0), 1.45);
    // Golden sun is orange. Multiplying it straight into leaf albedo turns
    // sunlit crowns yellow, so foliage keeps a greener light.
    vec3 leafSun = mix(u_sunColor, u_sunColor * vec3(0.62, 1.18, 0.48), 0.72);
    col = base * (u_ambient * 0.78 + leafSun * wrap * sh * 0.62);
    float rim = pow(1.0 - clamp(abs(dot(n, normalize(u_cam - v_pos))), 0.0, 1.0), 1.6);
    float glow = back * (0.16 + rim * 0.28) * (0.28 + 0.42 * u_golden);
    col += base * vec3(0.55, 1.05, 0.32) * glow;
    // Keep leaf texture and a green canopy. A hard green floor turned
    // camera-facing crowns into flat poster cards.
    float leafL = dot(leaf.rgb, vec3(0.3, 0.59, 0.11));
    col *= 0.86 + 0.16 * leafL;
    col.g = max(col.g, col.r * 1.08);
    col.b = min(col.b, col.g * 0.62);
    col = min(col, base * (1.18 + 0.28 * u_golden * back) + vec3(0.012, 0.028, 0.006));
  }
  float dist = length(v_pos - u_cam);
  float fogStart = u_cine > 0.5 ? mix(240.0, 140.0, u_golden) : 380.0;
  float fogDen = u_cine > 0.5 ? mix(0.00055, 0.0009, u_golden) : 0.001;
  float fogAmt = (1.0 - exp(-max(dist - fogStart, 0.0) * fogDen * u_fog));
  vec3 hazeLin = pow(max(u_haze, vec3(0.0)), vec3(2.2));
  vec3 haze = u_cine > 0.5 ? mix(hazeLin, vec3(0.42, 0.30, 0.18), 0.28 * u_golden) : u_haze;
  col = mix(col, haze, clamp(fogAmt, 0.0, u_cine > 0.5 ? 0.20 : 0.78));
  outVel = vec2(0.0);
  if (u_cine > 0.5) outColor = vec4(max(col, vec3(0.0)), 1.0);
  else outColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
}`;

const TRUNK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_inst; // x,z,radius,height
uniform mat4 u_vp;
uniform sampler2D u_height;
uniform vec4 u_terrain;
out vec3 v_pos;
out float v_shade;
float terrainY(vec2 xz){
  if (u_terrain.z < 0.5) return 0.0;
  vec2 g = (xz - u_terrain.xy) / u_terrain.z;
  vec2 uv = (g + 0.5) / vec2(u_terrain.w, 126.0);
  return texture(u_height, uv).r;
}
void main(){
  float r = a_inst.z * 0.12;
  float h = a_inst.w * 0.55;
  float gy = terrainY(a_inst.xy);
  vec3 w = vec3(a_inst.x, gy, a_inst.y) + vec3(a_pos.x * r, a_pos.y * h, a_pos.z * r);
  v_pos = w;
  v_shade = 0.55 + 0.45 * a_pos.y;
  gl_Position = u_vp * vec4(w, 1.0);
}`;

const TRUNK_FS = `#version 300 es
precision mediump float;
in vec3 v_pos;
in float v_shade;
uniform mediump vec3 u_ambient;
uniform mediump vec3 u_sunColor;
uniform mediump float u_night;
uniform mediump float u_cine;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outVel;
void main(){
  vec3 col = vec3(0.28, 0.20, 0.12) * v_shade * (u_ambient + u_sunColor * 0.35);
  col *= mix(1.0, 0.6, u_night);
  outVel = vec2(0.0);
  if (u_cine > 0.5) outColor = vec4(max(col, vec3(0.0)), 1.0);
  else outColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
}`;

const ACTOR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_pose;  // x, y, z, yaw
layout(location=2) in vec3 a_scale;
layout(location=3) in vec3 a_color;
layout(location=4) in vec3 a_delta;
uniform mat4 u_vp;
uniform mat4 u_prevVp;
uniform sampler2D u_height;
uniform vec4 u_terrain;
out vec3 v_nrm;
out vec3 v_color;
out vec4 v_clip;
out vec4 v_prevClip;
float terrainY(vec2 xz){
  if (u_terrain.z < 0.5) return 0.0;
  vec2 g = (xz - u_terrain.xy) / u_terrain.z;
  vec2 g0 = floor(g);
  vec2 f = g - g0;
  float cols = u_terrain.w;
  ivec2 i0 = ivec2(clamp(g0, vec2(0.0), vec2(cols - 2.0, 124.0)));
  float h00 = texelFetch(u_height, i0, 0).r;
  float h10 = texelFetch(u_height, i0 + ivec2(1, 0), 0).r;
  float h01 = texelFetch(u_height, i0 + ivec2(0, 1), 0).r;
  float h11 = texelFetch(u_height, i0 + ivec2(1, 1), 0).r;
  float hx0 = mix(h00, h10, clamp(f.x, 0.0, 1.0));
  float hx1 = mix(h01, h11, clamp(f.x, 0.0, 1.0));
  return mix(hx0, hx1, clamp(f.y, 0.0, 1.0));
}
void main(){
  float c = cos(a_pose.w); float s = sin(a_pose.w);
  vec3 p = a_pos * a_scale;
  // Clear the road ribbon and the lawn noise so wheels and feet stay visible.
  float gy = terrainY(a_pose.xz) + 0.16;
  vec3 w = vec3(a_pose.x, a_pose.y + gy, a_pose.z) + vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  vec3 n = a_pos;
  v_nrm = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  v_color = a_color;
  v_clip = u_vp * vec4(w, 1.0);
  v_prevClip = u_prevVp * vec4(w - a_delta, 1.0);
  gl_Position = v_clip;
}`;

const ACTOR_FS = `#version 300 es
precision mediump float;
in vec3 v_nrm;
in vec3 v_color;
in vec4 v_clip;
in vec4 v_prevClip;
uniform mediump vec3 u_sun;
uniform mediump vec3 u_ambient;
uniform mediump float u_night;
uniform mediump float u_cine;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outVel;
void main(){
  float ndl = clamp(dot(normalize(v_nrm), normalize(u_sun)), 0.0, 1.0);
  vec3 col = v_color * (u_ambient + vec3(0.85, 0.8, 0.7) * ndl * 0.65);
  col *= mix(1.0, 0.72, u_night);
  vec2 cur = v_clip.xy / max(v_clip.w, 1e-4) * 0.5 + 0.5;
  vec2 prv = v_prevClip.xy / max(v_prevClip.w, 1e-4) * 0.5 + 0.5;
  outVel = cur - prv;
  if (u_cine > 0.5) outColor = vec4(max(col, vec3(0.0)), 1.0);
  else outColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
}`;

const SKY_VS = `#version 300 es
precision highp float;
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 v_uv;
void main(){
  vec2 p = P[gl_VertexID];
  v_uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.999, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform mat4 u_invVp;
uniform vec3 u_cam;
uniform sampler2D u_hdri;
uniform sampler2D u_hdriB;
uniform float u_hdriMix;
uniform float u_skyRot;
uniform vec3 u_sun;
uniform vec3 u_sunColor;
uniform vec3 u_fallback;
layout(location=0) out vec4 outColor;
layout(location=1) out vec2 outVel;
vec3 sampleHdri(vec3 dir){
  vec3 d = normalize(dir);
  vec2 uv = vec2(fract(atan(d.z, d.x) * 0.1591549 + 0.5 + u_skyRot), asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5);
  vec3 hdr = mix(texture(u_hdri, uv).rgb, texture(u_hdriB, uv).rgb, clamp(u_hdriMix, 0.0, 1.0));
  hdr *= 0.48;
  float peak = max(hdr.r, max(hdr.g, hdr.b));
  float knee = 1.05;
  if (peak > knee) {
    float rolled = knee + (1.0 - exp(-(peak - knee) * 0.42)) * 1.35;
    hdr *= rolled / peak;
  }
  return hdr;
}
void main(){
  vec4 clip = vec4(v_uv * 2.0 - 1.0, 1.0, 1.0);
  vec4 world = u_invVp * clip;
  vec3 dir = normalize(world.xyz / max(world.w, 1e-5) - u_cam);
  vec3 col = sampleHdri(dir);
  // Keep the HDRI sunset readable. A mild warm grade toward the sun, a cooler
  // zenith away from it, and a tight disk that can bloom without bleaching the sky.
  float low = 1.0 - smoothstep(0.02, 0.42, u_sun.y);
  float toward = pow(max(dot(dir, normalize(u_sun)), 0.0), 0.55);
  float horizon = pow(1.0 - clamp(dir.y, 0.0, 1.0), 1.35);
  float lum0 = dot(col, vec3(0.30, 0.59, 0.11));
  col = mix(vec3(lum0), col, 1.55);
  // HDRI sunset sits high after exposure. Bring it down so the horizon
  // stays orange instead of grading to cream, then add a tight sun disk.
  col *= mix(1.0, 0.20, low);
  col *= mix(vec3(1.0), vec3(1.72, 0.52, 0.18), low * (0.42 + 0.58 * toward) * (0.52 + 0.48 * horizon));
  col *= mix(vec3(1.0), vec3(0.78, 0.74, 0.92), low * (1.0 - toward) * 0.45);
  // Tight core plus a short halo so bloom reads as sun, not a flat yellow plate.
  float sunDot = max(dot(dir, normalize(u_sun)), 0.0);
  float sun = pow(sunDot, 1800.0);
  float halo = pow(sunDot, 220.0);
  col += vec3(1.7, 0.9, 0.30) * sun * 1.55;
  col += vec3(0.36, 0.16, 0.05) * halo * 0.28;
  col = min(col, vec3(4.5));
  if (dot(col, vec3(0.3, 0.5, 0.2)) < 0.001) col = u_fallback;
  outVel = vec2(0.0);
  outColor = vec4(col, 1.0);
}`;

const PART_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_col;
uniform mat4 u_vp;
uniform float u_size;
out vec3 v_col;
void main(){
  v_col = a_col;
  gl_Position = u_vp * vec4(a_pos, 1.0);
  // Keep motes a few pixels wide. A steep falloff turned nearby dust into blobs.
  gl_PointSize = clamp(u_size * (18.0 / max(gl_Position.w, 8.0)), 1.4, 4.5);
}`;

const PART_FS = `#version 300 es
precision mediump float;
in vec3 v_col;
out vec4 outColor;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  outColor = vec4(v_col, (1.0 - d) * 0.22);
}`;

const TREE_DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_inst;
layout(location=4) in float a_seed;
uniform mat4 u_lightVp;
uniform sampler2D u_height;
uniform vec4 u_terrain;
out vec2 v_uv;
float terrainY(vec2 xz){
  if (u_terrain.z < 0.5) return 0.0;
  vec2 g = (xz - u_terrain.xy) / u_terrain.z;
  vec2 uv = (g + 0.5) / vec2(u_terrain.w, 126.0);
  return texture(u_height, uv).r;
}
void main(){
  float a = a_seed * 6.2831853;
  float c = cos(a); float s = sin(a);
  vec3 p = a_pos;
  p.xz = mat2(c, s, -s, c) * p.xz;
  float r = a_inst.z;
  float h = a_inst.w;
  float gy = terrainY(a_inst.xy);
  vec3 w = vec3(a_inst.x, gy + h - r * 0.95, a_inst.y) + p * vec3(r, r * 0.95, r);
  v_uv = a_uv;
  gl_Position = u_lightVp * vec4(w, 1.0);
}`;

const TREE_DEPTH_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_leaf;
void main(){
  if (texture(u_leaf, v_uv).a < 0.72) discard;
}`;

function buildUnitBox() {
  // Centered unit cube, Y from 0 to 1 so instances sit on the ground.
  const p = [];
  const faces = [
    [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
    [1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0],
    [1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1],
    [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0],
    [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
  ];
  for (const f of faces) {
    const v = [];
    for (let i = 0; i < 4; i++) v.push([f[i * 3] - 0.5, f[i * 3 + 1], f[i * 3 + 2] - 0.5]);
    for (const idx of [0, 1, 2, 0, 2, 3]) p.push(v[idx][0], v[idx][1], v[idx][2]);
  }
  return { P: new Float32Array(p), count: p.length / 3 };
}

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
  const night = smoothstep(0, -8, e);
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

  const ambDay = [0.42, 0.46, 0.52];
  const ambNight = [0.22, 0.26, 0.36];
  const ambGolden = [0.46, 0.36, 0.28];
  let ambient = mix3(ambNight, ambGolden, Math.max(golden, dawnDusk));
  ambient = mix3(ambient, ambDay, day);
  ambient = mix3(ambient, [0.28, 0.32, 0.42], night * 0.7);

  const hazeDay = [0.62, 0.70, 0.80];
  const hazeNight = [0.10, 0.12, 0.18];
  const haze = mix3(hazeNight, hazeDay, day * (1 - night * 0.5));

  const sunStrength = clamp01(smoothstep(-2, 10, e));
  const shadowStrength = clamp01(smoothstep(0.5, 14, e)) * 0.72;
  const windowNight = clamp01(smoothstep(-1, -6, e));

  return {
    sky,
    sunColor: sunColor.map((c) => c * (0.22 + 0.78 * sunStrength)),
    ambient,
    haze,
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

function loadTexture(gl, url, repeat) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([180, 180, 170, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
  };
  img.src = url;
  return tex;
}

function makeLeafTexture(gl) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 460; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 46;
    const px = 64 + Math.cos(a) * r;
    const py = 64 + Math.sin(a) * r;
    const l = 90 + Math.random() * 80;
    x.fillStyle = `rgba(${Math.round(l * 0.42)},${Math.round(l * 0.88)},${Math.round(l * 0.30)},${0.62 + Math.random() * 0.35})`;
    x.beginPath();
    x.ellipse(px, py, 2.4 + Math.random() * 3.2, 1.6 + Math.random() * 2.4, Math.random() * 3, 0, Math.PI * 2);
    x.fill();
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  // No mipmaps: averaged alpha was discarding whole crowns, especially at night.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function buildCrownMesh(cardCount) {
  const P = [];
  const N = [];
  const T = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lobes = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + rnd() * 0.5;
    const y = -0.55 + 1.4 * (i / 10);
    const r = Math.sqrt(1 - Math.min(0.95, y * y)) * (0.5 + rnd() * 0.25);
    lobes.push([Math.cos(a) * r, y * 0.62, Math.sin(a) * r]);
  }
  for (let i = 0; i < cardCount; i++) {
    const lb = lobes[i % lobes.length];
    const d = normalize3([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    const c = [lb[0] + d[0] * (0.12 + rnd() * 0.28), lb[1] + d[1] * (0.12 + rnd() * 0.28), lb[2] + d[2] * (0.12 + rnd() * 0.28)];
    const t1 = normalize3([d[1] * 0.2 - d[2], d[2] * 0.3 - d[0] * 0.2, d[0] - d[1] * 0.3]);
    const t2 = normalize3([
      d[1] * t1[2] - d[2] * t1[1],
      d[2] * t1[0] - d[0] * t1[2],
      d[0] * t1[1] - d[1] * t1[0],
    ]);
    const s = (cardCount < 40 ? 0.42 : 0.22) + rnd() * 0.08;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of corners) {
      const px = c[0] + t1[0] * a * s + t2[0] * b * s;
      const py = c[1] + t1[1] * a * s + t2[1] * b * s;
      const pz = c[2] + t1[2] * a * s + t2[2] * b * s;
      P.push(px, py, pz);
      const nn = normalize3([px * 0.5 + d[0], py * 0.5 + d[1], pz * 0.5 + d[2]]);
      N.push(nn[0], nn[1], nn[2]);
      T.push(a * 0.5 + 0.5, b * 0.5 + 0.5);
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), T: new Float32Array(T), count: P.length / 3 };
}

function buildTrunkMesh() {
  // Unit cylinder-ish box (4 sides)
  const P = [];
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const a1 = ((i + 1) / 4) * Math.PI * 2;
    const x0 = Math.cos(a0); const z0 = Math.sin(a0);
    const x1 = Math.cos(a1); const z1 = Math.sin(a1);
    P.push(x0, 0, z0, x1, 0, z1, x1, 1, z1, x0, 0, z0, x1, 1, z1, x0, 1, z0);
  }
  return { P: new Float32Array(P), count: P.length / 3 };
}

export function createRenderer(canvas, options = {}) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL2 required");

  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const softwareGl = /swiftshader|llvmpipe|softpipe|software/i.test(gpuName);
  // Soft shadows stay on for cinematic captures, including software GL used by tests.
  const shadowsEnabled = true;

  const isPhone = !!options.phone || (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 700px), (pointer: coarse)").matches);
  const quality = isPhone ? 0.45 : 1.0;

  const prog = linkProgram(gl, VS, FS);
  const depthProg = shadowsEnabled ? linkProgram(gl, DEPTH_VS, DEPTH_FS) : null;
  const treeProg = linkProgram(gl, TREE_VS, TREE_FS);
  const trunkProg = linkProgram(gl, TRUNK_VS, TRUNK_FS);
  const actorProg = linkProgram(gl, ACTOR_VS, ACTOR_FS);
  const skyProg = linkProgram(gl, SKY_VS, SKY_FS);
  const partProg = linkProgram(gl, PART_VS, PART_FS);
  const treeDepthProg = linkProgram(gl, TREE_DEPTH_VS, TREE_DEPTH_FS);
  let cinematic = null;
  try {
    cinematic = createCinematic(gl, { phone: isPhone });
  } catch (err) {
    console.warn("cinematic post unavailable", err);
  }
  let cineOn = options.cinematic !== false;
  let wet = 0;

  const texBase = options.texBase || "./tex/";
  const tGround = loadTexture(gl, texBase + "ground.jpg", false);
  const tStone = loadTexture(gl, texBase + "stone.jpg", true);
  const tBrick = loadTexture(gl, texBase + "brick.jpg", true);
  const tSlate = loadTexture(gl, texBase + "slate.jpg", true);
  const tGrass = loadTexture(gl, texBase + "grass.jpg", true);
  const tConcrete = loadTexture(gl, texBase + "concrete.jpg", true);
  const tAsphalt = loadTexture(gl, texBase + "asphalt.jpg", true);
  const tLeaf = makeLeafTexture(gl);

  function loc(p, name) { return gl.getUniformLocation(p, name); }
  const u = {
    vp: loc(prog, "u_vp"),
    sel: loc(prog, "u_selected"),
    sun: loc(prog, "u_sun"),
    sunColor: loc(prog, "u_sunColor"),
    ambient: loc(prog, "u_ambient"),
    haze: loc(prog, "u_haze"),
    cam: loc(prog, "u_cam"),
    night: loc(prog, "u_night"),
    shadowStrength: loc(prog, "u_shadowStrength"),
    fog: loc(prog, "u_fog"),
    quality: loc(prog, "u_quality"),
    lightVp: loc(prog, "u_lightVp"),
    shadowMap: loc(prog, "u_shadowMap"),
    ground: loc(prog, "u_ground"),
    stone: loc(prog, "u_stone"),
    brick: loc(prog, "u_brick"),
    slate: loc(prog, "u_slate"),
    grass: loc(prog, "u_grass"),
    concrete: loc(prog, "u_concrete"),
    asphalt: loc(prog, "u_asphalt"),
    cine: loc(prog, "u_cine"),
    wet: loc(prog, "u_wet"),
    ssr: loc(prog, "u_ssr"),
    hdri: loc(prog, "u_hdri"),
    hdriB: loc(prog, "u_hdriB"),
    hdriMix: loc(prog, "u_hdriMix"),
    skyRot: loc(prog, "u_skyRot"),
    golden: loc(prog, "u_golden"),
    prevColor: loc(prog, "u_prevColor"),
    prevDepth: loc(prog, "u_prevDepth"),
  };
  const uDepthLightVp = depthProg ? loc(depthProg, "u_lightVp") : null;
  const uTree = {
    vp: loc(treeProg, "u_vp"),
    lightVp: loc(treeProg, "u_lightVp"),
    sun: loc(treeProg, "u_sun"),
    sunColor: loc(treeProg, "u_sunColor"),
    ambient: loc(treeProg, "u_ambient"),
    haze: loc(treeProg, "u_haze"),
    cam: loc(treeProg, "u_cam"),
    night: loc(treeProg, "u_night"),
    shadowStrength: loc(treeProg, "u_shadowStrength"),
    fog: loc(treeProg, "u_fog"),
    shadowMap: loc(treeProg, "u_shadowMap"),
    leaf: loc(treeProg, "u_leaf"),
    cine: loc(treeProg, "u_cine"),
    golden: loc(treeProg, "u_golden"),
    height: loc(treeProg, "u_height"),
    terrain: loc(treeProg, "u_terrain"),
  };
  const uTrunk = {
    vp: loc(trunkProg, "u_vp"),
    ambient: loc(trunkProg, "u_ambient"),
    sunColor: loc(trunkProg, "u_sunColor"),
    night: loc(trunkProg, "u_night"),
    cine: loc(trunkProg, "u_cine"),
    height: loc(trunkProg, "u_height"),
    terrain: loc(trunkProg, "u_terrain"),
  };

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  let indexCount = 0;

  const routeVao = gl.createVertexArray();
  const routeVbo = gl.createBuffer();
  const routeIbo = gl.createBuffer();
  let routeIndexCount = 0;

  // Trees
  const crownCards = quality < 0.5 ? 28 : 52;
  const crown = buildCrownMesh(crownCards);
  const trunk = buildTrunkMesh();
  const treeVao = gl.createVertexArray();
  const crownVbo = gl.createBuffer();
  const crownNbo = gl.createBuffer();
  const crownUvbo = gl.createBuffer();
  const treeInstVbo = gl.createBuffer();
  const treeSeedVbo = gl.createBuffer();
  const trunkVao = gl.createVertexArray();
  const trunkVbo = gl.createBuffer();
  let treeCount = 0;
  let treeInstances = new Float32Array(0);

  const actorMesh = buildUnitBox();
  const actorVao = gl.createVertexArray();
  const actorVbo = gl.createBuffer();
  const actorInst = gl.createBuffer();
  const actorDelta = gl.createBuffer();
  let actorCount = 0;
  let actorPrev = null;
  let actorMoved = 0;
  let movers = [];
  gl.bindVertexArray(actorVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, actorVbo);
  gl.bufferData(gl.ARRAY_BUFFER, actorMesh.P, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, actorInst);
  const actorStride = 40;
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, actorStride, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, actorStride, 16);
  gl.vertexAttribDivisor(2, 1);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, actorStride, 28);
  gl.vertexAttribDivisor(3, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, actorDelta);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(3), gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(4, 1);
  gl.bindVertexArray(null);
  const uActor = {
    vp: loc(actorProg, "u_vp"),
    prevVp: loc(actorProg, "u_prevVp"),
    sun: loc(actorProg, "u_sun"),
    ambient: loc(actorProg, "u_ambient"),
    night: loc(actorProg, "u_night"),
    cine: loc(actorProg, "u_cine"),
    height: loc(actorProg, "u_height"),
    terrain: loc(actorProg, "u_terrain"),
  };

  const heightTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, heightTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([0]));
  let terrainInfo = [0, 0, 0, 1];
  let terrainGrid = null;

  const skyVao = gl.createVertexArray();
  const partVao = gl.createVertexArray();
  const partVbo = gl.createBuffer();
  const particleCount = isPhone ? 80 : 220;
  const particles = new Float32Array(particleCount * 6);
  for (let i = 0; i < particleCount; i++) {
    particles[i * 6] = (Math.random() - 0.5) * 420;
    particles[i * 6 + 1] = 1 + Math.random() * 18;
    particles[i * 6 + 2] = (Math.random() - 0.5) * 420;
    const leaf = i % 5 === 0;
    particles[i * 6 + 3] = leaf ? 0.28 : 0.42;
    particles[i * 6 + 4] = leaf ? 0.20 : 0.36;
    particles[i * 6 + 5] = leaf ? 0.10 : 0.24;
  }
  gl.bindVertexArray(partVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, partVbo);
  gl.bufferData(gl.ARRAY_BUFFER, particles, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindVertexArray(null);

  let prevColor = null;
  let prevDepth = null;
  let prevFbo = null;
  let prevW = 0;
  let prevH = 0;
  let lastCam = null;
  let lastVp = null;
  let cineTime = 0;

  function ensurePrev(w, h) {
    if (prevColor && prevW === w && prevH === h) return;
    prevW = w;
    prevH = h;
    prevColor = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, prevColor);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const hdr = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    prevDepth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, prevDepth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    prevFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, prevColor, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, prevDepth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function bindHeight(program, heightLoc, terrainLoc) {
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, heightTex);
    gl.uniform1i(heightLoc, 8);
    gl.uniform4f(terrainLoc, terrainInfo[0], terrainInfo[1], terrainInfo[2], terrainInfo[3]);
  }

  function hdriPair() {
    if (!cinematic) return { a: heightTex, b: heightTex, mix: 0 };
    const phase = lighting.phase;
    const elev = lastElev;
    let a = cinematic.skyForPhase(phase === "dusk" ? "golden" : phase) || heightTex;
    let b = a;
    let mix = 0;
    if (elev > 12) {
      a = cinematic.hdris.day || a;
      b = cinematic.hdris.golden || a;
      mix = 0;
    } else if (elev > 7) {
      a = cinematic.hdris.golden || a;
      b = cinematic.hdris.day || a;
      mix = Math.min(1, (elev - 7) / 6);
    } else if (elev > -3) {
      a = cinematic.hdris.golden || cinematic.hdris.dawn || a;
      b = cinematic.hdris.dawn || a;
      mix = elev < 0 ? 0.45 : 0.15;
    } else {
      a = cinematic.hdris.night || a;
      b = cinematic.hdris.golden || a;
      mix = Math.max(0, Math.min(0.4, (elev + 10) / 16));
    }
    return { a, b, mix };
  }

  function skyRotation() {
    const campusU = Math.atan2(sunDir[2], sunDir[0]) / (Math.PI * 2) + 0.5;
    const phase = lighting.phase;
    const hdriU = phase === "night" ? 0.625 : phase === "day" ? 0.617 : 0.600;
    return hdriU - campusU;
  }

  function invertVp(m) {
    return invert4(m);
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

  gl.bindVertexArray(treeVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, crownVbo);
  gl.bufferData(gl.ARRAY_BUFFER, crown.P, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, crownNbo);
  gl.bufferData(gl.ARRAY_BUFFER, crown.N, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, crownUvbo);
  gl.bufferData(gl.ARRAY_BUFFER, crown.T, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, treeInstVbo);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(3, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, treeSeedVbo);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(4, 1);
  gl.bindVertexArray(null);

  gl.bindVertexArray(trunkVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, trunkVbo);
  gl.bufferData(gl.ARRAY_BUFFER, trunk.P, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, treeInstVbo);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);

  let shadowSize = quality < 0.5 ? 256 : 384;
  let shadowTex = gl.createTexture();
  let shadowFbo = null;
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  if (shadowsEnabled) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowSize, shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  } else {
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
  let lastElev = 45;
  let sunDir = [0.45, 0.82, 0.35];
  let lightVp = lightViewProj(sunDir);
  let lastShadowKey = "";
  let camPos = [0, 120, 200];

  function ensureShadowSize(cssW) {
    if (!shadowsEnabled || !shadowTex) return;
    const want = cssW < 700 || quality < 0.5 ? 512 : 1024;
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

  function bindMaterialTextures(programUniforms) {
    const units = [
      [tGround, programUniforms.ground, 1],
      [tStone, programUniforms.stone, 2],
      [tBrick, programUniforms.brick, 3],
      [tSlate, programUniforms.slate, 4],
      [tGrass, programUniforms.grass, 5],
      [tConcrete, programUniforms.concrete, 6],
      [tAsphalt, programUniforms.asphalt, 7],
    ];
    for (const [tex, uni, unit] of units) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uni, unit);
    }
  }

  function renderShadow() {
    if (!shadowsEnabled || !shadowFbo || !depthProg || !indexCount || lighting.shadowStrength < 0.02) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.1, 2.0);
    gl.useProgram(depthProg);
    gl.uniformMatrix4fv(uDepthLightVp, false, lightVp);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
    // Crown cards write solid shadow blobs. Buildings and trunks still cast;
    // contact darkening under trees comes from the AO pass.
    gl.bindVertexArray(null);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function camFromVp(vp) {
    // Approximate camera position from view-projection inverse is heavy; main.js sets it.
    return camPos;
  }

  return {
    gl,
    quality,
    softwareGl,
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
    setTrees(trees) {
      // trees: [[x,z,rad,h,seed], ...]
      if (!trees || !trees.length) {
        treeCount = 0;
        return;
      }
      // Phone / software: thin further
      let list = trees;
      if (quality < 0.5) {
        list = trees.filter((_, i) => i % 2 === 0).slice(0, 520);
      } else if (softwareGl) {
        list = trees.slice(0, 900);
      }
      const inst = new Float32Array(list.length * 4);
      const seeds = new Float32Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        inst[i * 4] = t[0];
        inst[i * 4 + 1] = t[1];
        inst[i * 4 + 2] = t[2];
        inst[i * 4 + 3] = t[3];
        seeds[i] = t[4] ?? Math.random();
      }
      treeInstances = inst;
      treeCount = list.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, treeInstVbo);
      gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, treeSeedVbo);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      lastShadowKey = "";
    },
    setActors(instances) {
      // instances: Float32Array of [x,y,z,yaw, sx,sy,sz, r,g,b] * n
      actorCount = instances ? Math.floor(instances.length / 10) : 0;
      if (!actorCount) {
        actorPrev = null;
        actorMoved = 0;
        return;
      }
      const deltas = new Float32Array(actorCount * 3);
      actorMoved = 0;
      if (actorPrev && actorPrev.length === instances.length) {
        for (let i = 0; i < actorCount; i++) {
          const dx = instances[i * 10] - actorPrev[i * 10];
          const dy = instances[i * 10 + 1] - actorPrev[i * 10 + 1];
          const dz = instances[i * 10 + 2] - actorPrev[i * 10 + 2];
          deltas[i * 3] = dx;
          deltas[i * 3 + 1] = dy;
          deltas[i * 3 + 2] = dz;
          if (dx * dx + dz * dz > 0.0004) actorMoved += 1;
        }
      }
      actorPrev = instances.slice();
      gl.bindBuffer(gl.ARRAY_BUFFER, actorInst);
      gl.bufferData(gl.ARRAY_BUFFER, instances, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, actorDelta);
      gl.bufferData(gl.ARRAY_BUFFER, deltas, gl.DYNAMIC_DRAW);
    },
    setMovers(list) {
      movers = list || [];
    },
    setCameraPos(pos) {
      camPos = pos;
    },
    setSun(sun) {
      const elev = Number(sun.elevation) || 0;
      let d = normalize3(sun.dir || [0.45, 0.82, 0.35]);
      if (elev < 0 || d[1] < 0.08) {
        const azX = d[0];
        const azZ = d[2];
        const horiz = Math.hypot(azX, azZ) || 1;
        d = normalize3([azX / horiz * 0.55, 0.75, azZ / horiz * 0.55]);
      }
      sunDir = d;
      lastElev = elev;
      lighting = lightingFromElevation(elev);
      if (!shadowsEnabled) lighting.shadowStrength = 0;
      else if (cineOn) lighting.shadowStrength = Math.min(0.48, lighting.shadowStrength);
      lightVp = lightViewProj(d);
      const key = `${d[0].toFixed(2)}|${d[1].toFixed(2)}|${d[2].toFixed(2)}|${shadowSize}|${lighting.shadowStrength > 0.05 ? 1 : 0}`;
      if (key !== lastShadowKey) {
        if (lighting.shadowStrength >= 0.02) renderShadow();
        lastShadowKey = key;
      }
      return lighting;
    },
    setCinematic(on) {
      cineOn = !!on && !!cinematic;
      lastShadowKey = "";
    },
    setWet(amount) {
      wet = Math.max(0, Math.min(1, amount));
    },
    setTerrain(grid) {
      terrainGrid = grid;
      if (!grid) {
        terrainInfo = [0, 0, 0, 1];
        return;
      }
      terrainInfo = [grid.minX, grid.minZ, grid.step, grid.cols];
      const data = new Float32Array(grid.cols * grid.rows);
      for (let i = 0; i < data.length; i++) data[i] = grid.heights[i] || 0;
      gl.bindTexture(gl.TEXTURE_2D, heightTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, grid.cols, grid.rows, 0, gl.RED, gl.FLOAT, data);
    },
    async loadSkies(base) {
      if (cinematic) await cinematic.loadSkies(base);
    },
    cinematicEnabled() {
      return cineOn;
    },
    draw(vp, selectedPick, frameOpts = {}) {
      const sky = lighting.sky;
      const cam = camFromVp(vp);
      const useCine = !!(cineOn && cinematic);
      cineTime += 0.016;
      if (useCine) cinematic.begin(canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(sky[0], sky[1], sky[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const skies = hdriPair();
      if (useCine) {
        const inv = invertVp(vp);
        if (inv) {
          gl.depthMask(false);
          gl.useProgram(skyProg);
          gl.bindVertexArray(skyVao);
          gl.uniformMatrix4fv(loc(skyProg, "u_invVp"), false, inv);
          gl.uniform3f(loc(skyProg, "u_cam"), cam[0], cam[1], cam[2]);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, skies.a);
          gl.uniform1i(loc(skyProg, "u_hdri"), 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, skies.b);
          gl.uniform1i(loc(skyProg, "u_hdriB"), 1);
          gl.uniform1f(loc(skyProg, "u_hdriMix"), skies.mix);
          gl.uniform1f(loc(skyProg, "u_skyRot"), skyRotation());
          gl.uniform3f(loc(skyProg, "u_sun"), sunDir[0], sunDir[1], sunDir[2]);
          gl.uniform3f(loc(skyProg, "u_sunColor"), lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
          gl.uniform3f(loc(skyProg, "u_fallback"), sky[0], sky[1], sky[2]);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.depthMask(true);
        }
      }

      gl.useProgram(prog);
      gl.uniformMatrix4fv(u.vp, false, vp);
      gl.uniformMatrix4fv(u.lightVp, false, lightVp);
      gl.uniform1f(u.sel, selectedPick || 0);
      gl.uniform3f(u.sun, sunDir[0], sunDir[1], sunDir[2]);
      gl.uniform3f(u.sunColor, lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
      gl.uniform3f(u.ambient, lighting.ambient[0], lighting.ambient[1], lighting.ambient[2]);
      gl.uniform3f(u.haze, lighting.haze[0], lighting.haze[1], lighting.haze[2]);
      gl.uniform3f(u.cam, cam[0], cam[1], cam[2]);
      gl.uniform1f(u.night, lighting.night);
      gl.uniform1f(u.shadowStrength, shadowsEnabled ? lighting.shadowStrength : 0);
      gl.uniform1f(u.fog, 1.0);
      gl.uniform1f(u.quality, quality);
      gl.uniform1f(u.cine, useCine ? 1 : 0);
      gl.uniform1f(u.wet, useCine ? wet : 0);
      gl.uniform1f(u.ssr, useCine && !isPhone && prevColor ? 1 : 0);
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, skies.a);
      gl.uniform1i(u.hdri, 9);
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D, skies.b);
      gl.uniform1i(u.hdriB, 10);
      gl.uniform1f(u.hdriMix, skies.mix);
      gl.uniform1f(u.skyRot, skyRotation());
      const goldenAmt = lighting.phase === "golden" || lighting.phase === "dawn" || lighting.phase === "dusk" ? 1 : 0;
      gl.uniform1f(u.golden, useCine ? goldenAmt : 0);
      if (useCine) ensurePrev(canvas.width, canvas.height);
      if (prevColor) {
        gl.activeTexture(gl.TEXTURE11);
        gl.bindTexture(gl.TEXTURE_2D, prevColor);
        gl.uniform1i(u.prevColor, 11);
        gl.activeTexture(gl.TEXTURE12);
        gl.bindTexture(gl.TEXTURE_2D, prevDepth || prevColor);
        gl.uniform1i(u.prevDepth, 12);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(u.shadowMap, 0);
      bindMaterialTextures(u);

      if (indexCount) {
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
      }

      // Trees (after buildings; before routes so paths stay visible)
      if (treeCount) {
        gl.useProgram(trunkProg);
        gl.uniformMatrix4fv(uTrunk.vp, false, vp);
        gl.uniform3f(uTrunk.ambient, lighting.ambient[0], lighting.ambient[1], lighting.ambient[2]);
        gl.uniform3f(uTrunk.sunColor, lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
        gl.uniform1f(uTrunk.night, lighting.night);
        gl.uniform1f(uTrunk.cine, useCine ? 1 : 0);
        bindHeight(trunkProg, uTrunk.height, uTrunk.terrain);
        gl.bindVertexArray(trunkVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, trunk.count, treeCount);

        gl.useProgram(treeProg);
        gl.uniformMatrix4fv(uTree.vp, false, vp);
        gl.uniformMatrix4fv(uTree.lightVp, false, lightVp);
        gl.uniform3f(uTree.sun, sunDir[0], sunDir[1], sunDir[2]);
        gl.uniform3f(uTree.sunColor, lighting.sunColor[0], lighting.sunColor[1], lighting.sunColor[2]);
        gl.uniform3f(uTree.ambient, lighting.ambient[0], lighting.ambient[1], lighting.ambient[2]);
        gl.uniform3f(uTree.haze, lighting.haze[0], lighting.haze[1], lighting.haze[2]);
        gl.uniform3f(uTree.cam, cam[0], cam[1], cam[2]);
        gl.uniform1f(uTree.night, lighting.night);
        gl.uniform1f(uTree.shadowStrength, shadowsEnabled ? lighting.shadowStrength * 0.7 : 0);
        gl.uniform1f(uTree.fog, 1.0);
        gl.uniform1f(uTree.cine, useCine ? 1 : 0);
        gl.uniform1f(uTree.golden, useCine ? goldenAmt : 0);
        bindHeight(treeProg, uTree.height, uTree.terrain);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, shadowTex);
        gl.uniform1i(uTree.shadowMap, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, tLeaf);
        gl.uniform1i(uTree.leaf, 1);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(treeVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, crown.count, treeCount);
        gl.disable(gl.BLEND);

        // Restore building program state for route pass
        gl.useProgram(prog);
      }

      if (actorCount) {
        gl.useProgram(actorProg);
        gl.uniformMatrix4fv(uActor.vp, false, vp);
        gl.uniformMatrix4fv(uActor.prevVp, false, lastVp || vp);
        gl.uniform3f(uActor.sun, sunDir[0], sunDir[1], sunDir[2]);
        gl.uniform3f(uActor.ambient, lighting.ambient[0], lighting.ambient[1], lighting.ambient[2]);
        gl.uniform1f(uActor.night, lighting.night);
        gl.uniform1f(uActor.cine, useCine ? 1 : 0);
        bindHeight(actorProg, uActor.height, uActor.terrain);
        gl.bindVertexArray(actorVao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, actorMesh.count, actorCount);
        gl.useProgram(prog);
      }

      if (routeIndexCount) {
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(routeVao);
        gl.uniform1f(u.sel, 0);
        const boost = 0.35 + 0.65 * (1 - lighting.night);
        gl.uniform3f(u.ambient, Math.max(lighting.ambient[0], 0.55 * boost + 0.35), Math.max(lighting.ambient[1], 0.45), 0.2);
        gl.uniform3f(u.sunColor, 1.0, 0.85, 0.35);
        gl.uniform1f(u.shadowStrength, 0);
        gl.drawElements(gl.TRIANGLES, routeIndexCount, gl.UNSIGNED_INT, 0);
        gl.enable(gl.DEPTH_TEST);
      }

      if (useCine) {
        const gy0 = terrainGrid ? sampleTerrain(terrainGrid, cam[0], cam[2]) : 0;
        for (let i = 0; i < particleCount; i++) {
          const o = i * 6;
          particles[o] += Math.sin(cineTime * 0.7 + i) * 0.015;
          particles[o + 1] += (i % 5 === 0 ? -0.012 : 0.004) + Math.sin(cineTime + i) * 0.004;
          particles[o + 2] += Math.cos(cineTime * 0.5 + i * 0.3) * 0.012;
          if (wet > 0.5) particles[o + 1] -= 0.03;
          const gy = terrainGrid ? sampleTerrain(terrainGrid, particles[o], particles[o + 2]) : gy0;
          if (particles[o + 1] < gy + 0.4 || particles[o + 1] > gy + 22) {
            particles[o] = cam[0] + (Math.random() - 0.5) * 80;
            particles[o + 2] = cam[2] + (Math.random() - 0.5) * 80;
            particles[o + 1] = gy + 1 + Math.random() * 12;
          }
          if (wet > 0.5) {
            particles[o + 3] = 0.7;
            particles[o + 4] = 0.76;
            particles[o + 5] = 0.82;
          }
        }
        // A few leaves or exhaust motes kicked up behind nearby moving vehicles.
        const kick = Math.min(movers.length, isPhone ? 4 : 10);
        for (let k = 0; k < kick; k++) {
          const mv = movers[k];
          if (!mv) continue;
          const i = (k * 7 + Math.floor(cineTime * 8)) % particleCount;
          const o = i * 6;
          const back = 2.4 + (k % 3) * 0.6;
          particles[o] = mv.x - Math.sin(mv.yaw || 0) * back + (Math.random() - 0.5) * 0.8;
          particles[o + 2] = mv.z - Math.cos(mv.yaw || 0) * back + (Math.random() - 0.5) * 0.8;
          const gy = terrainGrid ? sampleTerrain(terrainGrid, particles[o], particles[o + 2]) : gy0;
          particles[o + 1] = gy + 0.5 + Math.random() * 1.4;
          particles[o + 3] = wet > 0.5 ? 0.62 : 0.55;
          particles[o + 4] = wet > 0.5 ? 0.66 : 0.42;
          particles[o + 5] = wet > 0.5 ? 0.7 : 0.22;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, partVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, particles);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.useProgram(partProg);
        gl.uniformMatrix4fv(loc(partProg, "u_vp"), false, vp);
        gl.uniform1f(loc(partProg, "u_size"), wet > 0.5 ? 1.15 : 1.35);
        gl.bindVertexArray(partVao);
        const sceneFbo = cinematic.sceneTargets();
        if (sceneFbo) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo.fbo);
          gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        }
        gl.drawArrays(gl.POINTS, 0, particleCount);
        if (sceneFbo) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      gl.bindVertexArray(null);

      if (useCine) {
        ensurePrev(canvas.width, canvas.height);
        const targets = cinematic.sceneTargets();
        if (targets && prevFbo) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.fbo);
          gl.readBuffer(gl.COLOR_ATTACHMENT0);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, prevFbo);
          gl.blitFramebuffer(
            0, 0, canvas.width, canvas.height,
            0, 0, canvas.width, canvas.height,
            gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
            gl.NEAREST,
          );
          gl.bindFramebuffer(gl.FRAMEBUFFER, targets.fbo);
        }

        let motion = 0;
        if (lastCam) {
          motion = Math.min(0.22, Math.hypot(cam[0] - lastCam[0], cam[1] - lastCam[1], cam[2] - lastCam[2]) * 0.016);
        }
        lastCam = [cam[0], cam[1], cam[2]];
        lastVp = new Float32Array(vp);
        const sunClip = [
          vp[0] * (cam[0] + sunDir[0] * 800) + vp[4] * (cam[1] + sunDir[1] * 800) + vp[8] * (cam[2] + sunDir[2] * 800) + vp[12],
          vp[1] * (cam[0] + sunDir[0] * 800) + vp[5] * (cam[1] + sunDir[1] * 800) + vp[9] * (cam[2] + sunDir[2] * 800) + vp[13],
          vp[3] * (cam[0] + sunDir[0] * 800) + vp[7] * (cam[1] + sunDir[1] * 800) + vp[11] * (cam[2] + sunDir[2] * 800) + vp[15],
        ];
        const sunUv = [
          sunClip[2] !== 0 ? sunClip[0] / sunClip[2] * 0.5 + 0.5 : 0.5,
          sunClip[2] !== 0 ? sunClip[1] / sunClip[2] * 0.5 + 0.5 : 0.8,
        ];
        const golden = lighting.phase === "golden" || lighting.phase === "dawn" || lighting.phase === "dusk";
        const sunInFront = sunClip[2] > 0.0 && sunUv[0] > -0.15 && sunUv[0] < 1.15 && sunUv[1] > -0.15 && sunUv[1] < 1.15;
        cinematic.end({
          vp,
          motion: isPhone ? 0 : motion,
          objectMotion: !isPhone && actorMoved > 0,
          sunUv,
          rays: golden && !isPhone && sunInFront ? 1.15 : 0.0,
          time: cineTime,
          warm: golden ? 1 : 0,
          dof: !isPhone && frameOpts.dof ? frameOpts.dof : 0,
        });
      }
      return lighting;
    },
  };
}
