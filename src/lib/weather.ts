// WMO Weather interpretation codes → emoji + label
// https://open-meteo.com/en/docs#weathervariables
const WMO_CODES: Record<number, { emoji: string; label: string }> = {
  0: { emoji: "☀️", label: "Clear" },
  1: { emoji: "🌤️", label: "Mostly clear" },
  2: { emoji: "⛅", label: "Partly cloudy" },
  3: { emoji: "☁️", label: "Overcast" },
  45: { emoji: "🌫️", label: "Fog" },
  48: { emoji: "🌫️", label: "Rime fog" },
  51: { emoji: "🌦️", label: "Light drizzle" },
  53: { emoji: "🌦️", label: "Drizzle" },
  55: { emoji: "🌦️", label: "Heavy drizzle" },
  56: { emoji: "🌧️", label: "Freezing drizzle" },
  57: { emoji: "🌧️", label: "Heavy freezing drizzle" },
  61: { emoji: "🌧️", label: "Light rain" },
  63: { emoji: "🌧️", label: "Rain" },
  65: { emoji: "🌧️", label: "Heavy rain" },
  66: { emoji: "🌧️", label: "Freezing rain" },
  67: { emoji: "🌧️", label: "Heavy freezing rain" },
  71: { emoji: "🌨️", label: "Light snow" },
  73: { emoji: "🌨️", label: "Snow" },
  75: { emoji: "❄️", label: "Heavy snow" },
  77: { emoji: "🌨️", label: "Snow grains" },
  80: { emoji: "🌦️", label: "Light showers" },
  81: { emoji: "🌧️", label: "Showers" },
  82: { emoji: "🌧️", label: "Heavy showers" },
  85: { emoji: "🌨️", label: "Light snow showers" },
  86: { emoji: "🌨️", label: "Snow showers" },
  95: { emoji: "⛈️", label: "Thunderstorm" },
  96: { emoji: "⛈️", label: "Thunderstorm with hail" },
  99: { emoji: "⛈️", label: "Thunderstorm with heavy hail" },
};

// Night variants for clear/partly cloudy
const NIGHT_OVERRIDES: Record<number, string> = {
  0: "🌙",
  1: "🌙",
};

export interface WeatherData {
  temperatureC: number;
  temperatureF: number;
  weatherCode: number;
  isDay: boolean;
  emoji: string;
  label: string;
  sunrise?: string;
  sunset?: string;
}

export interface WeatherLocation {
  id: string;
  coordinates: [number, number]; // [lat, lon]
}

export function getWeatherEmoji(code: number, isDay: boolean): string {
  if (!isDay && NIGHT_OVERRIDES[code]) return NIGHT_OVERRIDES[code];
  return WMO_CODES[code]?.emoji ?? "🌡️";
}

export function getWeatherLabel(code: number): string {
  return WMO_CODES[code]?.label ?? "Unknown";
}

export function celsiusToFahrenheit(c: number): number {
  return Math.round(c * 9 / 5 + 32);
}

export function formatTemp(c: number, unit: "C" | "F"): string {
  if (unit === "F") return `${celsiusToFahrenheit(c)}°F`;
  return `${Math.round(c)}°C`;
}

interface OpenMeteoResponse {
  /** Present on multi-location responses: 0-based index of the requested coordinate. */
  location_id?: number;
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    is_day?: number;
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

// Open-Meteo accepts up to ~100 coordinates in one request, but keeping chunks
// aligned with the app's 50-zone cap bounds URL length and keeps one bad chunk
// from failing every location.
const MAX_BATCH_SIZE = 50;

function buildForecastUrl(batch: WeatherLocation[]): string {
  const params = new URLSearchParams({
    latitude: batch.map((loc) => loc.coordinates[0]).join(","),
    longitude: batch.map((loc) => loc.coordinates[1]).join(","),
    current: "temperature_2m,weather_code,is_day",
    daily: "sunrise,sunset",
    timezone: "auto",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function toWeatherData(data: OpenMeteoResponse): WeatherData | null {
  if (!data || typeof data !== "object" || !data.current) return null;

  const tempC = data.current.temperature_2m ?? 0;
  const code = data.current.weather_code ?? 0;
  const isDay = (data.current.is_day ?? 1) === 1;

  return {
    temperatureC: Math.round(tempC),
    temperatureF: celsiusToFahrenheit(tempC),
    weatherCode: code,
    isDay,
    emoji: getWeatherEmoji(code, isDay),
    label: getWeatherLabel(code),
    sunrise: data.daily?.sunrise?.[0],
    sunset: data.daily?.sunset?.[0],
  };
}

/**
 * Open-Meteo returns an object for one coordinate and an array for multiple
 * comma-separated coordinates. Entries are in request order; when present,
 * `location_id` carries the same 0-based index (the first entry may omit it).
 */
function mapBatchResponse(
  payload: unknown,
  batch: WeatherLocation[]
): Record<string, WeatherData> {
  let entries: OpenMeteoResponse[];
  if (Array.isArray(payload)) {
    entries = payload as OpenMeteoResponse[];
  } else if (batch.length === 1 && payload && typeof payload === "object") {
    entries = [payload as OpenMeteoResponse];
  } else {
    return {};
  }

  // A mismatched array cannot be safely mapped back by position; discard it
  // rather than attributing one city's weather to another.
  if (entries.length !== batch.length) return {};

  const results: Record<string, WeatherData> = {};
  entries.forEach((entry, index) => {
    const targetIndex =
      typeof entry?.location_id === "number" &&
      Number.isInteger(entry.location_id) &&
      entry.location_id >= 0 &&
      entry.location_id < batch.length
        ? entry.location_id
        : index;
    const location = batch[targetIndex];
    if (!location) return;
    const weather = toWeatherData(entry);
    if (weather) results[location.id] = weather;
  });
  return results;
}

async function fetchBatch(
  batch: WeatherLocation[],
  signal?: AbortSignal
): Promise<Record<string, WeatherData>> {
  try {
    const res = await fetch(buildForecastUrl(batch), { signal });
    if (!res.ok) return {};
    const payload: unknown = await res.json();
    return mapBatchResponse(payload, batch);
  } catch {
    return {};
  }
}

/**
 * Fetch weather for several locations in comma-separated Open-Meteo batches.
 * Returns a map keyed by the caller's location id; failed/malformed batches are
 * omitted so existing readings can be kept.
 */
export async function fetchWeatherBatch(
  locations: WeatherLocation[],
  signal?: AbortSignal
): Promise<Record<string, WeatherData>> {
  const results: Record<string, WeatherData> = {};
  for (let start = 0; start < locations.length; start += MAX_BATCH_SIZE) {
    if (signal?.aborted) break;
    const batch = locations.slice(start, start + MAX_BATCH_SIZE);
    Object.assign(results, await fetchBatch(batch, signal));
  }
  return results;
}

export async function fetchWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<WeatherData | null> {
  const results = await fetchWeatherBatch(
    [{ id: "_", coordinates: [lat, lon] }],
    signal
  );
  return results._ ?? null;
}
