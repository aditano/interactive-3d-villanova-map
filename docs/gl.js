/**
 * WebGL2 renderer for the Textured 3D campus map.
 * Scene is drawn in linear HDR into the post chain in cinematic.js.
 */
import { QUAD_VS, createPost, invert4, loadHdr, makeProgram } from "./cinematic.js?v=bd0ee55-20261231141924";
import { pickRenderScale } from "./render_scale.js?v=bd0ee55-20261231141924";
import { buildTerrainMesh, meshHeight, sampleTerrain } from "./terrain.js?v=bd0ee55-20261231141924";
import { ACTOR_STRIDE } from "./sim.js?v=bd0ee55-20261231141924";

// Warm practicals (linear-ish blackbody tints) shared by every tier.
const WARM = `
const vec3 K2200 = vec3(1.0, 0.55, 0.18);
const vec3 K2700 = vec3(1.0, 0.65, 0.28);
const vec3 K3000 = vec3(1.0, 0.70, 0.36);
// Share of lit windows. res < 0 means no residence mask was supplied.
float litShare(float res, float H, float sd){
  float tall = step(10.0, H);
  if (res < -0.5) return mix(0.25, 0.55, tall);
  return res > 0.5 ? 0.68 : mix(0.16, 0.26, tall) * (0.7 + 0.6 * sd);
}
`;

const COMMON = `
precision highp float;
precision highp sampler2D;
precision highp sampler2DArray;
${WARM}uniform vec3 uSun, uSunC, uSky, uBounce, uHaze, uCam, uSunSky;
uniform sampler2D tShadow, tSkyA, tSkyB;
uniform mat4 uSM;
uniform vec4 uShadowP; // texel, world size, depth range, mode (0 hard, 1 soft, 2 pcss)
uniform vec4 uSkyP;    // rotA, rotB, mix, gain
uniform float uCine, uNight, uWet, uSnow, uTime, uFog, uFogStart, uHasSky, uDetail;
uniform vec3 uSkyTint, uMoon, uMoonC; uniform float uWarm;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+1.0), f.x), f.y); }
float fbm(vec2 p){ return vn(p)*0.5 + vn(p*2.03+7.1)*0.3 + vn(p*4.1+3.7)*0.2; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec2 skyUv(vec3 d, float rot){ return vec2(atan(d.z, d.x) / 6.2831853 + rot, acos(clamp(d.y, -1.0, 1.0)) / 3.14159265); }
vec3 skyGrad(vec3 d){ return mix(uHaze, uSky * 1.25, pow(clamp(d.y, 0.0, 1.0), 0.5)); }
vec3 env(vec3 d, float lod){
  if (uHasSky < 0.5) return skyGrad(d);
  vec3 e = vec3(d.x, max(d.y, 0.03), d.z);
  vec3 a = textureLod(tSkyA, skyUv(e, uSkyP.x), lod).rgb;
  if (uSkyP.z > 0.001) a = mix(a, textureLod(tSkyB, skyUv(e, uSkyP.y), lod).rgb, uSkyP.z);
  // Night skies lose most of their colour before the moonlit tint.
  if (uNight > 0.0) a = mix(a, vec3(lum(a)), uNight * 0.8);
  a *= uSkyP.w * uSkyTint;
  if (uWarm > 0.0) {
    float s = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(uSunSky.x, 0.0, uSunSky.z) + 1e-5)), 0.0);
    float low = exp(-max(d.y, 0.0) * 3.0);
    vec3 warm = vec3(lum(a)) * vec3(1.75, 0.95, 0.45);
    a = mix(a, warm, uWarm * low * (0.3 + 0.7 * s * s));
    a = mix(a, a * vec3(0.85, 0.95, 1.15), uWarm * (1.0 - low));
  }
  return a;
}

vec2 vogel(int i, int n, float a){ float r = sqrt((float(i)+0.5)/float(n)); float t = float(i)*2.39996 + a; return r*vec2(cos(t), sin(t)); }
float shadow(vec3 p, vec3 n){
  float texelW = uShadowP.x * uShadowP.y;
  vec3 c = (uSM * vec4(p + n * (texelW * 1.5 + 0.05), 1.0)).xyz * 0.5 + 0.5;
  if (c.x < 0.002 || c.x > 0.998 || c.y < 0.002 || c.y > 0.998 || c.z > 1.0) return 1.0;
  float z = c.z - (0.15 + texelW) / uShadowP.z;
  float mode = uShadowP.w;
  if (mode < 0.5) return step(z, texture(tShadow, c.xy).r);
  float a = ign(gl_FragCoord.xy) * 6.2831;
  float r = 0.0;
  if (mode < 1.5) {
    for (int i = 0; i < 6; i++) r += step(z, texture(tShadow, c.xy + vogel(i, 6, a) * uShadowP.x * 1.8).r);
    return r / 6.0;
  }
  // PCSS: blocker search, then a penumbra that widens with blocker distance.
  float search = 2.5 / uShadowP.y;
  float bs = 0.0, bn = 0.0;
  for (int i = 0; i < 8; i++) {
    float d = texture(tShadow, c.xy + vogel(i, 8, a) * search).r;
    if (d < z) { bs += d; bn += 1.0; }
  }
  if (bn < 0.5) return 1.0;
  float dist = (z - bs / bn) * uShadowP.z;
  float pen = clamp(dist * 0.035, texelW * 1.2, 2.5) / uShadowP.y;
  for (int i = 0; i < 14; i++) r += step(z, texture(tShadow, c.xy + vogel(i, 14, a) * pen).r);
  return r / 14.0;
}

// Surfaces read greyer under moonlight.
vec3 moonAlb(vec3 alb){ return uNight > 0.0 ? mix(alb, vec3(lum(alb)), uNight * 0.6) : alb; }
// Unshadowed moon fill; ambient occlusion keeps creases dark.
vec3 moonFill(vec3 n, float ao){ return uMoonC * max(dot(n, uMoon), 0.0) * ao * ao; }

vec3 shade(vec3 alb, vec3 n, vec3 p, float ao, float rough, float sh){
  float ndl = max(dot(n, uSun), 0.0);
  vec3 amb = mix(uBounce, uSky, n.y * 0.5 + 0.5);
  alb = moonAlb(alb);
  vec3 c = alb * (uSunC * ndl * sh + amb * ao);
  vec3 v = normalize(uCam - p);
  vec3 h = normalize(v + uSun);
  float g = 1.0 - rough;
  float sp = pow(max(dot(n, h), 0.0), mix(8.0, 400.0, g * g)) * g * g;
  c += uSunC * sp * sh * ndl * (uCine > 0.5 ? 1.2 : 0.5);
  if (uNight > 0.0) {
    float ms = pow(max(dot(n, normalize(v + uMoon)), 0.0), mix(8.0, 200.0, g * g)) * g * g;
    c += alb * moonFill(n, ao) + uMoonC * ms * ao * 0.8;
  }
  return c;
}

vec3 fog(vec3 c, vec3 p){
  vec3 d = p - uCam;
  float l = length(d);
  float f = 1.0 - exp(-max(l - uFogStart, 0.0) * 0.0007 * uFog);
  vec3 hz = uHaze;
  if (uCine > 0.5) {
    float s = pow(max(dot(d / l, uSunSky), 0.0), 6.0);
    hz += uSunC * s * 0.06;
    f = max(f, 1.0 - exp(-l * 0.0001 * uFog));
  }
  return mix(c, hz, clamp(f, 0.0, 0.96));
}
`;

const MESH_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aT; layout(location=3) in vec2 aD;
uniform mat4 uVP; uniform vec3 uEye; uniform float uPull;
uniform highp sampler2D tRes; uniform float uResN;
out vec3 vP; out vec3 vN; out vec2 vUv; flat out vec4 vEx; flat out float vRes;
void main(){
  vP = aP; vN = aN; vUv = aT.xy; vEx = vec4(aT.zw, aD);
  // Residence flag per building; aT.w is the building index + 1.
  int id = int(aT.w + 0.5) - 1;
  vRes = uResN < 0.5 ? -1.0 : (id >= 0 && float(id) < uResN ? texelFetch(tRes, ivec2(id, 0), 0).r : 0.0);
  // Ground layers are pulled toward the eye so they clear the terrain.
  // An orthographic camera (w = 1) pulls straight up so layers stay in place.
  vec3 d = uEye - aP; if (uVP[3][3] == 1.0) d.xz = vec2(0.0);
  float l = length(d);
  gl_Position = uVP * vec4(aP + d / l * min(l * 0.5, uPull * (0.5 + l * 0.03)), 1.0);
}`;

// Traffic signal lenses 90-95. Timing matches signalPhase in crossings.js.
const SIGNAL = `
uniform float uSig;
float sigIn(vec2 p, vec2 a, vec2 b){ vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
// rgb = lens colour, a = lit level (0 outside the lens shape).
vec4 signalLens(float m, vec2 uv, float off){
  float t = mod(uSig + off, 40.0);
  vec3 col; float on, shape = 1.0;
  if (m < 92.5) {
    shape = step(length(uv - 0.5), 0.5);
    if (m < 90.5) { col = vec3(1.0, 0.06, 0.03); on = step(t, 20.0); }
    else if (m < 91.5) { col = vec3(1.0, 0.5, 0.02); on = step(36.0, t); }
    else { col = vec3(0.05, 1.0, 0.55); on = step(20.0, t) * step(t, 36.0); }
  } else if (m < 93.5) {
    col = vec3(1.0, 0.22, 0.04);
    on = step(12.0, t) * (t < 20.0 ? step(0.4, fract(t)) : 1.0);
    shape = sigIn(uv, vec2(0.28, 0.1), vec2(0.76, 0.52));
    shape = max(shape, sigIn(uv, vec2(0.28, 0.5), vec2(0.76, 0.9)) * step(0.22, fract((uv.x - 0.28) / 0.12)));
    shape = max(shape, sigIn(uv, vec2(0.12, 0.3), vec2(0.3, 0.46)));
  } else {
    col = vec3(0.9, 0.95, 1.0);
    on = step(t, 12.0);
    shape = step(length(uv - vec2(0.52, 0.84)), 0.1);
    float y = uv.y;
    shape = max(shape, step(abs(uv.x - 0.5), 0.09) * step(0.42, y) * step(y, 0.72));
    float leg = (0.46 - y) * 0.5;
    shape = max(shape, step(abs(abs(uv.x - 0.5) - leg), 0.06) * step(0.08, y) * step(y, 0.46));
    shape = max(shape, step(abs(abs(uv.x - 0.5) - (0.72 - y) * 0.8), 0.05) * step(0.46, y) * step(y, 0.7));
  }
  return vec4(col, mix(0.04, 1.0, on) * shape);
}
`;

const MESH_FS = `#version 300 es
${COMMON}
in vec3 vP; in vec3 vN; in vec2 vUv; flat in vec4 vEx; flat in float vRes;
uniform sampler2DArray tDet;
uniform sampler2D tGround;
uniform float uSel, uBump;
uniform vec4 uFlood[2]; // church floodlight heads; w = on
${SIGNAL}

// Warm wash from the two floodlight poles in front of St. Thomas church (site.js).
// Church frame: u across the facade, v toward the back.
vec3 churchFlood(vec3 p, vec3 n){
  const vec2 F = vec2(0.97212, 0.23447);
  vec2 q = vec2(dot(p.xz, F), p.x * F.y - p.z * F.x);
  if (q.y < -34.0 || q.y > -6.0 || abs(q.x + 1.6) > 16.0) return vec3(0.0);
  float acc = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 d = uFlood[i].xyz - p;
    float l = length(d);
    vec3 L = d / l;
    float h = p.y - uFlood[i].y;
    // Each pole washes its own tower, fading toward the spire tips and the ground.
    float across = (q.x + 1.6 - (i == 0 ? -7.0 : 7.0)) / 7.5;
    float beam = smoothstep(-9.0, 0.0, h) * (1.0 - 0.8 * smoothstep(10.0, 36.0, h)) * (0.35 + 0.65 * exp(-across * across));
    acc += uFlood[i].w * max(dot(n, L), 0.0) * beam * (260.0 / (l * l + 300.0));
  }
  return K2700 * acc * (1.0 - smoothstep(-14.0, -6.0, q.y));
}

// Streetlight streaks on wet paving from hashed lamp positions, four per pixel.
float wetLamps(vec3 p, vec3 V, vec2 bump, float gloss){
  const float S = 24.0;
  vec2 base = floor(p.xz / S - 0.5);
  float hl = length(V.xz);
  vec2 away = -V.xz / max(hl, 1e-3);
  vec2 side = vec2(-away.y, away.x);
  // Mirror point of a lamp 6 m up sits this far in front of it.
  float reach = min(6.0 * hl / max(V.y, 0.05), 9.0);
  float acc = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 c = base + vec2(float(i & 1), float(i >> 1));
    vec2 j = vec2(h21(c + 11.3), h21(c + 47.9));
    vec2 d = (c + 0.3 + 0.4 * j) * S - p.xz;
    float a = dot(d, away) - reach * 0.6 + bump.x * 1.5;
    float x = dot(d, side) + bump.y * 0.5;
    float w = mix(0.9, 0.45, gloss);
    float len = mix(5.0, 3.5, gloss) + reach * 0.4;
    float lobe = exp(-x * x / (w * w) - a * a / (len * len));
    acc += lobe * (0.5 + fract(j.x * 7.7)) * (1.0 - smoothstep(10.0, 16.0, length(d)));
  }
  return acc;
}

vec2 gdx, gdy;
// Detail sample: xy = tangent normal, z = relative luminance around 0.
vec3 det(float layer, vec2 uv, float s){
  vec3 t = textureGrad(tDet, vec3(uv / s, layer), gdx / s, gdy / s).rgb;
  return vec3(t.xy * 2.0 - 1.0, clamp((t.z - 0.5) * 2.0, -0.8, 1.0));
}
float boxm(vec2 p, vec2 a, vec2 b, float aa){ vec2 s = smoothstep(a-aa, a+aa, p) * (1.0 - smoothstep(b-aa, b+aa, p)); return s.x*s.y; }
float line(float d, float w, float aa){ return (1.0 - smoothstep(w, w + aa, abs(d))) * clamp(w * 2.0 / aa + 0.3, 0.0, 1.0); }
float rectLine(vec2 p, vec2 h, float w, float aa){ vec2 q = abs(p) - h; return line(max(q.x, q.y), w, aa); }
// Seven-segment digit for the carved date on the bridge. p in 0..1.
float digit(vec2 p, int mask){
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
  float t = 0.0;
  vec2 q[7] = vec2[7](vec2(0.5, 0.92), vec2(0.85, 0.71), vec2(0.85, 0.29), vec2(0.5, 0.08), vec2(0.15, 0.29), vec2(0.15, 0.71), vec2(0.5, 0.5));
  for (int i = 0; i < 7; i++) {
    if ((mask & (1 << i)) == 0) continue;
    vec2 h = (i == 0 || i == 3 || i == 6) ? vec2(0.4, 0.06) : vec2(0.1, 0.23);
    vec2 e = abs(p - q[i]) - h;
    t = max(t, step(max(e.x, e.y), 0.0));
  }
  return t;
}
// Running-bond or stacked pavers: x = per-block random, y = joint mask.
vec2 blocks(vec2 p, vec2 size, float shift, float aa){
  vec2 q = p / size;
  q.x += shift * mod(floor(q.y), 2.0);
  vec2 f = fract(q), e = min(f, 1.0 - f) * size;
  float fade = 1.0 - smoothstep(size.y * 0.15, size.y * 0.8, aa);
  return vec2((h21(floor(q)) - 0.5) * fade, line(min(e.x, e.y), 0.008, aa) * fade);
}

void main(){
  int code = int(vEx.x + 0.5);
  int kind = code / 100;
  int m = code - kind * 100;
  float L = vEx.z, H = vEx.w;
  float sd = h21(vec2(vEx.y, 3.7));
  vec3 V = normalize(uCam - vP);
  vec3 n = normalize(vN);
  if (dot(n, V) < 0.0 && abs(n.y) < 0.5) n = -n;
  vec3 gn = n;
  // m==6 track, m==14 dirt, m==33 forest floor are ground when flat.
  bool ground = vEx.y < 0.5 && (m == 0 || m == 6 || (m >= 7 && m <= 10) || m == 14 || (m >= 21 && m <= 29) || m == 33 || (m >= 44 && m <= 53) || m == 80 || m == 81);
  vec2 uv = vUv;
  vec2 wuv = ground ? vP.xz : uv;
  gdx = dFdx(wuv); gdy = dFdy(wuv);
  float aa = max(length(gdx), length(gdy)) * 0.6 + 0.004;
  float dist = length(uCam - vP);

  vec3 alb = vec3(0.5); vec2 bump = vec2(0.0); float bs = 1.0;
  float rough = 0.85, ao = 1.0, glass = 0.0, refl = 0.0, wetK = 0.0;
  vec3 emit = vec3(0.0);
  vec3 trim = lin(vec3(0.80, 0.78, 0.73));
  vec3 glc = lin(vec3(0.16, 0.19, 0.22));

  if (ground) {
    vec2 guv = (vP.xz - vec2(-900.0, -1100.0)) / 2000.0;
    vec3 gm = texture(tGround, guv).rgb;
    float edge = min(min(guv.x, guv.y), min(1.0 - guv.x, 1.0 - guv.y));
    gm = mix(vec3(1.0, 0.0, 0.3), gm, smoothstep(0.0, 0.05, edge));
    ao = mix(0.45, 1.0, gm.r);
    float macro = fbm(vP.xz * 0.012);
    if (m == 14) {
      // Dirt / skinned infield (MAT_GROUND). Kept distinct from grass.
      // Base terrain must stay on mat 0 (MAT_GRASS) — see buildTerrainMesh.
      vec3 d = det(5.0, wuv, 2.0);
      alb = lin(vec3(0.42, 0.30, 0.18)) * (1.0 + d.z * 0.55 + (macro - 0.5) * 0.25);
      bump = d.xy; bs = 0.7; rough = 0.95;
    } else if (m == 6) {
      // Red running track (MAT_TERRACOTTA used as a ground surface).
      vec3 d = det(5.0, wuv, 4.0);
      alb = lin(vec3(0.62, 0.22, 0.14)) * (1.0 + d.z * 0.35 + (macro - 0.5) * 0.15);
      // Eight lanes across the Elliott Track oval (TRACK in bake_fix6.py).
      vec2 tc = vP.xz - vec2(556.73, 327.50);
      vec2 tu = normalize(vec2(-0.7346, -0.6785)), tv = vec2(-tu.y, tu.x);
      float td = length(vec2(max(abs(dot(tc, tu)) - 51.85, 0.0), dot(tc, tv)));
      float lw = (38.66 - 30.36) / 8.0;
      // Lane lines stop at the band edges; the D-zones inside stay plain red.
      float lt = clamp(td - 30.36, 0.0, 8.0 * lw);
      float lane = line(td - 30.36 - floor(lt / lw + 0.5) * lw, 0.05, min(aa, 0.15));
      alb = mix(alb, lin(vec3(0.92, 0.88, 0.84)), lane * 0.6);
      bump = d.xy; bs = 0.4; rough = 0.75; wetK = 0.6;
    } else if (m == 33) {
      // Forest floor under West Campus canopy — darker green, not dirt.
      vec3 d = det(3.0, wuv, 4.0);
      alb = lin(vec3(0.18, 0.26, 0.12)) * (1.0 + d.z * 0.45 + (macro - 0.5) * 0.2);
      bump = d.xy; bs = 0.5; rough = 0.95;
    } else if (m == 0 || m == 27 || m == 45) {
      vec3 d1 = det(3.0, wuv, 5.0), d2 = det(3.0, wuv.yx, 23.0);
      vec3 g1 = lin(vec3(0.31, 0.39, 0.21)), g2 = lin(vec3(0.40, 0.43, 0.24));
      float var = uCine > 0.5 ? 1.0 : 0.45;
      alb = mix(g1, g2, clamp(0.5 + (macro - 0.5) * 2.2 * var, 0.0, 1.0));
      alb *= 1.0 + (fbm(vP.xz * 0.11) - 0.5) * 0.35 * var;
      alb = mix(alb, lin(vec3(0.31, 0.41, 0.20)), gm.g * 0.6);
      alb = mix(alb, lin(vec3(0.24, 0.29, 0.17)), gm.b * 0.8);
      if (m == 27) alb = lin(vec3(0.33, 0.47, 0.22)) * (0.95 + 0.08 * step(0.5, fract(uv.x / 12.0)));
      alb *= 1.0 + (d1.z * 0.6 + d2.z * 0.4) * 1.1;
      bump = d1.xy; bs = 0.6; rough = 0.95;
    } else if (m == 7 || m == 23 || m == 28 || m == 44 || m == 46) {
      vec3 d = det(5.0, wuv, 6.0);
      alb = lin(vec3(0.34, 0.34, 0.35)) * (1.0 + d.z * 0.5 + (macro - 0.5) * 0.3);
      bump = d.xy; bs = 0.5; rough = 0.8; wetK = 1.0;
      float mk = 0.0;
      if (m == 28 || m == 44) {
        float yl = line(abs(uv.x) - 0.15, 0.06, aa);
        alb = mix(alb, lin(vec3(0.85, 0.65, 0.2)), yl * 0.85);
      }
      if (m == 44) {
        // Four-lane arterial: dashed lane lines and solid edge lines.
        mk = max(line(abs(uv.x) - 3.6, 0.07, aa) * step(fract(uv.y / 12.0), 0.3), line(abs(uv.x) - 6.2, 0.07, aa));
      } else if (m == 23) {
        float row = mod(uv.y - 0.4, 18.1);
        mk = line(mod(uv.x - 0.65 + 1.35, 2.7) - 1.35, 0.06, aa) * step(row, 11.2);
      }
      alb = mix(alb, lin(vec3(0.85)), mk * 0.8);
    } else if (m == 8 || m == 9 || m == 29) {
      vec3 d = det(4.0, wuv, 6.0);
      alb = lin(m == 29 ? vec3(0.55, 0.54, 0.52) : vec3(0.66, 0.64, 0.60)) * (1.0 + d.z * 0.35 + (macro - 0.5) * 0.2);
      if (m == 9) { vec2 q = abs(fract(vP.xz / 1.5) - 0.5); alb *= 1.0 - 0.18 * line(0.5 - max(q.x, q.y), 0.01, aa / 1.5); }
      else if (m == 8) alb *= 1.0 - 0.15 * line(fract(uv.y / 1.8) - 0.5, 0.006, aa / 1.8);
      bump = d.xy; bs = 0.6; rough = 0.85; wetK = 0.8;
    } else if (m == 48) {
      // Herringbone brick pavers.
      vec3 d = det(1.0, wuv, 3.0);
      vec2 p = mat2(0.7071, 0.7071, -0.7071, 0.7071) * uv / 0.16;
      vec2 c = floor(p);
      float k = mod(c.x + c.y, 4.0);
      vec2 o = k < 2.0 ? vec2(k, 0.0) : vec2(0.0, k - 2.0);
      vec2 sz = k < 2.0 ? vec2(2.0, 1.0) : vec2(1.0, 2.0);
      vec2 f = (fract(p) + o) / sz, e = min(f, 1.0 - f) * sz * 0.16;
      float fade = 1.0 - smoothstep(0.03, 0.14, aa);
      float r = h21(c - o) - 0.5;
      alb = lin(vec3(0.52, 0.30, 0.26)) * (1.0 + r * 0.45 * fade + d.z * 0.35 + (macro - 0.5) * 0.2);
      alb *= 1.0 - 0.35 * line(min(e.x, e.y), 0.006, aa) * fade;
      bump = d.xy; bs = 0.6; wetK = 0.8;
    } else if (m == 47 || m == 49 || m == 52 || m == 53) {
      vec3 d = det(4.0, wuv, 5.0);
      vec3 base = m == 49 ? vec3(0.42, 0.46, 0.50) : m == 52 ? vec3(0.66, 0.64, 0.61) : m == 53 ? vec3(0.64, 0.62, 0.58) : vec3(0.68, 0.67, 0.64);
      vec2 b = m == 52 ? blocks(uv, vec2(0.9, 0.6), 0.5, aa) : m == 49 ? blocks(uv, vec2(0.9, 0.45), 0.5, aa) : blocks(uv, vec2(m == 53 ? 3.5 : 1.8), 0.0, aa);
      alb = lin(base) * (1.0 + d.z * 0.3 + b.x * (m == 52 || m == 49 ? 0.16 : 0.06) + (macro - 0.5) * 0.15) * (1.0 - 0.3 * b.y);
      bump = d.xy; bs = 0.5; wetK = 0.8;
    } else if (m == 50) {
      vec3 d = det(5.0, wuv, 1.5);
      alb = lin(vec3(0.30, 0.23, 0.17)) * (1.0 + d.z * 0.8 + (vn(vP.xz * 6.0) - 0.5) * 0.4);
      bump = d.xy; rough = 1.0;
    } else if (m == 51 || m == 80) {
      vec3 d = det(5.0, wuv, 6.0);
      alb = lin(m == 80 ? vec3(0.86, 0.62, 0.16) : vec3(0.86)) * (1.0 + d.z * 0.25);
      rough = 0.7; wetK = 1.0;
    } else if (m == 81) {
      // Cobble / gravel strip.
      vec3 d = det(0.0, wuv, 2.0);
      vec2 b = blocks(uv, vec2(0.22, 0.16), 0.5, aa);
      alb = lin(vec3(0.58, 0.57, 0.55)) * (1.0 + b.x * 0.5 + d.z * 0.5) * (1.0 - 0.4 * b.y);
      bump = d.xy; wetK = 0.6;
    } else if (m == 21) {
      // Herringbone brick pavers for main-campus walks (MAT_BRICKPATH).
      // Same pattern as m==48; slightly warmer mortar so ribbons read as brick, not asphalt.
      vec3 d = det(1.0, wuv, 3.0);
      vec2 p = mat2(0.7071, 0.7071, -0.7071, 0.7071) * uv / 0.16;
      vec2 c = floor(p);
      float k = mod(c.x + c.y, 4.0);
      vec2 o = k < 2.0 ? vec2(k, 0.0) : vec2(0.0, k - 2.0);
      vec2 sz = k < 2.0 ? vec2(2.0, 1.0) : vec2(1.0, 2.0);
      vec2 f = (fract(p) + o) / sz, e = min(f, 1.0 - f) * sz * 0.16;
      float fade = 1.0 - smoothstep(0.03, 0.14, aa);
      float r = h21(c - o) - 0.5;
      alb = lin(vec3(0.52, 0.30, 0.26)) * (1.0 + r * 0.45 * fade + d.z * 0.35 + (macro - 0.5) * 0.2);
      alb *= 1.0 - 0.35 * line(min(e.x, e.y), 0.006, aa) * fade;
      // Pale soldier-course edge: outer ~18 cm of a typical ~1.1 m half-width ribbon.
      float side = smoothstep(0.88, 1.02, abs(uv.x));
      alb = mix(alb, lin(vec3(0.62, 0.60, 0.56)), side * 0.9 * fade);
      bump = d.xy; bs = 0.65; wetK = 0.8;
    } else if (m == 22) {
      vec3 d = det(5.0, wuv, 3.0);
      alb = lin(vec3(0.45, 0.42, 0.39)) * (1.0 + d.z * 0.9);
      float tie = step(fract(uv.y / 0.6), 0.4) * step(abs(uv.x), 1.3);
      alb = mix(alb, lin(vec3(0.3, 0.25, 0.21)), tie * 0.7 * (1.0 - smoothstep(0.2, 0.6, aa)));
      float rail = line(abs(uv.x) - 0.72, 0.05, aa);
      alb = mix(alb, lin(vec3(0.7)), rail);
      bump = d.xy; rough = mix(0.9, 0.3, rail);
    } else if (m == 10) {
      alb = lin(vec3(0.12, 0.2, 0.2));
      vec2 w = vP.xz * 1.3;
      bump = vec2(vn(w + uTime * 0.6) - 0.5, vn(w * 1.7 - uTime * 0.5) - 0.5);
      bs = 0.25; rough = 0.08; refl = 1.0; glass = 1.0;
    } else {
      vec2 p = uv, q = abs(uv);
      float mk = 0.0;
      if (m == 24) {
        alb = lin(vec3(0.25, 0.45, 0.22)) * (0.9 + 0.12 * step(0.5, fract(p.x / 9.144)));
        if (q.x > 45.72) alb = lin(vec3(0.1, 0.2, 0.45));
        mk = max(rectLine(p, vec2(54.86, 24.38), 0.15, aa), line(mod(p.x + 2.286, 4.572) - 2.286, 0.08, aa) * step(q.x, 46.0));
        mk = max(mk, line(q.y - 6.1, 0.3, aa) * step(fract(p.x / 0.9144), 0.15) * step(q.x, 45.7));
      } else if (m == 25) {
        alb = max(q.x - 11.89, q.y - 5.49) < 0.0 ? lin(vec3(0.25, 0.4, 0.58)) : lin(vec3(0.3, 0.45, 0.35));
        mk = max(rectLine(p, vec2(11.89, 5.49), 0.05, aa), line(q.y - 4.11, 0.05, aa));
        mk = max(mk, max(line(q.x - 6.4, 0.05, aa) * step(q.y, 4.11), line(p.y, 0.05, aa) * step(q.x, 6.4)));
        mk = max(mk, line(p.x, 0.08, aa));
      } else {
        alb = lin(vec3(0.55, 0.36, 0.3));
        mk = max(rectLine(p, vec2(14.0, 7.5), 0.05, aa), max(line(p.x, 0.05, aa), line(length(p) - 1.8, 0.05, aa)));
        mk = max(mk, line(length(vec2(q.x - 12.4, p.y)) - 6.0, 0.05, aa));
        mk = max(mk, rectLine(vec2(q.x - 11.1, p.y), vec2(2.9, 2.4), 0.05, aa));
      }
      alb = mix(alb, lin(vec3(0.92)), mk * 0.9);
      rough = 0.8; wetK = 0.7;
    }
    if (uWet > 0.0 && m != 10) {
      float pud = smoothstep(0.52, 0.6, fbm(vP.xz * 0.18)) * wetK;
      alb *= mix(0.8, 0.55, wetK);
      rough = mix(mix(rough, 0.35, wetK), 0.05, pud);
      refl = max(wetK * 0.25, pud * 0.8);
      glass = refl;
      bump *= 1.0 - pud;
    }
  } else {
    vec3 d = vec3(0.0);
    if (m == 1 || m == 11 || m == 16) {
      d = det(0.0, uv, m == 11 ? 4.0 : 5.0);
      float row = floor(uv.y / 0.45);
      float blk = (h21(vec2(floor(uv.x / 0.9 + h21(vec2(row, 1.0))), row)) - 0.5) * (1.0 - smoothstep(0.2, 0.8, aa));
      float mac = vn(uv * 0.25 + sd * 50.0) - 0.5;
      vec3 base = m == 1 ? lin(mix(vec3(0.56, 0.54, 0.50), vec3(0.62, 0.59, 0.54), sd))
                : m == 11 ? lin(vec3(0.70, 0.67, 0.61)) : lin(vec3(0.47, 0.47, 0.47));
      alb = base * (1.0 + blk * (m == 1 ? 0.2 : 0.4) + mac * 0.18 + d.z * (m == 1 ? 0.4 : 0.55));
      if (m == 16) alb *= mix(vec3(0.86, 0.95, 1.10), vec3(1.22, 1.04, 0.82), clamp(blk * 1.6 + d.z * 0.6 + 0.4, 0.0, 1.0));
      if (m == 11) alb *= mix(vec3(0.95, 0.98, 1.03), vec3(1.1, 1.0, 0.88), clamp(blk + 0.5, 0.0, 1.0));
      bump = d.xy;
    } else if (m == 2 || m == 63) {
      // 2 = red brick, 63 = buff / tan brick (same PBR brick map, warmer albedo).
      d = det(1.0, uv, 3.0);
      vec3 br = m == 63
        ? mix(vec3(0.72, 0.58, 0.42), vec3(0.78, 0.64, 0.48), sd)
        : mix(vec3(0.55, 0.31, 0.25), vec3(0.60, 0.37, 0.29), sd);
      alb = lin(br) * (1.0 + d.z * 0.45 + (vn(uv * 0.3 + sd * 9.0) - 0.5) * 0.2);
      bump = d.xy;
    } else if (m == 3 || m == 39) {
      alb = lin(m == 3 ? vec3(0.86, 0.84, 0.79) : vec3(0.80, 0.80, 0.78)) * (0.96 + 0.08 * vn(uv * 0.5));
    } else if (m == 4) {
      d = det(4.0, uv, 8.0);
      alb = lin(vec3(0.68, 0.67, 0.64)) * (1.0 + d.z * 0.3); bump = d.xy * 0.5;
    } else if (m == 5 || m == 6) {
      d = det(2.0, uv, 4.0);
      vec3 base = m == 5 ? lin(mix(vec3(0.36, 0.37, 0.40), vec3(0.44, 0.44, 0.45), sd)) : lin(vec3(0.56, 0.38, 0.31));
      alb = base * (1.0 + d.z * 0.6 + (vn(uv * 0.2 + sd * 7.0) - 0.5) * 0.2);
      bump = d.xy; rough = clamp(0.55 + d.z * 0.3, 0.3, 0.9); wetK = 1.0;
    } else if (m == 20) {
      d = det(4.0, uv, 12.0);
      alb = lin(sd < 0.5 ? vec3(0.50, 0.50, 0.49) : vec3(0.58, 0.58, 0.56)) * (1.0 + d.z * 0.5 + (vn(uv * 0.15) - 0.5) * 0.15);
      bump = d.xy * 0.5; wetK = 0.8;
    } else if (m == 12) {
      alb = glc; glass = 1.0; refl = 0.5; rough = 0.1;
      if (uNight > 0.0) {
        // Hand-modelled glass stays lit, varying gently by floor so single windows never split.
        float rr = h21(vec2(floor(uv.y / 4.5), sd * 57.0));
        emit = mix(K2200, K2700, rr) * uNight * (vRes > 0.5 ? 1.15 : 1.0) * (0.35 + 0.35 * h21(floor(uv / vec2(1.6, 2.4))));
      }
    } else if (m == 35) {
      float r = h21(floor(uv * 3.0));
      vec3 tint = r < 0.4 ? vec3(0.2, 0.3, 0.6) : r < 0.7 ? vec3(0.6, 0.2, 0.18) : vec3(0.7, 0.55, 0.2);
      alb = mix(lin(vec3(0.36, 0.37, 0.35)), lin(tint), 0.04); glass = 0.6; rough = 0.25;
      // Interior tungsten light through the coloured panes.
      vec3 pane = r < 0.4 ? vec3(0.22, 0.30, 0.75) : r < 0.7 ? vec3(0.90, 0.20, 0.14) : vec3(1.0, 0.72, 0.30);
      emit = mix(pane * K2700, K2200, 0.18) * uNight * 1.0;
    } else if (m == 13) { alb = lin(vec3(0.66, 0.68, 0.70)); rough = 0.4; }
    else if (m == 15) alb = trim;
    else if (m == 40) { d = det(4.0, uv, 4.0); alb = lin(vec3(0.80, 0.77, 0.70)) * (1.0 + d.z * 0.15); }
    else if (m == 17) { d = det(2.0, uv, 3.0); alb = lin(vec3(0.46, 0.47, 0.48)) * (1.0 + d.z * 0.3); bump = d.xy * 0.5; rough = 0.6; }
    else if (m == 18) { alb = lin(vec3(0.95, 0.75, 0.3)); rough = 0.25; emit = alb * 0.15 * (1.0 - uNight); }
    else if (m == 19) alb = lin(vec3(0.30, 0.20, 0.14)) * (0.85 + 0.3 * vn(uv * vec2(8.0, 0.7)));
    else if (m == 30) alb = lin(vec3(0.90, 0.89, 0.86)) * (0.93 + 0.1 * fbm(uv * vec2(1.5, 6.0)));
    else if (m == 31) { alb = lin(vec3(0.17, 0.17, 0.18)) * (0.8 + 0.5 * fbm(uv * 3.0)); rough = 0.35; }
    else if (m == 32) { alb = lin(vec3(0.2, 0.2, 0.21)); rough = 0.5; }
    else if (m == 33) alb = mix(lin(vec3(0.4, 0.5, 0.18)), lin(vec3(0.6, 0.55, 0.2)), fbm(uv));
    else if (m == 34) alb = lin(vec3(0.66, 0.67, 0.68));
    else if (m == 36) alb = lin(vec3(0.60, 0.58, 0.53)) * mix(0.8, 0.5 + 0.5 * step(0.3, fract(uv.y * 2.2)), 1.0 - smoothstep(0.15, 0.4, aa));
    else if (m == 43) alb = lin(vec3(0.40, 0.38, 0.35));
    else if (m == 37) alb = lin(vec3(0.2, 0.3, 0.55)) * (0.85 + 0.3 * step(0.5, fract(uv.x / 10.0)));
    else if (m == 38) {
      vec2 f = vec2(uv.x / 3.0, (uv.y - 11.9) / 1.9);
      alb = fract(f.y * 6.5) < 0.5 ? lin(vec3(0.7, 0.1, 0.15)) : lin(vec3(0.92));
      if (f.x < 0.4 && f.y > 0.46) alb = lin(vec3(0.15, 0.2, 0.45));
    }
    else if (m == 41) { alb = lin(vec3(0.3, 0.3, 0.31)); rough = 0.4; }
    else if (m == 42) { alb = lin(vec3(0.55, 0.36, 0.27)); rough = 0.45; }
    else if (m == 54) { d = det(4.0, uv, 3.0); alb = lin(vec3(0.66, 0.66, 0.65)) * (1.0 + d.z * 0.3); }
    else if (m == 55) {
      // Coursed fieldstone.
      d = det(0.0, uv, 4.0);
      vec2 q = uv + (vec2(vn(uv * 3.0), vn(uv * 3.0 + 9.0)) - 0.5) * 0.08;
      float row = floor(q.y / 0.28);
      float wdt = 0.4 + 0.4 * h21(vec2(row, 5.0));
      vec2 b = blocks(q + vec2(h21(vec2(row, 2.0)) * 7.0, 0.0), vec2(wdt, 0.28), 0.0, aa);
      alb = lin(mix(vec3(0.46, 0.48, 0.51), vec3(0.62, 0.56, 0.48), b.x * 1.6 + 0.4)) * (1.0 + d.z * 0.5 + b.x * 0.3);
      alb = mix(alb, lin(vec3(0.62, 0.61, 0.58)), b.y * 0.7);
      bump = d.xy;
    }
    else if (m >= 56 && m <= 59) {
      float leaf = vn(uv * 9.0) * 0.6 + vn(uv * 23.0) * 0.4;
      vec3 g = lin(vec3(0.20, 0.30, 0.13)) * (0.55 + 0.9 * leaf);
      if (m == 57) g = lin(vec3(0.36, 0.40, 0.22)) * (0.6 + 0.8 * vn(uv * vec2(30.0, 3.0)));
      if (m == 58) g = mix(g, lin(h21(floor(vP.xz * 0.7)) < 0.5 ? vec3(0.85, 0.45, 0.55) : vec3(0.92, 0.88, 0.80)), step(0.58, vn(uv * 14.0)));
      if (m == 59) g = mix(g * 1.2, lin(vec3(0.52, 0.45, 0.75)), step(0.55, vn(uv * 12.0)) * 0.8);
      alb = g; ao = 0.6 + 0.4 * clamp(gn.y, 0.0, 1.0); rough = 0.9;
    }
    else if (m == 60) { alb = lin(vec3(0.85, 0.82, 0.72)); emit = K2700 * uNight * 5.0; rough = 0.3; }
    else if (m == 61) {
      alb = lin(vec3(0.80, 0.77, 0.70));
      vec2 p = (uv - vec2(0.08, 0.25)) / vec2(0.84, 0.5);
      float x = p.x * 5.0, i = floor(x);
      vec2 q = vec2(fract(x) * 1.25 - 0.12, p.y);
      float ink = i == 0.0 ? digit(q, 6) : i == 1.0 ? digit(q, 127) : i == 3.0 ? digit(q, 102) : i == 4.0 ? digit(q, 91) : 0.0;
      if (i == 2.0) { vec2 e = (vec2(fract(x), p.y) - 0.5) * vec2(1.0, 0.9); ink = line(length(e) - 0.38, 0.05, 0.03); }
      vec2 fr = abs(uv - 0.5) * vec2(3.4, 1.0);
      ink = max(ink, rectLine(fr, vec2(1.6, 0.42), 0.015, 0.01));
      alb *= 1.0 - 0.45 * ink;
    }
    else if (m == 62) { d = det(4.0, uv, 6.0); alb = lin(vec3(0.72, 0.70, 0.66)) * (1.0 + d.z * 0.25); }
    else if (m == 64) {
      // Tan coursed ashlar of John Barry Hall: buff and ochre blocks in pale mortar.
      d = det(0.0, uv, 4.0);
      vec2 q = uv + (vec2(vn(uv * 3.0), vn(uv * 3.0 + 9.0)) - 0.5) * 0.05;
      float row = floor(q.y / 0.26);
      float wdt = 0.45 + 0.45 * h21(vec2(row, 5.0));
      vec2 b = blocks(q + vec2(h21(vec2(row, 2.0)) * 7.0, 0.0), vec2(wdt, 0.26), 0.0, aa);
      float mac = vn(uv * 0.6) - 0.5;
      alb = lin(mix(vec3(0.60, 0.53, 0.43), vec3(0.76, 0.66, 0.51), clamp(b.x * 1.5 + 0.5 + mac * 0.5, 0.0, 1.0))) * (1.0 + d.z * 0.45 + b.x * 0.35);
      alb = mix(alb, lin(vec3(0.74, 0.71, 0.64)), b.y * 0.65);
      bump = d.xy; rough = 0.88;
    }
    else if (m == 65 || m == 66) {
      // Monument sign: 65 pale cast stone, 66 navy letters. uv.y is height above
      // the ground uplights, whose wash fades up the face.
      d = det(4.0, uv, 3.0);
      alb = m == 65 ? lin(vec3(0.84, 0.81, 0.74)) * (1.0 + d.z * 0.15) : lin(vec3(0.05, 0.11, 0.28));
      rough = m == 65 ? 0.7 : 0.35;
      float wash = exp(-max(uv.y - 0.3, 0.0) * 0.75) * (0.75 + 0.25 * cos(uv.x * 2.6));
      emit = alb * K2700 * uNight * wash * 2.2;
    }
    // Traffic hardware at Lancaster & Ithan.
    else if (m == 82) { alb = lin(vec3(0.93, 0.68, 0.10)); rough = 0.45; }
    else if (m == 83) { alb = lin(vec3(0.9, 0.1, 0.05)); emit = vec3(4.0, 0.25, 0.1); }
    else if (m == 84) { alb = lin(vec3(0.1, 0.9, 0.6)); emit = vec3(0.1, 3.2, 1.6); }
    else if (m == 85) { alb = lin(vec3(0.95, 0.5, 0.1)); emit = vec3(3.0, 1.1, 0.15); }
    else if (m == 86) { alb = lin(vec3(0.08, 0.25, 0.62)); rough = 0.5; }
    else if (m == 87) { alb = lin(vec3(0.94)); rough = 0.5; }
    else if (m == 88) { alb = lin(vec3(0.10, 0.10, 0.11)); rough = 0.3; }
    else if (m == 89) {
      float leaf = vn(uv * 9.0) * 0.6 + vn(uv * 23.0) * 0.4;
      alb = mix(lin(vec3(0.22, 0.32, 0.14)) * (0.55 + 0.9 * leaf), lin(vec3(0.94, 0.93, 0.9)), step(0.4, vn(uv * 14.0)));
      ao = 0.6 + 0.4 * clamp(gn.y, 0.0, 1.0); rough = 0.9;
    }
    else if (m >= 90 && m <= 94) {
      vec4 l = signalLens(float(m), uv, L);
      alb = vec3(0.015) + l.rgb * l.a * 0.5;
      emit = l.rgb * l.a * mix(1.6, 2.5, uNight); rough = 0.3;
    }
    else if (m == 95) { alb = lin(vec3(0.85, 0.62, 0.12)); rough = 0.5; }

    if (kind > 0 && L > 1.8) {
      float bay = m == 39 ? 3.0 : 3.4;
      float nb = max(1.0, floor((L - 0.8) / bay));
      float bw = (L - 0.8) / nb;
      float x = uv.x - 0.4;
      float ci = floor(x / bw);
      vec2 q = vec2(x - ci * bw - bw * 0.5, uv.y);
      float inside = step(0.0, x) * step(x, L - 0.8);
      float waa = aa + 0.01;
      if (kind == 2) {
        float w = boxm(vec2(q.x, mod(uv.y, 3.2)), vec2(-bw * 0.46, 1.1), vec2(bw * 0.46, 2.6), waa) * inside;
        alb = mix(alb, vec3(0.04), w);
        emit = K3000 * w * uNight * (0.07 + 0.06 * step(0.5, fract(uv.x / 9.0)));
      } else {
        float nf = max(1.0, floor((H - 1.0) / 3.5 + 0.3));
        float fh = (H - 1.2) / nf;
        float y = uv.y - 0.6;
        float fi = floor(y / fh);
        q.y = y - fi * fh;
        float ok = inside * step(0.0, y) * step(fi, nf - 0.5);
        float hw = min(m == 3 ? 0.6 : m == 39 ? 1.1 : 0.85, bw * 0.34);
        float y0 = fh * 0.24, y1 = fh * 0.80;
        float fr = boxm(q, vec2(-hw - 0.15, y0 - 0.2), vec2(hw + 0.15, y1 + 0.15), waa) * ok;
        float w = boxm(q, vec2(-hw, y0), vec2(hw, y1), waa) * ok;
        float r = h21(vec2(ci + sd * 91.0, fi + floor(L)));
        vec3 g = glc * (0.75 + 0.6 * r);
        if (r > 0.8) g = mix(g, lin(vec3(0.62, 0.60, 0.55)), step(mix(y0, y1, fract(r * 7.0)), q.y) * 0.7);
        g *= 1.0 - 0.5 * smoothstep(y1 - 0.45, y1, q.y);
        float mull = max(line(q.x, 0.04, waa), line(q.y - (y0 + y1) * 0.5, 0.04, waa));
        vec3 frc = m == 3 ? lin(vec3(0.25, 0.26, 0.27)) : trim;
        alb = mix(alb, frc, fr * 0.9);
        alb = mix(alb, mix(g, frc, mull * 0.4), w);
        glass = w * (1.0 - mull);
        bump *= 1.0 - fr;
        rough = mix(rough, 0.15, w);
        if (uNight > 0.0) {
          float lr = h21(vec2(ci * 1.7 + sd * 131.0, fi * 3.1 + floor(L) * 0.37));
          float on = step(lr, litShare(vRes, H, sd));
          float k = fract(lr * 17.31 + r);
          // Windows come on one by one through dusk.
          float t0 = fract(lr * 41.7) * 0.6;
          on *= smoothstep(t0, t0 + 0.4, uNight);
          float shadeK = r > 0.8 ? mix(1.0, 0.55, step(mix(y0, y1, fract(r * 7.0)), q.y)) : 1.0;
          float grad = mix(1.1, 0.75, clamp((q.y - y0) / (y1 - y0), 0.0, 1.0));
          emit = mix(K2200, K3000, k * k) * glass * on * shadeK * grad * (0.4 + 0.6 * fract(k * 7.13));
        }
      }
      ao = mix(0.6, 1.0, smoothstep(0.0, 4.0, uv.y)) * mix(1.0, 0.75, smoothstep(H - 1.2, H, uv.y));
    } else if (abs(gn.y) < 0.5 && vEx.y > 0.5) {
      ao = mix(0.65, 1.0, smoothstep(0.0, 4.0, uv.y));
    }
    if (uWet > 0.0 && wetK > 0.0) { alb *= 0.7; rough = 0.3; refl = 0.2; }
  }

  // Winter snow buildup on grass and roofs (roofs = upward-facing slate/tile mats).
  if (uSnow > 0.05) {
    float cover = 0.0;
    if (ground && (m == 0 || m == 27 || m == 45)) {
      cover = uSnow * (0.55 + 0.45 * smoothstep(0.35, 0.7, fbm(vP.xz * 0.08)));
    } else if (!ground && gn.y > 0.55 && (m == 5 || m == 6 || m == 17 || m == 20)) {
      cover = uSnow * (0.65 + 0.35 * smoothstep(0.4, 0.75, fbm(vP.xz * 0.15 + vP.y)));
      cover *= smoothstep(0.45, 0.85, gn.y);
    }
    if (cover > 0.0) {
      vec3 snowAlb = lin(vec3(0.92, 0.94, 0.97));
      alb = mix(alb, snowAlb, cover);
      rough = mix(rough, 0.55, cover);
      refl = mix(refl, 0.12, cover);
      wetK = mix(wetK, 0.0, cover);
    }
  }

  // Fine roughness variation on desktop; phones keep the base value.
  if (uDetail > 0.5) {
    float rv = (fbm(vP.xz * 0.35 + vP.y * 0.2) - 0.5) * 0.14;
    rough = clamp(rough + rv, 0.02, 1.0);
  }

  if (uBump > 0.0) {
    vec3 T = ground ? vec3(1, 0, 0) : normalize(cross(vec3(0, 1, 0.001), gn));
    vec3 B = cross(gn, T);
    float k = bs * uBump * (1.0 - smoothstep(150.0, 600.0, dist));
    n = normalize(gn + (T * bump.x + B * bump.y) * k);
  } else if (m == 10) {
    n = normalize(gn + vec3(bump.x, 0.0, bump.y) * bs);
  }
  float sh = dot(gn, uSun) > 0.0 ? shadow(vP, gn) : 0.0;
  vec3 c = shade(alb, n, vP, ao, rough, sh);
  if (ground) c *= mix(1.0, ao, 0.35);
  if (glass > 0.0) {
    vec3 r = reflect(-V, n);
    float f = 0.05 + 0.75 * pow(1.0 - max(dot(V, n), 0.0), 4.0);
    // HDRI reflections when skies are loaded (full desktop); phones keep a flat tint.
    vec3 e = uHasSky > 0.5 ? env(r, 2.0 + rough * 8.0) : uSky * 1.3;
    e = mix(uBounce * 0.6, e, smoothstep(-0.25, 0.15, r.y + (ground ? 0.3 : 0.1)));
    c += e * f * glass * (uHasSky > 0.5 ? 1.0 : 0.8);
  }
  if (uNight > 0.0) {
    if (ground && uWet > 0.0 && wetK > 0.0) {
      float gloss = smoothstep(0.3, 0.8, refl);
      float rip = vn(vP.xz * vec2(1.3, 2.1)) - 0.5;
      float fade = (1.0 - 0.7 * smoothstep(120.0, 450.0, dist)) * wetK * wetK;
      c += K2200 * wetLamps(vP, V, bump + rip, gloss) * fade * uWet * uNight * mix(0.22, 0.4, gloss) * (1.0 - uSnow);
    } else if (!ground && vEx.y > 0.5 && uFlood[0].w > 0.0) {
      c += alb * churchFlood(vP, n) * uNight * ao * (1.0 - min(glass * 1.6, 1.0));
    }
  }
  c += emit;
  float sel = (uSel > 0.5 && abs(vEx.y - uSel) < 0.5) ? 1.0 : 0.0;
  if (sel > 0.5) c = mix(c, c * vec3(1.35, 1.05, 0.7) + vec3(0.05, 0.025, 0.0) * (lum(uSky) + 0.2), 0.8);
  oCol = vec4(fog(c, vP), 1.0);
  oAux = vec4(0.0, 0.0, refl, sel);
}`;

// Cheap shading for software rasterisers, which pay for every branch of MESH_FS.
const LOW_FS = `#version 300 es
precision highp float;
${WARM}
in vec3 vP; in vec3 vN; in vec2 vUv; flat in vec4 vEx; flat in float vRes;
uniform vec3 uSun, uSunC, uSky, uHaze, uCam, uMoon, uMoonC;
uniform float uSel, uNight;
${SIGNAL}
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;
void main(){
  float kind = floor((vEx.x + 0.5) / 100.0);
  float m = floor(vEx.x + 0.5) - kind * 100.0;
  vec3 n = normalize(vN);
  vec3 alb = vec3(0.30, 0.28, 0.25);
  if (m == 0.0 || m == 27.0 || m == 45.0) alb = vec3(0.09, 0.14, 0.04);
  else if (m == 33.0) alb = vec3(0.06, 0.10, 0.04);
  else if (m == 14.0) alb = vec3(0.28, 0.20, 0.12);
  else if (m == 6.0) alb = vec3(0.42, 0.14, 0.08);
  else if (m == 7.0 || m == 23.0 || m == 28.0 || m == 44.0 || m == 46.0) alb = vec3(0.10);
  else if (m == 8.0 || m == 9.0 || m == 29.0 || m == 47.0 || (m >= 52.0 && m <= 54.0) || m == 62.0) alb = vec3(0.38, 0.36, 0.32);
  else if (m == 2.0 || m == 21.0 || m == 48.0) alb = vec3(0.28, 0.11, 0.07);
  else if (m == 63.0) alb = vec3(0.42, 0.32, 0.22);
  else if (m == 64.0) alb = vec3(0.42, 0.32, 0.19);
  else if (m == 65.0) alb = vec3(0.67, 0.62, 0.51);
  else if (m == 66.0) alb = vec3(0.01, 0.02, 0.07);
  else if (m == 49.0) alb = vec3(0.15, 0.18, 0.21);
  else if (m == 50.0) alb = vec3(0.08, 0.05, 0.03);
  else if (m == 51.0 || m == 61.0) alb = vec3(0.7);
  else if (m >= 56.0 && m <= 59.0) alb = vec3(0.05, 0.09, 0.03);
  else if (m == 80.0 || m == 82.0) alb = vec3(0.8, 0.45, 0.03);
  else if (m == 81.0) alb = vec3(0.28);
  else if (m == 83.0) alb = vec3(1.5, 0.1, 0.05);
  else if (m == 84.0) alb = vec3(0.1, 1.3, 0.6);
  else if (m == 85.0) alb = vec3(1.3, 0.5, 0.05);
  else if (m == 86.0) alb = vec3(0.02, 0.07, 0.35);
  else if (m == 87.0) alb = vec3(0.85);
  else if (m == 88.0) alb = vec3(0.02);
  else if (m == 89.0) alb = vec3(0.4, 0.45, 0.35);
  else if (m == 18.0) alb = vec3(0.8, 0.5, 0.1);
  else if (m == 5.0 || m == 17.0) alb = vec3(0.13, 0.14, 0.16);
  else if (m == 3.0 || m == 39.0 || m == 40.0 || m == 15.0 || m == 30.0) alb = vec3(0.62, 0.60, 0.55);
  else if (m == 12.0 || m == 35.0) alb = vec3(0.04, 0.05, 0.07);
  else if (m == 10.0) alb = vec3(0.03, 0.08, 0.10);
  else if (m == 24.0) alb = vec3(0.06, 0.17, 0.05);
  else if (m == 25.0) alb = vec3(0.08, 0.15, 0.25);
  else if (m == 31.0 || m == 32.0 || m == 19.0) alb = vec3(0.05, 0.04, 0.04);
  else if (m == 95.0) alb = vec3(0.7, 0.35, 0.02);
  else if (m >= 90.0 && m <= 94.0) alb = vec3(0.02);
  vec2 q = fract(vUv / vec2(3.4, 3.5));
  float w = step(0.5, kind) * step(0.28, q.x) * step(q.x, 0.72) * step(0.25, q.y) * step(q.y, 0.8);
  alb = mix(alb, vec3(0.04, 0.05, 0.07), w);
  alb = mix(alb, vec3(dot(alb, vec3(0.2126, 0.7152, 0.0722))), uNight * 0.6);
  vec3 c = alb * (uSunC * max(dot(n, uSun), 0.0) + uSky * (0.8 + 0.2 * n.y) + uMoonC * max(dot(n, uMoon), 0.0));
  vec3 hq = fract(vec3((floor(vUv / vec2(3.4, 3.5)) + vEx.y * 7.0 + floor(vEx.z)).xyx) * 0.1031);
  hq += dot(hq, hq.yzx + 33.33);
  float lr = fract((hq.x + hq.y) * hq.z);
  float lit = w * step(lr, litShare(vRes, vEx.w, 0.5));
  if (m == 12.0 || m == 35.0) lit = 0.6;
  if (m == 60.0) lit = 4.0;
  if (m == 65.0) lit = 1.2;
  c += K2700 * lit * uNight * 0.8;
  if (m >= 90.0 && m <= 94.0) { vec4 l = signalLens(m, vUv, vEx.z); c += l.rgb * l.a * 1.5; }
  float sel = step(0.5, uSel) * step(abs(vEx.y - uSel), 0.5);
  c = mix(c, c * vec3(1.35, 1.05, 0.7) + vec3(0.05, 0.025, 0.0), sel * 0.8);
  float f = 1.0 - exp(-max(length(vP - uCam) - 900.0, 0.0) * 0.0007);
  oCol = vec4(mix(c, uHaze, f), 1.0);
  oAux = vec4(0.0, 0.0, 0.0, sel);
}`;
const LOW_TREE_FS = `#version 300 es
precision highp float;
in vec3 vP; in vec3 vN; in vec4 vT; uniform sampler2D tLeaf; uniform vec3 uSun, uSunC, uSky, uMoon, uMoonC;
layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oAux;
void main(){
  float a = texture(tLeaf, vT.xy).a;
  if (vT.z >= 0.0 && a < 0.35) discard;
  vec3 alb = vT.z < 0.0 ? vec3(0.09, 0.06, 0.04) : vec3(0.06, 0.10, 0.03) * (0.6 + 0.6 * vT.z);
  oCol = vec4(alb * (uSunC * max(dot(normalize(vN), uSun), 0.0) + uSky + uMoonC * max(dot(normalize(vN), uMoon), 0.0)), 1.0);
  oAux = vec4(0.0);
}`;
const LOW_ACTOR_FS = `#version 300 es
precision highp float;
in vec3 vN; in vec4 vC; uniform vec3 uSun, uSunC, uSky, uMoon, uMoonC; uniform float uNight;
layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oAux;
void main(){
  vec3 n = normalize(vN), alb = vC.rgb * vC.rgb;
  oCol = vec4(alb * (uSunC * max(dot(n, uSun), 0.0) + uSky + uMoonC * max(dot(n, uMoon), 0.0) + 5.0 * uNight * step(1.5, vC.a)), 1.0);
  oAux = vec4(0.0);
}`;

const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP;
void main(){ gl_Position = uVP * vec4(aP, 1.0); }`;
const DEPTH_FS = `#version 300 es
precision mediump float; void main(){}`;

const SKY_FS = `#version 300 es
${COMMON}
in vec2 vUv; uniform mat4 uInvVP;
void main(){
  vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(w.xyz / w.w - uCam);
  vec3 c = env(d, 0.0);
  float s = max(dot(d, uSunSky), 0.0);
  float up = smoothstep(-0.08, 0.02, uSunSky.y);
  // Broad forward scattering plus a small, soft-edged disk.
  vec3 glow = uSunC * up * (pow(s, 16.0) * 0.05 + pow(s, 150.0) * 0.15 + pow(s, 1500.0) * 0.7 + smoothstep(0.9996, 0.99998, s) * 2.5);
  if (uNight > 0.0) {
    float md = max(dot(d, uMoon), 0.0);
    glow += uMoonC * (pow(md, 60.0) * 0.25 + smoothstep(0.99985, 0.99992, md) * 14.0);
  }
  c = mix(uHaze, c, smoothstep(-0.01, 0.05, d.y)) + glow * smoothstep(-0.03, 0.01, d.y);
  oCol = vec4(c, 1.0); oAux = vec4(0.0);
}`;

const TREE_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aT;
layout(location=3) in vec4 iA; layout(location=4) in vec2 iB;
uniform mat4 uVP; uniform float uTime, uWind;
out vec3 vP; out vec3 vN; out vec4 vT;
void main(){
  float a = iB.y * 6.2831; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 p = aP; p.xz = R * p.xz; vec3 n = aN; n.xz = R * n.xz;
  float r = iA.w, h = iB.x;
  vec3 w;
  float tw = r < 2.0 ? r * 0.07 : 0.2 + r * 0.04;
  if (aT.z < 0.0) w = iA.xyz + vec3(p.x * tw, p.y * (h - r * 0.5) - 0.5, p.z * tw);
  else {
    w = iA.xyz + vec3(0.0, h - r * 0.95, 0.0) + p * vec3(r, r * 0.95, r);
    w.x += sin(uTime * 1.3 + iA.x + p.y * 3.0) * 0.06 * uWind;
  }
  vP = w; vN = n; vT = vec4(aT, iB.y);
  gl_Position = uVP * vec4(w, 1.0);
}`;
const TREE_FS = `#version 300 es
${COMMON}
in vec3 vP; in vec3 vN; in vec4 vT; uniform sampler2D tLeaf;
void main(){
  vec3 n = normalize(vN);
  oAux = vec4(0.0);
  if (vT.z < 0.0) { oCol = vec4(fog(shade(lin(vec3(0.33, 0.28, 0.23)), n, vP, 0.7, 0.9, 0.4), vP), 1.0); return; }
  vec4 t = texture(tLeaf, vT.xy);
  if (t.a < 0.35) discard;
  vec3 base = mix(lin(vec3(0.20, 0.28, 0.13)), lin(vec3(0.30, 0.36, 0.17)), fract(vT.w * 7.31));
  base *= 0.85 + 0.3 * vn(vP.xz * 0.9 + vP.y * 0.7);
  vec3 alb = base * (0.45 + 1.1 * t.r) * mix(0.7, 1.1, vT.z);
  float sh = shadow(vP + uSun * 1.5, n);
  float ndl = max(dot(n, uSun) * 0.75 + 0.25, 0.0);
  vec3 c = moonAlb(alb) * (uSunC * ndl * mix(0.15, 1.0, sh) + uSky * vT.z * 0.9);
  if (uNight > 0.0) c += moonAlb(alb) * moonFill(n, min(vT.z, 1.0));
  if (uCine > 0.5) {
    vec3 V = normalize(uCam - vP);
    float back = pow(max(dot(-V, uSun), 0.0), 4.0);
    float thin = smoothstep(0.5, 1.1, vT.z);
    c += alb * vec3(1.4, 1.4, 0.6) * uSunC * (back * 0.9 + 0.05) * thin * mix(0.25, 1.0, sh);
  }
  oCol = vec4(fog(c, vP), 1.0);
}`;
const TREE_DEPTH_FS = `#version 300 es
precision mediump float; in vec4 vT; uniform sampler2D tLeaf;
void main(){ if (vT.z >= 0.0 && texture(tLeaf, vT.xy).a < 0.35) discard; }`;

const ACTOR_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP;
out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vVel;
void main(){
  float c = cos(iA.w), s = sin(iA.w);
  vec3 p = aP * iC.w;
  // Cheap vertex walk cycle for pedestrians (aC.a == 2 or 3 = opposing legs).
  if (aC.a > 1.5) {
    float swing = sin(iC.z) * (aC.a > 2.5 ? 1.0 : -1.0);
    float leg = max(0.85 - p.y, 0.0);
    p.z += swing * leg * 0.42;
    p.y += abs(swing) * leg * 0.06;
  }
  vec3 w = iA.xyz + vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  vP = w; vN = vec3(c * aN.x + s * aN.z, aN.y, -s * aN.x + c * aN.z);
  bool paint = aC.a > 0.5 && aC.a < 1.5;
  vC = vec4(paint ? iB.rgb : aC.rgb, paint ? 1.0 : (aC.a < -0.5 ? 2.0 : 0.0));
  gl_Position = uVP * vec4(w, 1.0);
  vec4 q = uVP * vec4(w + vec3(iC.x, 0.0, iC.y) / 30.0, 1.0);
  vVel = (q.xy / q.w - gl_Position.xy / gl_Position.w) * 0.5;
}`;
const ACTOR_FS = `#version 300 es
${COMMON}
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vVel;
void main(){
  vec3 n = normalize(vN);
  vec3 alb = lin(vC.rgb);
  float sh = shadow(vP, n);
  vec3 c = shade(alb, n, vP, 0.9, vC.a > 0.5 ? 0.35 : 0.8, sh);
  if (vC.a > 0.5 && vC.a < 1.5) {
    vec3 V = normalize(uCam - vP);
    c += env(reflect(-V, n), 3.0) * (0.04 + 0.3 * pow(1.0 - max(dot(V, n), 0.0), 4.0));
  }
  if (vC.a > 1.5) c += alb * uNight * 5.0;
  oCol = vec4(fog(c, vP), 1.0);
  oAux = vec4(vVel, 0.0, 0.0);
}`;

// Soft ground pools under lamps and ahead of headlights.
// Instance iB.xy = ground slope, iB.z = gain.
const POOL_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB;
uniform mat4 uVP; uniform vec3 uEye;
out vec3 vP; out vec4 vC; out vec2 vQ;
void main(){
  float c = cos(iA.w), s = sin(iA.w);
  vec2 o = vec2(c * aP.x + s * aP.z, -s * aP.x + c * aP.z);
  vec3 w = iA.xyz + vec3(o.x, aP.y + dot(o, iB.xy), o.y);
  vP = w; vC = vec4(aC.rgb * iB.z, iB.w); vQ = aN.xy;
  vec3 d = uEye - w; if (uVP[3][3] == 1.0) d.xz = vec2(0.0);
  float l = length(d);
  gl_Position = uVP * vec4(w + d / l * min(l * 0.5, 0.8 + l * 0.04), 1.0);
}`;
const POOL_FS = `#version 300 es
precision highp float;
in vec3 vP; in vec4 vC; in vec2 vQ;
uniform float uNight, uWet, uFog, uFogStart; uniform vec3 uCam, uGain;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oAux;
void main(){
  float r2 = dot(vQ, vQ);
  if (r2 >= 1.0) discard;
  float f = (1.0 - r2) * (1.0 - r2);
  f *= 1.0 / (1.0 + 4.0 * r2);
  vec3 c = vC.rgb * f;
  if (uWet > 0.0) {
    // Wet ground throws a streak of the lamp toward the viewer.
    vec2 toEye = normalize(uCam.xz - vP.xz + 1e-4);
    float a = dot(vQ, toEye), x = dot(vQ, vec2(-toEye.y, toEye.x));
    float streak = exp(-x * x * 60.0) * smoothstep(-0.1, 0.2, a) * (1.0 - r2);
    c += vC.rgb * streak * uWet * vC.a * 6.0;
  }
  float fogK = exp(-max(length(vP - uCam) - uFogStart, 0.0) * 0.0007 * uFog);
  oCol = vec4(c * uGain * uNight * fogK, 0.0);
  oAux = vec4(0.0);
}`;

const ROUTE_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec2 aO; layout(location=2) in vec3 aC;
uniform mat4 uVP; uniform float uWidth; out vec3 vC;
void main(){
  vC = aC;
  float w = uWidth * (aC.z > 0.5 ? 1.5 : 1.0);
  gl_Position = uVP * vec4(aP + vec3(aO.x, 0.0, aO.y) * w, 1.0);
}`;
const ROUTE_FS = `#version 300 es
precision highp float; in vec3 vC; uniform float uGain, uTime, uAlpha;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux;
void main(){
  bool mark = vC.z > 0.5;
  float d = mark ? length(vC.xy) : abs(vC.x);
  if (d > 1.0) discard;
  vec3 hue = vC.z > 1.5 ? vec3(1.0, 0.42, 0.12) : mark ? vec3(0.2, 1.0, 0.5) : vec3(0.02, 0.5, 1.0);
  float core = 1.0 - smoothstep(mark ? 0.3 : 0.16, mark ? 0.38 : 0.26, d);
  float halo = exp(-d * 3.2) * (1.0 - d);
  float pulse = mark ? 1.0 : 0.85 + 0.35 * smoothstep(0.6, 1.0, sin(vC.y * 0.35 - uTime * 4.0));
  vec3 c = mix(hue, mix(hue, vec3(1.0), 0.45), core) * pulse;
  oCol = vec4(c * uGain, clamp(max(core, halo * 1.3), 0.0, 1.0) * uAlpha);
  oAux = vec4(0.0);
}`;

const PART_VS = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC;
uniform mat4 uVP; uniform float uScale; out vec4 vC;
void main(){ gl_Position = uVP * vec4(aP.xyz, 1.0); gl_PointSize = clamp(aP.w * uScale / gl_Position.w, 1.0, 48.0); vC = aC; }`;
const PART_FS = `#version 300 es
precision highp float; in vec4 vC;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux;
void main(){ float a = (1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5))); oCol = vec4(vC.rgb, vC.a * a); oAux = vec4(0.0); }`;

// ---- math ----------------------------------------------------------------
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const lum3 = (a) => a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm3(sub3(eye, at)), x = norm3(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1]);
}
function perspective(fovy, aspect, n, f) {
  const t = 1 / Math.tan(fovy / 2);
  return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
}
function ortho(r, n, f) {
  return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
}

// ---- lighting ------------------------------------------------------------
// Keyframes over solar elevation: [elev, sun, sky ambient, haze, exposure, sky gain].
const KEYS = [
  [-12, [0, 0, 0], [0.050, 0.061, 0.088], [0.022, 0.028, 0.042], 1.9, 0.036],
  [-8.5, [0, 0, 0], [0.090, 0.108, 0.160], [0.060, 0.070, 0.110], 1.72, 0.11],
  [-5, [0, 0, 0], [0.150, 0.175, 0.280], [0.150, 0.155, 0.240], 1.5, 0.28],
  [-2.5, [0.22, 0.09, 0.05], [0.215, 0.240, 0.370], [0.330, 0.265, 0.310], 1.34, 0.44],
  [0, [1.0, 0.40, 0.16], [0.30, 0.32, 0.48], [0.55, 0.40, 0.38], 1.2, 0.6],
  [6, [3.6, 1.85, 0.75], [0.38, 0.44, 0.62], [0.72, 0.56, 0.46], 1.05, 0.62],
  [14, [3.2, 2.4, 1.6], [0.40, 0.48, 0.66], [0.70, 0.70, 0.72], 0.9, 0.95],
  [30, [2.7, 2.54, 2.3], [0.41, 0.51, 0.68], [0.62, 0.70, 0.80], 0.76, 1.2],
];

/** Exposure of the deepest night key; ?exposure=lock pins comparisons to it. */
export const NIGHT_EXPOSURE = KEYS[0][4];
const MOON_C = [0.085, 0.100, 0.135];
const MOON_ELEV = (48 * Math.PI) / 180;

export function lightingFromElevation(e, morning = false) {
  let i = 0;
  while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++;
  const A = KEYS[i], B = KEYS[i + 1];
  const t = clamp01((e - A[0]) / (B[0] - A[0]));
  const phase = e < -6 ? "night" : e < 2 ? (morning ? "dawn" : "dusk") : e < 14 ? "golden" : "day";
  return {
    sun: mix3(A[1], B[1], t), sky: mix3(A[2], B[2], t), haze: mix3(A[3], B[3], t),
    exposure: mix(A[4], B[4], t), skyGain: mix(A[5], B[5], t),
    night: sstep(4, -6, e), golden: sstep(-3, 3, e) * sstep(20, 8, e), phase,
    moon: mul3(MOON_C, sstep(-1, -10, e)),
  };
}

// ---- geometry builders ---------------------------------------------------
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function leafTexture(gl) {
  const rnd = rng(11), S = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const x = cv.getContext("2d");
  const cl = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + rnd(), r = k ? 50 + rnd() * 30 : 0;
    cl.push([128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 120 + rnd() * 80]);
  }
  for (let i = 0; i < 1600; i++) {
    const c = cl[i % 7], a = rnd() * 6.283, r = Math.sqrt(rnd()) * 46;
    const l = Math.min(255, c[2] + rnd() * 70);
    x.fillStyle = `rgb(${l},${l},${l})`;
    x.beginPath();
    x.ellipse(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 4 + rnd() * 4, 2.5 + rnd() * 2.5, rnd() * 3.14, 0, 6.283);
    x.fill();
  }
  const px = x.getImageData(0, 0, S, S).data;
  // Keep colour in transparent texels and boost alpha per mip so distant crowns survive.
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  let cur = new Float32Array(S * S * 2), n = S, lvl = 0;
  for (let i = 0; i < S * S; i++) { cur[i * 2] = px[i * 4 + 3] ? px[i * 4] / 255 : 0.6; cur[i * 2 + 1] = px[i * 4 + 3] / 255; }
  for (;;) {
    const out = new Uint8Array(n * n * 4);
    const boost = 1 + lvl * 0.18;
    for (let i = 0; i < n * n; i++) {
      const v = cur[i * 2] * 255;
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
      out[i * 4 + 3] = Math.min(255, cur[i * 2 + 1] * boost * 255);
    }
    gl.texImage2D(gl.TEXTURE_2D, lvl, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    if (n === 1) break;
    const m = n >> 1, nx = new Float32Array(m * m * 2);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (let k = 0; k < 2; k++) {
      const s = ((j * 2) * n + i * 2) * 2 + k;
      nx[(j * m + i) * 2 + k] = (cur[s] + cur[s + 2] + cur[s + n * 2] + cur[s + n * 2 + 2]) / 4;
    }
    cur = nx; n = m; lvl++;
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function treeMesh(cards) {
  const rnd = rng(5), out = [], lobes = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + rnd() * 0.5, y = -0.55 + 1.4 * (i / 10);
    const r = Math.sqrt(1 - Math.min(0.95, y * y)) * (0.5 + rnd() * 0.25);
    lobes.push([Math.cos(a) * r, y * 0.62, Math.sin(a) * r]);
  }
  const rv = () => [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
  const base = 0.26 * Math.sqrt(170 / cards);
  for (let i = 0; i < cards; i++) {
    const lb = lobes[i % lobes.length], d = norm3(rv()), k = 0.1 + rnd() * 0.28;
    const c = lb.map((v, j) => v + d[j] * k);
    const q = rv();
    const fn = norm3([d[0] + q[0], d[1] + q[1] * 0.6, d[2] + q[2]]);
    const t1 = norm3(cross(fn, [0.3, 1, 0.2])), t2 = cross(fn, t1);
    const s = base * (0.85 + rnd() * 0.35);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const p = c.map((v, j) => v + (t1[j] * a + t2[j] * b) * s);
      const n = norm3(mix3(norm3(p), d, 0.5));
      const ao = Math.max(0.25, Math.min(1.1, 0.3 + 0.6 * Math.hypot(...p) + 0.3 * p[1]));
      out.push(...p, ...n, a * 0.5 + 0.5, b * 0.5 + 0.5, ao);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * 6.283, a1 = ((i + 1) / 6) * 6.283;
    const v = (a, y) => { const r = y ? 0.6 : 1.1; out.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 0, 0, -1); };
    v(a0, 0); v(a1, 0); v(a1, 1); v(a0, 0); v(a1, 1); v(a0, 1);
  }
  return new Float32Array(out);
}

// sRGB-encoded warm tints for actor fixtures (ACTOR_FS linearises them).
const enc = (c) => c.map((v) => Math.pow(v, 1 / 2.2));
const K2200 = [1.0, 0.55, 0.18], K2700 = [1.0, 0.65, 0.28], K3000 = [1.0, 0.70, 0.36];
const HEADLIGHT = enc(K3000), TAILLIGHT = [1.0, 0.06, 0.03];
const POOL_TAG = -2;

/**
 * Actor models. Vertex: pos3, nrm3, rgb, tag (1 paint, 2/3 legs, -1 lamp).
 * Tag -2 vertices trail the model and form a soft ground light pool: their
 * "normal" holds disk coords in -1..1 and their colour is linear radiance.
 */
function actorModels() {
  const model = (build) => {
    const o = [];
    const quad = (a, b, c, d, col, tag) => {
      const n = norm3(cross(sub3(b, a), sub3(c, a)));
      for (const p of [a, b, c, a, c, d]) o.push(...p, ...n, ...col, tag);
    };
    // Tapered box: bottom half extents, top half extents, z offsets.
    const box = (x, y0, y1, z, hx, hz, col, tag = 0, tx = hx, tz0 = hz, tz1 = hz) => {
      const b = [[x - hx, y0, z - hz], [x + hx, y0, z - hz], [x + hx, y0, z + hz], [x - hx, y0, z + hz]];
      const t = [[x - tx, y1, z - tz0], [x + tx, y1, z - tz0], [x + tx, y1, z + tz1], [x - tx, y1, z + tz1]];
      quad(t[0], t[3], t[2], t[1], col, tag);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(b[i], t[i], t[j], b[j], col, tag); }
    };
    const pool = (z, rx, rz, col, gain) => {
      const c = mul3(col, gain);
      for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) o.push(a * rx, 0.12, z + b * rz, a, b, 0, ...c, POOL_TAG);
    };
    build(box, pool);
    return new Float32Array(o);
  };
  const W = [1, 1, 1], G = [0.12, 0.15, 0.19], K = [0.07, 0.07, 0.08];
  return [
    model((b, pool) => {
      b(0, 0.3, 0.95, 0, 0.9, 2.2, W, 1, 0.86, 2.1, 2.0);
      b(0, 0.95, 1.42, -0.2, 0.8, 1.25, G, 0, 0.66, 0.8, 0.6);
      b(0, 1.42, 1.48, -0.3, 0.66, 0.7, W, 1);
      for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.35]) b(x, 0, 0.62, z, 0.13, 0.32, K);
      for (const x of [-0.6, 0.6]) { b(x, 0.6, 0.8, 2.17, 0.2, 0.05, HEADLIGHT, -1); b(x, 0.68, 0.86, -2.19, 0.2, 0.05, TAILLIGHT, -1); }
      pool(6.5, 2.2, 5.5, K3000, 0.16);
      pool(-3.0, 1.4, 1.3, [1.0, 0.04, 0.02], 0.06);
    }),
    model((b, pool) => {
      b(0, 0.4, 1.5, 0, 1.25, 4.4, W, 1);
      b(0, 1.5, 1.65, 0, 1.26, 4.41, [0.5, 0.75, 0.95]);
      b(0, 1.65, 2.6, 0, 1.22, 4.36, G);
      b(0, 2.6, 3.0, 0, 1.25, 4.4, [0.92, 0.93, 0.95], 0, 1.15, 4.3, 4.3);
      for (let z = -3.6; z <= 3.7; z += 1.8) b(0, 1.65, 2.6, z, 1.24, 0.08, [0.92, 0.93, 0.95]);
      for (const x of [-1.1, 1.1]) for (const z of [-2.6, 2.8]) b(x, 0, 0.95, z, 0.2, 0.48, K);
      for (const x of [-0.85, 0.85]) { b(x, 0.78, 1.04, 4.41, 0.24, 0.04, HEADLIGHT, -1); b(x, 0.8, 1.2, -4.41, 0.16, 0.04, TAILLIGHT, -1); }
      b(0, 2.68, 2.9, 4.4, 0.9, 0.03, [1, 0.7, 0.2], -1);
      pool(9.5, 2.8, 6.5, K3000, 0.16);
      pool(-5.2, 1.7, 1.4, [1.0, 0.04, 0.02], 0.06);
    }),
    model((b) => {
      b(-0.1, 0, 0.85, 0, 0.08, 0.09, [0.2, 0.22, 0.3], 2);
      b(0.1, 0, 0.85, 0, 0.08, 0.09, [0.2, 0.22, 0.3], 3);
      b(0, 0.82, 1.45, 0, 0.18, 0.11, W, 1, 0.22, 0.12, 0.12);
      b(-0.27, 0.85, 1.42, 0, 0.05, 0.06, W, 1);
      b(0.27, 0.85, 1.42, 0, 0.05, 0.06, W, 1);
      b(0, 1.48, 1.72, 0, 0.1, 0.11, [0.78, 0.6, 0.48]);
      b(0, 1.68, 1.76, -0.01, 0.11, 0.12, [0.2, 0.14, 0.1]);
      b(0, 0.95, 1.38, -0.2, 0.14, 0.08, [0.25, 0.25, 0.28]);
    }),
    model((b) => {
      b(0, 0.42, 0.48, 0, 0.24, 0.9, W, 1);
      b(0.24, 0.55, 0.9, 0, 0.03, 0.9, W, 1);
      for (const z of [-0.75, 0.75]) b(0, 0, 0.42, z, 0.22, 0.04, K);
    }),
    model((b) => {
      b(0, 0, 2.8, 0, 0.05, 0.05, [0.6, 0.6, 0.62]);
      b(0, 2.3, 3.0, 0, 0.04, 0.35, W, 1);
      b(0, 2.55, 2.75, 0, 0.05, 0.25, [0.95, 0.95, 0.95]);
    }),
    // 5 light — campus lamp post (tag -1 emits at night)
    model((b, pool) => {
      b(0, 0, 3.6, 0, 0.06, 0.06, [0.08, 0.08, 0.1]);
      b(0, 3.4, 3.85, 0, 0.14, 0.14, [0.12, 0.12, 0.14]);
      b(0, 3.55, 4.05, 0, 0.18, 0.18, enc(K2700), -1);
      b(0, 4.0, 4.15, 0, 0.1, 0.1, [0.1, 0.1, 0.12]);
      pool(0, 8, 8, K2200, 0.16);
    }),
    // 6 bin
    model((b) => {
      b(0, 0, 1.05, 0, 0.28, 0.28, W, 1);
      b(0, 1.0, 1.12, 0, 0.3, 0.3, [0.2, 0.2, 0.22]);
    }),
    // 7 bike rack
    model((b) => {
      for (const x of [-0.55, 0, 0.55]) {
        for (const z of [-0.3, 0.3]) b(x, 0, 0.8, z, 0.03, 0.03, [0.2, 0.2, 0.22]);
        b(x, 0.8, 0.86, 0, 0.03, 0.33, [0.2, 0.2, 0.22]);
      }
      b(0, 0, 0.08, 0, 0.7, 0.08, [0.18, 0.18, 0.2]);
    }),
    // 8 picnic / patio table
    model((b) => {
      b(0, 0.72, 0.8, 0, 0.7, 0.7, W, 1);
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
        b(x, 0, 0.72, z, 0.05, 0.05, K);
      }
    }),
    // 9 Adirondack / patio chair
    model((b) => {
      b(0, 0.35, 0.42, 0, 0.32, 0.32, W, 1);
      b(0, 0.42, 0.95, -0.28, 0.32, 0.05, W, 1);
      b(-0.28, 0.45, 0.7, 0, 0.04, 0.28, W, 1);
      b(0.28, 0.45, 0.7, 0, 0.04, 0.28, W, 1);
      for (const [x, z] of [[-0.25, 0.22], [0.25, 0.22], [-0.25, -0.22], [0.25, -0.22]]) {
        b(x, 0, 0.35, z, 0.04, 0.04, K);
      }
    }),
    // 10 planter
    model((b) => {
      b(0, 0, 0.55, 0, 0.45, 0.45, [0.45, 0.42, 0.38]);
      b(0, 0.5, 0.85, 0, 0.38, 0.38, [0.15, 0.32, 0.14]);
    }),
  ];
}

// ---- sky -----------------------------------------------------------------
/** Normalise an HDRI to unit median, roll off the sun, and measure its colours. */
function prepareSky(gl, hdr, lowSun) {
  const { w, h, rgb } = hdr;
  const ls = [];
  let best = 0, bi = 0;
  for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 3, l = rgb[i] * 0.2126 + rgb[i + 1] * 0.7152 + rgb[i + 2] * 0.0722;
    ls.push(l);
    if (l > best) { best = l; bi = y * w + x; }
  }
  ls.sort((a, b) => a - b);
  const k = 0.6 / Math.max(ls[ls.length >> 1], 1e-4);
  const data = new Float32Array(w * h * 4);
  const avg = [0, 0, 0], hor = [0, 0, 0];
  let na = 0, nh = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sy = Math.min(y, (h >> 1) - 3);
    const i = (sy * w + x) * 3, o = (y * w + x) * 4;
    let r = rgb[i] * k, g = rgb[i + 1] * k, b = rgb[i + 2] * k;
    const l = r * 0.2126 + g * 0.7152 + b * 0.0722;
    if (lowSun) {
      // Low-sun skies span a huge range; compress it so the glow keeps its colour.
      const s = (0.6 * Math.pow(Math.max(l, 1e-4) / 0.6, 0.45)) / Math.max(l, 1e-4);
      r *= s; g *= s; b *= s;
    } else if (l > 0.9) { const s = (0.9 + 1.3 * (1 - Math.exp(-(l - 0.9) / 1.3))) / l; r *= s; g *= s; b *= s; }
    data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 1;
    if (y < h / 2 && (x & 7) === 0) {
      avg[0] += r; avg[1] += g; avg[2] += b; na++;
      if (y > h * 0.44) { hor[0] += r; hor[1] += g; hor[2] += b; nh++; }
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex, sunU: (bi % w) / w, avg: mul3(avg, 1 / na), hor: mul3(hor, 1 / nh) };
}

function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
}

// ---- renderer ------------------------------------------------------------
export function createRenderer(canvas, options = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: !!options.quality, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 required");
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu);
  const quality = ["full", "phone", "low"].includes(options.quality) ? options.quality : software ? "low" : options.phone ? "phone" : "full";
  const full = quality === "full";
  const low = quality === "low";
  const phone = quality === "phone";
  let renderProfile = options.renderProfile || (options.phone ? "phone" : "desktop");
  let iosScaleFactor = options.iosScaleFactor ?? 0.9;
  let scaleOverride = options.scaleOverride ?? null;
  let lastScale = 1;
  const post = createPost(gl, { full });

  const P = {
    mesh: makeProgram(gl, MESH_VS, low ? LOW_FS : MESH_FS), depth: makeProgram(gl, DEPTH_VS, DEPTH_FS),
    sky: makeProgram(gl, QUAD_VS, SKY_FS), tree: makeProgram(gl, TREE_VS, low ? LOW_TREE_FS : TREE_FS),
    treeDepth: makeProgram(gl, TREE_VS, TREE_DEPTH_FS), actor: makeProgram(gl, ACTOR_VS, low ? LOW_ACTOR_FS : ACTOR_FS),
    route: makeProgram(gl, ROUTE_VS, ROUTE_FS), part: makeProgram(gl, PART_VS, PART_FS),
    pool: makeProgram(gl, POOL_VS, POOL_FS),
  };
  const emptyVao = gl.createVertexArray();

  function attribs(layout, first = 0, div = 0) {
    const stride = layout.reduce((a, b) => a + b, 0) * 4;
    let off = 0;
    layout.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, off);
      if (div) gl.vertexAttribDivisor(first + i, 1);
      off += n * 4;
    });
  }
  function geometry(data, layout, indices) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    attribs(layout);
    let ibo = null;
    if (indices) {
      ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    const stride = layout.reduce((a, b) => a + b, 0);
    return { vao, vbo, ibo, count: indices ? indices.length : data.length / stride };
  }
  const drawGeo = (g) => {
    if (!g || !g.count) return;
    gl.bindVertexArray(g.vao);
    if (g.ibo) gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(gl.TRIANGLES, 0, g.count);
  };
  const ML = [3, 3, 4, 2];

  // Textures.
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const DET = ["stone", "brick", "slate", "grass", "concrete", "asphalt"];
  const detTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, detTex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, DET.length);
  const flat = new Uint8Array(512 * 512 * 4).fill(128);
  DET.forEach((_, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, flat));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(full ? 8 : 4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const solidTex = (rgba) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const groundTex = solidTex([255, 0, 0, 255]);
  const dummy = solidTex([128, 128, 128, 255]);
  const leaf = leafTexture(gl);
  const resTex = solidTex([0, 0, 0, 255]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  let resN = 0;

  // Shadow map.
  const SM = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), full ? 4096 : low ? 1024 : 2048);
  const shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // Actors: one instanced batch per model.
  const LAMP = 5;
  // Split each model's trailing pool vertices off so they never reach the opaque or shadow pass.
  const poolModels = [];
  const models = actorModels().map((m) => {
    let cut = m.length;
    for (let i = 9; i < m.length; i += 10) if (m[i] === POOL_TAG) { cut = i - 9; break; }
    poolModels.push(m.subarray(cut));
    return m.subarray(0, cut);
  });
  function actorSet() {
    return models.map((m) => {
      const g = geometry(m, [3, 3, 4]);
      g.inst = gl.createBuffer();
      gl.bindVertexArray(g.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.inst);
      attribs([4, 4, 4], 3, 1);
      gl.bindVertexArray(null);
      g.n = 0;
      return g;
    });
  }
  const fixedSet = actorSet(), movingSet = actorSet();
  let fixedAll = new Float32Array(0);
  let lodEye = [0, 0, 0];
  let lodKey = "";
  function fillActors(set, data) {
    const buckets = set.map(() => []);
    for (let i = 0; i + ACTOR_STRIDE <= data.length; i += ACTOR_STRIDE) {
      const kind = data[i + 7] | 0;
      if (kind < 0 || kind >= buckets.length) continue;
      const b = buckets[kind];
      for (let k = 0; k < ACTOR_STRIDE; k++) b.push(data[i + k]);
    }
    set.forEach((g, i) => {
      g.n = buckets[i].length / ACTOR_STRIDE;
      if (!g.n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, g.inst);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(buckets[i]), gl.DYNAMIC_DRAW);
    });
  }
  /** Distance LOD for static furniture (kind >= 3). Phones keep a tighter radius. */
  function lodFixed(eye) {
    if (!fixedAll.length) return;
    const rad = low ? 140 : phone ? 220 : 520;
    const rad2 = rad * rad;
    // Lit lamp posts stay visible from much farther away than other furniture.
    const lampRad2 = L.night > 0 ? Math.max(rad2, (full ? 1400 : 800) ** 2) : rad2;
    const key = `${eye[0] | 0},${eye[2] | 0},${rad},${lampRad2}`;
    if (key === lodKey) return;
    lodKey = key;
    const keep = [];
    for (let i = 0; i + ACTOR_STRIDE <= fixedAll.length; i += ACTOR_STRIDE) {
      const kind = fixedAll[i + 7] | 0;
      const dx = fixedAll[i] - eye[0];
      const dz = fixedAll[i + 2] - eye[2];
      if (kind >= 3 && dx * dx + dz * dz > (kind === LAMP ? lampRad2 : rad2)) continue;
      for (let k = 0; k < ACTOR_STRIDE; k++) keep.push(fixedAll[i + k]);
    }
    fillActors(fixedSet, keep);
  }
  const drawActors = (set) => { for (const g of set) if (g.n) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, g.count, g.n); } };

  // Ground light pools: one instanced batch per model that has them.
  const pools = poolModels.map((m) => {
    if (!m.length) return null;
    const g = geometry(m, [3, 3, 4]);
    g.inst = gl.createBuffer();
    gl.bindVertexArray(g.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.inst);
    attribs([4, 4], 3, 1);
    gl.bindVertexArray(null);
    g.n = 0;
    g.data = new Float32Array(64 * 8);
    return g;
  });
  function addPool(g, x, y, z, yaw, gain, streak) {
    if ((g.n + 1) * 8 > g.data.length) { const d = new Float32Array(g.data.length * 2); d.set(g.data); g.data = d; }
    const e = 5;
    const sx = (meshHeight(grid, x + e, z) - meshHeight(grid, x - e, z)) / (2 * e);
    const sz = (meshHeight(grid, x, z + e) - meshHeight(grid, x, z - e)) / (2 * e);
    g.data.set([x, y, z, yaw, sx, sz, gain, streak], g.n++ * 8);
  }
  function uploadPool(g) {
    if (!g || !g.n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, g.inst);
    gl.bufferData(gl.ARRAY_BUFFER, g.data.subarray(0, g.n * 8), gl.DYNAMIC_DRAW);
  }
  // Mat 60 fixtures found in the static mesh: church floods and tall street lights.
  const flood = new Float32Array(8);
  let meshLamps = [];
  function findMeshLamps(v) {
    const C = Math.cos((13.56 * Math.PI) / 180), S = Math.sin((13.56 * Math.PI) / 180);
    const heads = [[0, 0, 0, 0], [0, 0, 0, 0]];
    meshLamps = [];
    for (let i = 0; i < v.length; i += 12) {
      if (Math.round(v[i + 8]) !== 60) continue;
      const x = v[i], y = v[i + 1], z = v[i + 2];
      const u = x * C + z * S, w = x * S - z * C;
      if (Math.abs(w + 47) < 2 && Math.abs(Math.abs(u + 1.6) - 9) < 2.5) {
        const h = heads[u < -1.6 ? 0 : 1];
        h[0] += x; h[1] += y; h[2] += z; h[3]++;
      } else if (y - meshHeight(grid, x, z) > 6 && !meshLamps.some((l) => Math.hypot(l[0] - x, l[2] - z) < 3)) {
        meshLamps.push([x, meshHeight(grid, x, z), z]);
      }
    }
    heads.forEach((h, i) => flood.set(h[3] ? [h[0] / h[3], h[1] / h[3], h[2] / h[3], 1] : [0, 0, 0, 0], i * 4));
  }
  function buildLampPools() {
    const g = pools[LAMP];
    g.n = 0;
    // Unrotated, so disk coords match world xz for the wet streak.
    for (let i = 0; i + ACTOR_STRIDE <= fixedAll.length; i += ACTOR_STRIDE) {
      if ((fixedAll[i + 7] | 0) === LAMP) addPool(g, fixedAll[i], fixedAll[i + 1], fixedAll[i + 2], 0, 1, 1);
    }
    for (const [x, y, z] of meshLamps) addPool(g, x, y, z, 0, 1.3, 1);
    uploadPool(g);
  }
  function buildBeamPools() {
    for (const k of [0, 1]) pools[k].n = 0;
    for (let i = 0; i + ACTOR_STRIDE <= movers.length; i += ACTOR_STRIDE) {
      const k = movers[i + 7] | 0;
      if (k === 0 || k === 1) addPool(pools[k], movers[i], movers[i + 1], movers[i + 2], movers[i + 3], 1, 0);
    }
    uploadPool(pools[0]);
    uploadPool(pools[1]);
  }

  const parts = geometry(new Float32Array(8), [4, 4]);
  const puffs = [];
  const motes = Array.from({ length: 160 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);

  let grid = null, terrain = null, ground = null, solid = null, route = null, trees = null;
  let movers = new Float32Array(0);
  let cine = true, wet = 0, snow = 0, storm = 0, elev = 45, sunTrue = norm3([0.4, 0.8, 0.4]), lightDir = sunTrue;
  let L = lightingFromElevation(45);
  let moonDir = norm3([-0.5, 0.75, 0.4]);
  let exposureLock = null, fps = 0;
  const exposure = () => exposureLock ?? L.exposure;
  const skies = {};
  let shadowKey = "", shadowM = new Float32Array(16), shadowR = 300;
  let lastCam = null, lastTime = 0, clock = 0, sigClock = 0;
  let width = 1, height = 1;

  function skyPair() {
    const tw = sunTrue[0] > 0 ? "dawn" : "dusk";
    const stops = [[-10, "night"], [-3, tw], [6, "golden"], [16, "day"]];
    let a = stops[0][1], b = a, t = 0;
    for (let i = 0; i < stops.length - 1; i++) {
      if (elev >= stops[i][0]) { a = stops[i][1]; b = stops[i + 1][1]; t = sstep(stops[i][0], stops[i + 1][0], elev); }
    }
    const A = skies[a] || skies.day, B = skies[b] || A;
    return A ? { A, B, t } : null;
  }

  function renderShadow(center, R) {
    const snap = R / 4;
    const c = [Math.round(center[0] / snap) * snap, 0, Math.round(center[2] / snap) * snap];
    const key = `${c[0]}|${c[2]}|${R}|${lightDir.map((v) => v.toFixed(3))}`;
    if (key === shadowKey) return;
    shadowKey = key;
    shadowR = R;
    const eye = [c[0] + lightDir[0] * 1200, c[1] + lightDir[1] * 1200, c[2] + lightDir[2] * 1200];
    shadowM = mul4(ortho(R, 10, 2600), lookAt(eye, c, Math.abs(lightDir[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0]));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.viewport(0, 0, SM, SM);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    P.depth.use().m4("uVP", shadowM);
    drawGeo(solid);
    drawActors(fixedSet);
    if (trees) {
      P.treeDepth.use().m4("uVP", shadowM).f("uWind", 0).f("uTime", 0).tex("tLeaf", 5, leaf);
      gl.bindVertexArray(trees.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.count, trees.n);
    }
  }

  function updateParticles(dt, focus, light) {
    const out = [];
    const amb = [L.sky[0] + L.sun[0] * 0.25, L.sky[1] + L.sun[1] * 0.25, L.sky[2] + L.sun[2] * 0.25];
    for (let i = 0; i < movers.length && puffs.length < 220; i += ACTOR_STRIDE) {
      const kind = movers[i + 7], vx = movers[i + 8], vz = movers[i + 9];
      if (kind > 1 || (!vx && !vz)) continue;
      if (Math.hypot(movers[i] - focus[0], movers[i + 2] - focus[2]) > 160) continue;
      if (Math.random() > dt * (kind === 1 ? 14 : 5)) continue;
      const back = kind === 1 ? 0.58 : 0.2;
      puffs.push({ x: movers[i] - vx * back, y: movers[i + 1] + 0.5, z: movers[i + 2] - vz * back, age: 0, leaf: Math.random() < 0.3 });
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age > 1.6) { puffs.splice(i, 1); continue; }
      p.y += dt * (p.leaf ? 0.8 - p.age : 0.5);
      p.x += dt * 0.6;
      const f = 1 - p.age / 1.6;
      if (p.leaf) out.push(p.x, p.y, p.z, 0.14, 0.5 * amb[0], 0.32 * amb[1], 0.1 * amb[2], 0.8 * f);
      else out.push(p.x, p.y, p.z, 0.5 + p.age * 1.2, amb[0] * 0.6, amb[1] * 0.6, amb[2] * 0.6, 0.07 * f);
    }
    // Drifting motes and the odd leaf in a box around the view focus.
    // In rain/snow, replace with streaks / flakes so weather reads in-frame.
    const S = 70;
    const precip = Math.max(wet, snow);
    if (precip > 0.15) {
      const n = Math.floor(80 + precip * 140);
      for (let i = 0; i < n; i++) {
        const a = ((i * 0.618) % 1), b = ((i * 0.414) % 1), c = ((i * 0.732) % 1);
        const wrap = (v, o) => o + ((((v - o) % S) + S) % S) - S / 2;
        const fall = snow > 0.2 ? 4 + b * 6 : 14 + b * 18;
        const x = wrap(a * S + clock * (snow > 0.2 ? 0.4 : 1.2), focus[0]);
        const z = wrap(c * S + Math.sin(clock * 0.2 + i) * (snow > 0.2 ? 1.5 : 0.4), focus[2]);
        const y = sampleTerrain(grid, x, z) + ((clock * fall + b * 20) % 18);
        const pk = mix(1, 0.12, L.night);
        if (snow > 0.2) out.push(x, y, z, 0.12 + b * 0.08, 0.92 * pk, 0.95 * pk, 1.0 * pk, 0.75);
        else out.push(x, y, z, 0.04, 0.7 * pk, 0.8 * pk, 0.95 * pk, 0.45);
      }
    } else {
      motes.forEach(([a, b, c, d], i) => {
        const wrap = (v, o) => o + ((((v - o) % S) + S) % S) - S / 2;
        const x = wrap(a * S + clock * (0.6 + d), focus[0]), z = wrap(c * S + Math.sin(clock * 0.3 + i) * 2, focus[2]);
        const leafy = i % 6 === 0;
        const y = sampleTerrain(grid, x, z) + (leafy ? 8 - ((clock * 0.8 + b * 8) % 8) : 0.5 + b * 12 + Math.sin(clock + i) * 0.4);
        if (leafy) out.push(x, y, z, 0.16, 0.55 * amb[0], 0.36 * amb[1], 0.12 * amb[2], 0.85);
        else out.push(x, y, z, 0.07, light[0] * 0.8, light[1] * 0.8, light[2] * 0.8, 0.35 * (1 - L.night));
      });
    }
    return new Float32Array(out);
  }

  return {
    gl, quality, software,
    get renderScale() { return lastScale; },
    get renderProfile() { return renderProfile; },
    get iosScaleFactor() { return iosScaleFactor; },
    setRenderScale({ profile, iosScaleFactor: iosFac, override } = {}) {
      if (profile) renderProfile = profile;
      if (iosFac != null) iosScaleFactor = iosFac;
      if (override !== undefined) scaleOverride = override;
    },
    resize(cssW, cssH, dpr) {
      const s = pickRenderScale({
        quality,
        dpr,
        profile: renderProfile,
        iosScaleFactor,
        overrideScale: scaleOverride,
      });
      lastScale = s;
      width = Math.max(1, Math.floor(cssW * s));
      height = Math.max(1, Math.floor(cssH * s));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    },
    async loadTextures(base) {
      const imgs = await Promise.all([...DET, "ground"].map((n) => loadImage(`${base}${n}.jpg?v=bd0ee55-20261231141924`).catch(() => null)));
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, detTex);
      DET.forEach((_, i) => { if (imgs[i]) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, imgs[i]); });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      const g = imgs[DET.length];
      if (g) {
        gl.bindTexture(gl.TEXTURE_2D, groundTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, g);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
    },
    async loadSkies(base) {
      await Promise.all(["dawn", "day", "golden", "dusk", "night"].map(async (n) => {
        try { skies[n] = prepareSky(gl, await loadHdr(`${base}${n}_1k.hdr?v=bd0ee55-20261231141924`), n === "golden" || n === "dawn" || n === "dusk"); } catch (err) { console.warn("HDRI", n, err); }
      }));
    },
    setTerrain(g) {
      grid = g;
      const t = buildTerrainMesh(g);
      terrain = geometry(t.vertices, ML, t.indices);
    },
    setMesh(mesh) {
      ground = geometry(mesh.ground, ML);
      solid = geometry(mesh.vertices, ML, mesh.indices);
      findMeshLamps(mesh.vertices);
      buildLampPools();
      shadowKey = "";
    },
    setRoute(data) {
      if (route) { gl.deleteBuffer(route.vbo); gl.deleteVertexArray(route.vao); }
      route = data.length ? geometry(data, [3, 2, 3]) : null;
    },
    setTrees(list) {
      // Phone/low thin the list. West-campus canopy trees (z < -500) are denser, so
      // drop them harder so adding the woods does not regress phone frame time.
      const keep = full || options.allTrees ? list : list.filter((t, i) => {
        const west = t[1] < -500;
        if (low) return i % (west ? 8 : 5) === 0;
        return i % (west ? 4 : 2) === 0;
      });
      trees = geometry(treeMesh(full ? 130 : low ? 10 : 44), [3, 3, 3]);
      const inst = new Float32Array(keep.length * 6);
      keep.forEach((t, i) => inst.set([t[0], sampleTerrain(grid, t[0], t[1]), t[1], t[2], t[3], t[4] ?? 0.5], i * 6));
      gl.bindVertexArray(trees.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
      attribs([4, 2], 3, 1);
      gl.bindVertexArray(null);
      trees.n = keep.length;
      shadowKey = "";
    },
    setProps(data) {
      fixedAll = data instanceof Float32Array ? data : new Float32Array(data);
      lodKey = "";
      lodFixed(lodEye);
      buildLampPools();
      shadowKey = "";
    },
    setActors(data) { movers = data; fillActors(movingSet, data); },
    setSun({ dir, elevation }) {
      elev = Number(elevation) || 0;
      sunTrue = norm3(dir);
      L = lightingFromElevation(elev, sunTrue[0] > 0);
      // Keep the key light a little above the horizon so low sun still models the ground.
      const hz = Math.hypot(sunTrue[0], sunTrue[2]) || 1;
      const e = (Math.max(elev, 0) * 0.85 + 9) * (Math.PI / 180);
      lightDir = [sunTrue[0] / hz * Math.cos(e), Math.sin(e), (sunTrue[2] / hz) * Math.cos(e)];
      // The moon rides high, opposite the sun.
      moonDir = [-sunTrue[0] / hz * Math.cos(MOON_ELEV), Math.sin(MOON_ELEV), (-sunTrue[2] / hz) * Math.cos(MOON_ELEV)];
      return L;
    },
    /** Pin post exposure to a positive number ("lock" = night exposure); null returns to time-of-day exposure. */
    setExposureLock(v) {
      if (v === "lock") v = NIGHT_EXPOSURE;
      if (v == null) exposureLock = null;
      else if (Number.isFinite(Number(v)) && Number(v) > 0) exposureLock = Number(v);
      return exposureLock;
    },
    /** Uint8Array of flags by building index (nonzero = residence); null falls back to a height heuristic. */
    setResidenceMask(flags) {
      resN = flags ? Math.min(flags.length, gl.getParameter(gl.MAX_TEXTURE_SIZE)) : 0;
      if (!resN) return;
      const px = new Uint8Array(resN * 4);
      for (let i = 0; i < resN; i++) px[i * 4] = flags[i] ? 255 : 0;
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, resTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, resN, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    },
    lighting() {
      return {
        phase: L.phase, elevation: elev, night: L.night, golden: L.golden,
        exposure: exposure(), autoExposure: L.exposure, exposureLocked: exposureLock != null,
        sun: L.sun, sky: L.sky, haze: L.haze, moon: L.moon, moonDir,
      };
    },
    /** Smoothed rate of drawn frames. */
    fps() { return fps; },
    /** Actors handed to the renderer, by kind. */
    actorCounts() {
      const m = movingSet.map((g) => g.n);
      return { total: m.reduce((a, b) => a + b, 0), cars: m[0], buses: m[1], pedestrians: m[2], lamps: pools[LAMP].n - meshLamps.length };
    },
    setCinematic(on) { cine = !!on; },
    setSignalTime(t) { sigClock = t; },
    setWet(v) { wet = v; },
    setSnow(v) { snow = Math.max(0, Math.min(1, Number(v) || 0)); },
    setStorm(v) { storm = Math.max(0, Math.min(1, Number(v) || 0)); },

    /** Build the GL view-projection for an eye/target pair. */
    camera(eye, target, fov, aspect) {
      const d = Math.hypot(...sub3(eye, target));
      const near = Math.max(0.5, Math.min(20, d * 0.03)), far = 9000;
      const vp = mul4(perspective(fov, aspect, near, far), lookAt(eye, target));
      const tanY = Math.tan(fov / 2);
      return { vp, eye, target, dist: d, near, far, tanY, tanX: tanY * aspect };
    },

    /** Straight-down orthographic camera over a world rectangle (capture only). */
    topCamera(x0, z0, x1, z1, y = 0) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hh = (z1 - z0) / 2;
      const near = 10, far = 700, d = 400;
      const eye = [cx, y + d, cz], target = [cx, y, cz];
      const P = ortho(hh, near, far);
      P[0] = 1 / hw;
      const vp = mul4(P, lookAt(eye, target, [0, 0, -1]));
      return { vp, eye, target, dist: d, near, far, tanY: hh / d, tanX: hw / d, top: true };
    },

    draw(cam, selected, opts = {}) {
      const now = performance.now() / 1000;
      const dt = opts.dt ?? Math.min(0.1, lastTime ? now - lastTime : 0.016);
      if (lastTime && now > lastTime) {
        const rate = 1 / (now - lastTime);
        fps = fps ? mix(fps, rate, 0.1) : rate;
      }
      lastTime = now;
      clock += dt;
      lodEye = cam.eye;
      lodFixed(cam.eye);
      const fx = cine && !low && !cam.top;
      // Full desktop always samples HDRI for glass/water; phones and low skip it.
      const ibl = full && !phone;
      const R = low ? 700 : cam.top ? Math.ceil(cam.tanY * cam.dist * 1.6 + 100) : cam.dist < 120 ? 160 : cam.dist < 450 ? 360 : 800;
      const fwd = norm3(sub3(cam.target, cam.eye));
      if (!low) renderShadow([cam.target[0] + fwd[0] * R * 0.3, cam.target[1], cam.target[2] + fwd[2] * R * 0.3], R);

      const pair = (ibl || fx) ? skyPair() : null;
      let sky = L.sky, haze = L.haze;
      let skyP = [0, 0, 0, 1];
      const tint = mix3(mix3([1, 1, 1], [1.12, 1.0, 0.9], L.golden), [0.84, 0.98, 1.30], L.night);
      if (pair) {
        const az = Math.atan2(sunTrue[2], sunTrue[0]) / (2 * Math.PI);
        const gain = L.skyGain;
        skyP = [pair.A.sunU - az, pair.B.sunU - az, pair.t, gain];
        const avg = mix3(pair.A.avg, pair.B.avg, pair.t), hor = mix3(pair.A.hor, pair.B.hor, pair.t);
        // Image-based ambient only when cinematic; otherwise keep analytic sky and use HDRI for reflections.
        if (fx) {
          sky = mix3(L.sky, mul3(avg, lum3(L.sky) / lum3(avg)), 0.5 * (1 - 0.8 * L.night));
          const hl = lum3(hor);
          haze = mix3(L.haze, hor.map((v, i) => mix(v, hl, 0.8 * L.night) * gain * tint[i]), 0.5);
        }
      }
      let sunC = wet ? mul3(L.sun, 0.6) : L.sun;
      let moonC = wet ? mul3(L.moon, 0.5) : L.moon;
      if (storm > 0.2) {
        sunC = mul3(sunC, 0.35);
        moonC = mul3(moonC, 0.35);
        sky = mul3(sky, 0.45);
        haze = mul3(haze, 0.55);
      } else if (snow > 0.2) {
        sunC = mul3(sunC, 0.85);
        moonC = mul3(moonC, 0.85);
        // Snow brightens the sky; at night only relative to the moonlight.
        const snowSky = mix3([0.82, 0.88, 0.95], mul3([0.9, 1.0, 1.15], lum3(sky) * 1.6), L.night);
        sky = mix3(sky, snowSky, 0.35);
      }
      const bounce = mul3(mix3([0.30, 0.28, 0.22], [0.24, 0.27, 0.32], L.night), Math.hypot(sky[0], sky[1], sky[2]) * 0.8 + lum3(sunC) * 0.1);
      const fogK = opts.noFog ? 0 : fx ? 1.15 : 1, fogStart = 420 + Math.max(0, cam.dist - 500) * 1.1;
      const invVP = invert4(cam.vp);
      const common = (p) => p.use().m4("uVP", cam.vp).m4("uSM", shadowM).v3("uSun", lightDir).v3("uSunSky", sunTrue)
        .v3("uSunC", sunC).v3("uMoon", moonDir).v3("uMoonC", moonC).v3("uSky", sky).v3("uBounce", bounce).v3("uHaze", haze).v3("uCam", cam.eye)
        .v4("uShadowP", [1 / SM, shadowR * 2, 2590, !fx ? 0 : full ? 2 : 1]).v4("uSkyP", skyP)
        .f("uCine", fx ? 1 : 0).f("uNight", L.night).f("uWet", wet).f("uSnow", snow).f("uTime", clock).f("uFog", fogK).f("uFogStart", fogStart).v3("uSkyTint", tint).f("uWarm", L.golden)
        .f("uHasSky", pair ? 1 : 0).tex("tShadow", 0, shadowTex)
        .tex("tSkyA", 1, pair ? pair.A.tex : dummy).tex("tSkyB", 2, pair ? pair.B.tex : dummy);

      post.begin(width, height);
      gl.depthMask(true);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      common(P.sky).m4("uInvVP", invVP);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      common(P.mesh).tex("tDet", 3, detTex, gl.TEXTURE_2D_ARRAY).tex("tGround", 4, groundTex)
        .tex("tRes", 6, resTex).f("uResN", resN).v4("uFlood", flood)
        .f("uSig", sigClock).f("uSel", selected).f("uBump", fx || ibl ? 1 : 0).f("uDetail", ibl ? 1 : 0).v3("uEye", cam.eye).f("uPull", 0);
      drawGeo(terrain);
      // Ground layers paint in order over the terrain, so they cannot z-fight.
      gl.depthMask(false);
      P.mesh.f("uPull", 1);
      drawGeo(ground);
      gl.depthMask(true);
      P.mesh.f("uPull", 0);
      drawGeo(solid);

      // Light pools add onto the ground before actors and trees cover them.
      if (L.night > 0.01) {
        buildBeamPools();
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
        P.pool.use().m4("uVP", cam.vp).v3("uEye", cam.eye).v3("uCam", cam.eye)
          .f("uNight", L.night).f("uFog", fogK).f("uFogStart", fogStart);
        const drawPools = () => { for (const g of pools) if (g && g.n) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, g.count, g.n); } };
        if (post.hdr) {
          // Scale the lit ground (dst * (1 + src)) so its texture and occlusion survive.
          // Dividing out the ambient keeps the pool's colour and level through dusk.
          const amb = [0, 1, 2].map((i) => Math.max(sky[i] + moonC[i] * moonDir[1] + sunC[i] * lightDir[1], 0.01));
          gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
          P.pool.v3("uGain", amb.map((a) => mix(7, 4, snow) / a)).f("uWet", 0);
          drawPools();
        }
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        const add = post.hdr ? 0.25 : 1.2;
        P.pool.v3("uGain", [add, add, add]).f("uWet", wet * (1 - snow) * 0.25 / add);
        drawPools();
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      // Actors write velocity (aux.rg) and trees clear refl (aux.b) under foliage, but
      // both must preserve selection (aux.a). RGB replace + keep dest alpha.
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ZERO, gl.ONE);
      common(P.actor);
      drawActors(fixedSet);
      drawActors(movingSet);
      if (trees) {
        common(P.tree).tex("tLeaf", 5, leaf).f("uWind", fx ? 1 : 0);
        gl.bindVertexArray(trees.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, trees.count, trees.n);
      }
      gl.disable(gl.BLEND);
      if (fx && full && cam.dist < 250) {
        const data = updateParticles(dt, cam.target, sunC);
        gl.bindBuffer(gl.ARRAY_BUFFER, parts.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
        P.part.use().m4("uVP", cam.vp).f("uScale", height / (2 * cam.tanY));
        gl.bindVertexArray(parts.vao);
        gl.drawArrays(gl.POINTS, 0, data.length / 8);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      if (route) {
        // Glowing line on the ground, plus a faint pass through anything hiding it.
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
        P.route.use().m4("uVP", cam.vp).f("uGain", 1.3 / exposure()).f("uTime", clock)
          .f("uWidth", Math.max(2.2, cam.dist * 0.022));
        gl.depthFunc(gl.GREATER);
        P.route.f("uAlpha", 0.4);
        drawGeo(route);
        gl.depthFunc(gl.LEQUAL);
        P.route.f("uAlpha", 1);
        drawGeo(route);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      const sp = [cam.eye[0] + sunTrue[0] * 5000, cam.eye[1] + sunTrue[1] * 5000, cam.eye[2] + sunTrue[2] * 5000];
      const m = cam.vp;
      const cw = m[3] * sp[0] + m[7] * sp[1] + m[11] * sp[2] + m[15];
      const su = (m[0] * sp[0] + m[4] * sp[1] + m[8] * sp[2] + m[12]) / cw * 0.5 + 0.5;
      const sv = (m[1] * sp[0] + m[5] * sp[1] + m[9] * sp[2] + m[13]) / cw * 0.5 + 0.5;
      const onScreen = cw > 0 ? 1 - sstep(0.6, 1.1, Math.max(Math.abs(su - 0.5), Math.abs(sv - 0.5))) : 0;
      let motion = 0;
      if (lastCam) {
        const turn = 1 - dot3(fwd, lastCam.fwd);
        const jump = Math.hypot(...sub3(cam.eye, lastCam.eye)) / cam.dist;
        if (jump < 0.2) motion = sstep(0.0001, 0.002, turn) * 0.5;
      }
      lastCam = { fwd, eye: cam.eye };
      post.end({
        cine: fx, vp: cam.vp, invVP, near: cam.near, far: cam.far, tanX: cam.tanX, tanY: cam.tanY,
        time: clock, exposure: exposure(), bloomThresh: 1.6 - L.night * 0.8,
        rays: cam.top ? 0 : onScreen * L.golden * 0.22, sunUv: [su, sv], rayCol: L.sun,
        warm: L.golden, sat: fx ? 0.98 + L.golden * 0.12 : 0.92, motion: opts.still ? 0 : motion, objMotion: movers.length && !opts.still ? 0.6 : 0, dof: opts.dof || 0,
      });
    },
  };
}
