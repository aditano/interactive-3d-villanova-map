/**
 * WebGL2 renderer for the Textured 3D campus map.
 * Scene is drawn in linear HDR into the post chain in cinematic.js.
 */
import { QUAD_VS, createPost, invert4, loadHdr, makeProgram } from "./cinematic.js?v=2c22ce3-20261230222954";
import { buildTerrainMesh, meshHeight, sampleTerrain } from "./terrain.js?v=2c22ce3-20261230222954";
import { ACTOR_STRIDE } from "./sim.js?v=2c22ce3-20261230222954";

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
      vec3 td = det(5.0, wuv, 4.0);
      alb = lin(vec3(0.62, 0.22, 0.14)) * (1.0 + td.z * 0.35 + (macro - 0.5) * 0.15);
      // Eight lanes on the field-fitted 400 m stadium oval (bake_fix6.py).
      // Stadium metric: straights + semicaps about the football axis.
      vec2 tc = vP.xz - vec2(564.05, 334.532);
      vec2 tu = vec2(-0.7346, -0.6785), tv = vec2(0.6785, -0.7346);
      float lu = dot(tc, tu), lv = dot(tc, tv);
      // Radii match bake_fix6 field_fitted_track (clamped inside stands).
      float hs = 42.195, rIn = 29.36, rOut = 39.12;
      float au = abs(lu) - hs;
      float d = au < 0.0 ? abs(lv) : length(vec2(au, lv));
      float band = smoothstep(rIn - 0.25, rIn + 0.15, d) * (1.0 - smoothstep(rOut - 0.15, rOut + 0.25, d));
      float laneT = clamp((d - rIn) / (rOut - rIn), 0.0, 1.0);
      float lane = 0.0;
      float laneAa = min(aa, 0.006);
      for (int li = 0; li <= 8; li++) {
        lane = max(lane, line(laneT - float(li) / 8.0, 0.006, laneAa));
      }
      alb = mix(alb, lin(vec3(0.90, 0.84, 0.78)), lane * band * 0.8);
      bump = td.xy; bs = 0.4; rough = 0.75; wetK = 0.6;
