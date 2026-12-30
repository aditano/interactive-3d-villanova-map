/**
 * Live Villanova weather via Open-Meteo (no API key).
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

/**
 * @returns {Promise<{ kind: WeatherKind, wet: number, snow: number, storm: number, clouds: number, label: string, source: string }>}
 */
export async function fetchWeather() {
  const res = await fetch(URL, { cache: "no-store" });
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
  const label = `${kind} · ${Math.round(Number(cur.temperature_2m) || 0)}°C · Open-Meteo`;
  return { kind, wet, snow, storm, clouds, label, source: "open-meteo" };
}

/**
 * Poll Open-Meteo; falls back to clear on failure. Honors ?weather= override.
 * @param {(state: Awaited<ReturnType<typeof fetchWeather>>) => void} onUpdate
 * @param {string | null} override
 */
export function startWeather(onUpdate, override = null) {
  const forced = kindFromParam(override);
  let timer = 0;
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
    } catch (err) {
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
