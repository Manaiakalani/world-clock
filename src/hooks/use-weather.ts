"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { fetchWeatherBatch, type WeatherData } from "@/lib/weather";
import { createRefreshScheduler, type RefreshScheduler } from "@/lib/refresh-scheduler";

interface LocationInput {
  id: string;
  coordinates: [number, number]; // [lat, lon]
}

const REFRESH_INTERVAL = 15 * 60 * 1000; // 15 minutes — background refresh cadence
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes — stale-while-revalidate window
const STORAGE_KEY = "world-clock-weather-cache";
const STORAGE_UNIT_KEY = "world-clock-temp-unit";

interface CachedWeather {
  data: Record<string, WeatherData>;
  timestamp: number;
}

// Defensive shape check — bail on anything that doesn't look like our schema
// so an old/garbled cache from a previous build can't poison render state.
function isValidCachedWeather(value: unknown): value is CachedWeather {
  if (!value || typeof value !== "object") return false;
  const v = value as { data?: unknown; timestamp?: unknown };
  if (typeof v.timestamp !== "number" || !v.data || typeof v.data !== "object") return false;
  for (const entry of Object.values(v.data as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") return false;
    const e = entry as Partial<WeatherData>;
    if (
      typeof e.temperatureC !== "number" ||
      typeof e.temperatureF !== "number" ||
      typeof e.weatherCode !== "number" ||
      typeof e.isDay !== "boolean" ||
      typeof e.emoji !== "string" ||
      typeof e.label !== "string"
    ) {
      return false;
    }
  }
  return true;
}

function loadCache(): CachedWeather | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidCachedWeather(parsed)) return null;
    // SWR semantics: anything within the TTL is served immediately while we
    // refetch in the background. Past the TTL we drop it entirely.
    if (Date.now() - parsed.timestamp > CACHE_TTL) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCache(data: Record<string, WeatherData>) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ data, timestamp: Date.now() })
    );
  } catch {}
}

export function useWeather(locations: LocationInput[]) {
  const [weather, setWeather] = useState<Record<string, WeatherData>>({});
  const [loading, setLoading] = useState(true);
  const [unit, setUnit] = useState<"C" | "F">("C");
  const fetchingRef = useRef(false);
  // Mirrors committed weather so the fetch can merge against it without doing
  // side effects inside a setState updater. saveCache() re-stamps the TTL, so
  // it must not run on cache hydration -- only on a real fetch result.
  const weatherRef = useRef<Record<string, WeatherData>>({});
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  const schedulerRef = useRef<RefreshScheduler | null>(null);

  // Stable identity for the location set — only changes when ids/coords actually change.
  // Without this, the regions useMemo upstream re-creates the array every minute even
  // when the inputs haven't changed, causing fetchAll to re-run unnecessarily.
  const locationsKey = locations
    .map((l) => `${l.id}:${l.coordinates[0]},${l.coordinates[1]}`)
    .join("|");

  // localStorage is unavailable during SSR. Read it after mount, but not
  // synchronously inside the effect — that retriggers a render in the same
  // turn the linter (and React) treat as a cascading update.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_UNIT_KEY);
    } catch {}
    if (saved !== "F" && saved !== "C") return;
    const next = saved;
    const id = requestAnimationFrame(() => setUnit(next));
    return () => cancelAnimationFrame(id);
  }, []);

  const toggleUnit = useCallback(() => {
    setUnit((prev) => {
      const next = prev === "C" ? "F" : "C";
      try {
        localStorage.setItem(STORAGE_UNIT_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  const fetchAll = useCallback(async (signal?: AbortSignal) => {
    if (fetchingRef.current || locations.length === 0) return;
    fetchingRef.current = true;

    try {
      // One comma-separated Open-Meteo request (chunked at 50 locations) instead
      // of N staggered requests, so a long timezone list stays a single fetch.
      const results = await fetchWeatherBatch(
        locations.map((loc) => ({ id: loc.id, coordinates: loc.coordinates })),
        signal
      );

      // fetchWeatherBatch swallows every error (including aborts) and returns an
      // empty/partial map. Committing that verbatim would blank the UI and
      // overwrite the cache with nothing, so bail on abort and otherwise merge —
      // a location that failed this round keeps its last good value.
      if (signal?.aborted) return;
      schedulerRef.current?.markRefreshed();
      if (Object.keys(results).length === 0) return;

      // Keep only the locations this run was actually about, so removing a city
      // drops its reading instead of leaving it in state and the cache forever.
      // Merged outside the state updater: updaters must be pure, and React can
      // invoke them more than once (StrictMode, concurrent replay), which would
      // otherwise persist a map that was never committed.
      const wanted = new Set(locations.map((loc) => loc.id));
      const merged: Record<string, WeatherData> = {};
      for (const [id, value] of Object.entries(weatherRef.current)) {
        if (wanted.has(id)) merged[id] = value;
      }
      Object.assign(merged, results);
      setWeather(merged);
      saveCache(merged);
      setLoading(false);
    } finally {
      fetchingRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationsKey]);

  // Initial load — try cache first, then defer the network fetch until the
  // browser is idle so it doesn't compete with first-paint work.
  useEffect(() => {
    const controller = new AbortController();
    const cached = loadCache();
    let hydrateFrame = 0;
    if (cached) {
      const data = cached.data;
      hydrateFrame = requestAnimationFrame(() => {
        setWeather(data);
        setLoading(false);
      });
    }

    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const w = window as IdleWindow;
    let handle: number | ReturnType<typeof setTimeout>;
    if (typeof w.requestIdleCallback === "function") {
      handle = w.requestIdleCallback(() => fetchAll(controller.signal), { timeout: 2000 });
    } else {
      handle = setTimeout(() => fetchAll(controller.signal), 250);
    }
    return () => {
      controller.abort();
      if (hydrateFrame) cancelAnimationFrame(hydrateFrame);
      if (typeof handle === "number" && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(handle);
      } else {
        clearTimeout(handle as ReturnType<typeof setTimeout>);
      }
    };
  }, [fetchAll]);

  // Periodic refresh — paused while the tab is hidden, with one timer owned by
  // the scheduler and an AbortController cancelled on cleanup/unmount.
  useEffect(() => {
    const controller = new AbortController();
    const scheduler = createRefreshScheduler({
      intervalMs: REFRESH_INTERVAL,
      onRefresh: () => {
        void fetchAll(controller.signal);
      },
    });
    schedulerRef.current = scheduler;
    scheduler.start();
    return () => {
      scheduler.stop();
      if (schedulerRef.current === scheduler) schedulerRef.current = null;
      controller.abort();
    };
  }, [fetchAll]);

  return { weather, loading, unit, toggleUnit };
}
