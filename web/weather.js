/**
 * Live Villanova weather via Open-Meteo, with the nearest National Weather
 * Service station as a backup (no API keys).
 * Coords: campus center ~40.037, -75.343.
 */
const LAT = 40.037;
const LON = -75.343;
const REFRESH_MS = 12 * 60 * 1000;
const URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
  `&current=weather_code,precipitation,snowfall,cloud_cover,is_day,temperature_2m` +
  `&timezone=America%2FNew_York`;

/** @typedef {"clear"|"clouds"|"rain"|"snow"|"storm"} WeatherKind */

/**
 * Map WMO weather codes to a coarse kind for rendering.
 * @param {number} code
 * @returns {WeatherKind}
 */
export function kindFromCode(code) {
  const c = Number(code) || 0;
  if (c >= 95) return "storm";
  if (c === 71 || c === 73 || c === 75 || c === 77 || c === 85 || c === 86) return "snow";
  if (c === 66 || c === 67) return "snow"; // freezing rain → wet + ice look as snowy wet
  if (c >= 51 && c <= 67) return "rain";
  if (c >= 80 && c <= 82) return "rain";
  if (c >= 1 && c <= 3) return "clouds";
  if (c >= 45 && c <= 48) return "clouds";
  return "clear";
}

/**
 * @param {string | null} override
 * @returns {WeatherKind | null}
 */
export function kindFromParam(override) {
  if (!override) return null;
  const k = String(override).toLowerCase();
  if (k === "rain" || k === "snow" || k === "storm" || k === "clear" || k === "clouds") return k;
  return null;
}

const CONDITIONS = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog",
  51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm",
};

/**
 * Pick the icon for a WMO code. Finer than kindFromCode, which only drives rendering.
 * @returns {"clear"|"partly"|"clouds"|"fog"|"rain"|"snow"|"storm"}
 */
export function iconFromCode(code) {
  const c = Number(code) || 0;
  if (c === 1 || c === 2) return "partly";
  if (c === 45 || c === 48) return "fog";
  if (c === 66 || c === 67) return "rain";
  return kindFromCode(c);
}

const SUN = "#e8a317", MOON = "#5b6b8c", CLOUD = "#7d8aa0", DROP = "#2f7fd1";
const cloud = (dy = 0, fill = CLOUD) =>
  `<path transform="translate(0 ${dy})" fill="${fill}" d="M7 19a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 17.8 9.3 4.9 4.9 0 0 1 17.5 19z"/>`;
const sky = (night, cx, cy, r) => {
  if (night) {
    return `<path transform="translate(${cx - 12} ${cy - 12}) translate(12 12) scale(${r / 5}) translate(-12 -12)" fill="${MOON}" d="M15.5 5.2A7.3 7.3 0 1 0 18.8 15 6 6 0 0 1 15.5 5.2z"/>`;
  }
  const rays = Array.from({ length: 8 }, (_, i) =>
    `<path transform="rotate(${i * 45} ${cx} ${cy})" d="M${cx} ${cy - r * 1.4}V${cy - r * 1.9}"/>`).join("");
  return `<g stroke="${SUN}" stroke-width="1.8" stroke-linecap="round">${rays}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${SUN}"/>`;
};
const strokes = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>`;

/** Inline SVG for an icon from iconFromCode. */
export function weatherIcon(icon, night = false) {
  const body = {
    clear: sky(night, 12, 12, 5),
    partly: `${sky(night, 9, 9, 3.8)}<g transform="translate(5 4.5) scale(.8)">${cloud(0)}</g>`,
    clouds: cloud(-1),
    fog: `${cloud(-5)}${strokes("M4 17.5h16M7 21h10", CLOUD)}`,
    rain: `${cloud(-5)}${strokes("M8.5 17l-1 3.5M12.5 17l-1 3.5M16.5 17l-1 3.5", DROP)}`,
    snow: `${cloud(-5)}<g fill="${DROP}"><circle cx="8" cy="17.5" r="1.4"/><circle cx="12" cy="20.5" r="1.4"/><circle cx="16" cy="17.5" r="1.4"/></g>`,
    storm: `${cloud(-5, "#5d6880")}<path fill="${SUN}" d="M13 12.5l-4 5.5h3l-1 4.5 5-6.5h-3.2z"/>`,
  }[icon] || cloud(-1);
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">${body}</svg>`;
}

/**
 * @returns {Promise<{ kind: WeatherKind, wet: number, snow: number, storm: number, clouds: number, label: string, source: string, icon?: string, night?: boolean }>}
 */
const NWS_URL = "https://api.weather.gov/stations/KLOM/observations/latest";
const NWS_CODES = [
  [/thunder/i, 95], [/snow|flurr/i, 73], [/freezing/i, 66], [/drizzle/i, 53], [/rain|shower/i, 63],
  [/fog|mist|haze/i, 45], [/partly|mostly (clear|sunny)|few clouds/i, 2], [/cloud|overcast/i, 3], [/clear|sunny|fair/i, 0],
];

/** WMO code for an NWS text description, or null when it is empty or unknown. */
export function codeFromText(text) {
  return NWS_CODES.find(([re]) => re.test(text || ""))?.[1] ?? null;
}

const timeout = () => (typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(6000) : undefined);

export async function fetchWeather() {
  try {
    return await fetchOpenMeteo();
  } catch (err) {
    console.warn("Open-Meteo failed; trying the National Weather Service", err);
    return fetchNws();
  }
}

async function fetchNws() {
  const res = await fetch(NWS_URL, { cache: "no-store", signal: timeout() });
  if (!res.ok) throw new Error(`nws http ${res.status}`);
  const p = (await res.json()).properties || {};
  const code = codeFromText(p.textDescription);
  if (code == null) throw new Error("nws observation has no conditions");
  const kind = kindFromCode(code);
  const c = p.temperature?.value;
  const temp = c == null ? "" : `, ${Math.round(c * 1.8 + 32)}°F`;
  return {
    kind,
    wet: kind === "rain" || kind === "storm" ? 0.6 : kind === "snow" ? 0.35 : 0,
    snow: kind === "snow" ? 0.5 : 0,
    storm: kind === "storm" ? 1 : 0,
    clouds: kind === "clear" ? 0.1 : 0.7,
    label: `${p.textDescription}${temp} near Villanova (NWS)`,
    source: "nws", icon: iconFromCode(code), night: /\/night\//.test(p.icon || ""),
  };
}

async function fetchOpenMeteo() {
  const res = await fetch(URL, { cache: "no-store", signal: timeout() });
  if (!res.ok) throw new Error(`weather http ${res.status}`);
  const data = await res.json();
  const cur = data.current || {};
  const kind = kindFromCode(cur.weather_code);
  const precip = Number(cur.precipitation) || 0;
  const snowAmt = Number(cur.snowfall) || 0;
  const clouds = Math.min(1, (Number(cur.cloud_cover) || 0) / 100);
  const wet = kind === "rain" || kind === "storm" ? Math.min(1, 0.55 + precip * 0.15) : kind === "snow" ? 0.35 : 0;
  const snow = kind === "snow" ? Math.min(1, 0.5 + snowAmt * 0.2) : 0;
  const storm = kind === "storm" ? 1 : 0;
  if (cur.weather_code == null) throw new Error("weather response has no current conditions");
  const code = Number(cur.weather_code);
  const tempF = Math.round((Number(cur.temperature_2m) || 0) * 1.8 + 32);
  const label = `${CONDITIONS[code] || kind}, ${tempF}°F at Villanova (Open-Meteo)`;
  return { kind, wet, snow, storm, clouds, label, source: "open-meteo", icon: iconFromCode(code), night: cur.is_day === 0 };
}

/**
 * Poll Open-Meteo, then the National Weather Service; falls back to clear on failure. Honors ?weather= override.
 * @param {(state: Awaited<ReturnType<typeof fetchWeather>>) => void} onUpdate
 * @param {string | null} override
 */
export function startWeather(onUpdate, override = null) {
  const forced = kindFromParam(override);
  let timer = 0;
  let live = false;
  const applyForced = () => {
    const kind = forced || "clear";
    onUpdate({
      kind,
      wet: kind === "rain" || kind === "storm" ? 0.85 : kind === "snow" ? 0.4 : 0,
      snow: kind === "snow" ? 0.85 : 0,
      storm: kind === "storm" ? 1 : 0,
      clouds: kind === "clear" ? 0.1 : kind === "clouds" ? 0.7 : 0.85,
      label: forced ? `test · ${forced}` : "clear · fallback",
      source: forced ? "param" : "fallback",
    });
  };
  const tick = async () => {
    if (forced) {
      applyForced();
      return;
    }
    try {
      onUpdate(await fetchWeather());
      live = true;
    } catch (err) {
      // Keep the last real reading through a failed refresh.
      if (live) { console.warn("weather refresh failed; keeping last reading", err); return; }
      console.warn("weather fetch failed; using clear", err);
      applyForced();
    }
  };
  tick();
  if (!forced) timer = window.setInterval(tick, REFRESH_MS);
  return () => {
    if (timer) window.clearInterval(timer);
  };
}
