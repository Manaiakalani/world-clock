import test from "node:test";
import assert from "node:assert/strict";
import { fetchWeatherBatch } from "../src/lib/weather.ts";

type FetchCall = { url: URL; init?: RequestInit };

function mockFetch(payload: unknown, status = 200): FetchCall[] {
  const calls: FetchCall[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: new URL(String(input)), init });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

function forecast(
  temperature: number,
  code: number,
  isDay = 1,
  extra: Record<string, unknown> = {}
) {
  return {
    current: {
      temperature_2m: temperature,
      weather_code: code,
      is_day: isDay,
    },
    daily: {
      sunrise: ["2026-01-01T06:30"],
      sunset: ["2026-01-01T17:45"],
    },
    ...extra,
  };
}

test("fetchWeatherBatch sends comma-separated coordinates and maps array responses in order", async () => {
  const calls = mockFetch([
    forecast(10, 0, 1, { sunrise: undefined }),
    forecast(0, 0, 0),
    forecast(21.6, 61, 1),
  ]);
  const locations = [
    { id: "london", coordinates: [51.5074, -0.1278] as [number, number] },
    { id: "new-york", coordinates: [40.7128, -74.006] as [number, number] },
    { id: "tokyo", coordinates: [35.6762, 139.6503] as [number, number] },
  ];

  const result = await fetchWeatherBatch(locations);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.origin + calls[0].url.pathname, "https://api.open-meteo.com/v1/forecast");
  assert.equal(calls[0].url.searchParams.get("latitude"), "51.5074,40.7128,35.6762");
  assert.equal(calls[0].url.searchParams.get("longitude"), "-0.1278,-74.006,139.6503");
  assert.equal(calls[0].url.searchParams.get("current"), "temperature_2m,weather_code,is_day");
  assert.equal(calls[0].url.searchParams.get("daily"), "sunrise,sunset");
  assert.equal(calls[0].url.searchParams.get("timezone"), "auto");

  assert.deepEqual(Object.keys(result).sort(), ["london", "new-york", "tokyo"]);
  assert.equal(result.london.temperatureC, 10);
  assert.equal(result.london.temperatureF, 50);
  assert.equal(result.london.emoji, "☀️");
  assert.equal(result["new-york"].temperatureC, 0);
  assert.equal(result["new-york"].isDay, false);
  assert.equal(result["new-york"].emoji, "🌙");
  assert.equal(result.tokyo.temperatureC, 22);
  assert.equal(result.tokyo.label, "Light rain");
  assert.equal(result.tokyo.emoji, "🌧️");
  assert.equal(result.tokyo.sunrise, "2026-01-01T06:30");
  assert.equal(result.tokyo.sunset, "2026-01-01T17:45");
});

test("fetchWeatherBatch honours location_id when the response carries it", async () => {
  mockFetch([
    forecast(30, 0, 1, { location_id: 2 }),
    forecast(10, 0, 1, { location_id: 0 }),
    forecast(20, 0, 1, { location_id: 1 }),
  ]);
  const locations = [
    { id: "a", coordinates: [1, 2] as [number, number] },
    { id: "b", coordinates: [3, 4] as [number, number] },
    { id: "c", coordinates: [5, 6] as [number, number] },
  ];

  const result = await fetchWeatherBatch(locations);

  assert.equal(result.a.temperatureC, 10);
  assert.equal(result.b.temperatureC, 20);
  assert.equal(result.c.temperatureC, 30);
});

test("fetchWeatherBatch accepts a single object response for one location", async () => {
  const calls = mockFetch(forecast(12.4, 3, 1));
  const result = await fetchWeatherBatch([
    { id: "only", coordinates: [51.5, -0.1] },
  ]);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.searchParams.get("latitude"), "51.5");
  assert.equal(calls[0].url.searchParams.get("longitude"), "-0.1");
  assert.equal(result.only.temperatureC, 12);
  assert.equal(result.only.label, "Overcast");
});

test("fetchWeatherBatch rejects shape mismatches instead of misattributing weather", async () => {
  mockFetch(forecast(18, 1, 1));
  assert.deepEqual(
    await fetchWeatherBatch([
      { id: "a", coordinates: [1, 2] },
      { id: "b", coordinates: [3, 4] },
    ]),
    {}
  );

  mockFetch([forecast(18, 1, 1)]);
  assert.deepEqual(
    await fetchWeatherBatch([
      { id: "a", coordinates: [1, 2] },
      { id: "b", coordinates: [3, 4] },
    ]),
    {}
  );

  mockFetch([forecast(18, 1, 1), forecast(19, 1, 1), forecast(20, 1, 1)]);
  assert.deepEqual(
    await fetchWeatherBatch([
      { id: "a", coordinates: [1, 2] },
      { id: "b", coordinates: [3, 4] },
    ]),
    {}
  );
});

test("fetchWeatherBatch skips failed batches and entries missing current data", async () => {
  mockFetch({ error: true }, 500);
  assert.deepEqual(
    await fetchWeatherBatch([{ id: "a", coordinates: [1, 2] }]),
    {}
  );

  mockFetch([{ daily: { sunrise: ["x"] } }, forecast(9, 2, 1)]);
  const result = await fetchWeatherBatch([
    { id: "a", coordinates: [1, 2] },
    { id: "b", coordinates: [3, 4] },
  ]);
  assert.equal(result.a, undefined);
  assert.equal(result.b.temperatureC, 9);

  globalThis.fetch = (async () => {
    throw new TypeError("network down");
  }) as typeof fetch;
  assert.deepEqual(
    await fetchWeatherBatch([{ id: "a", coordinates: [1, 2] }]),
    {}
  );
});

test("fetchWeatherBatch chunks requests at 50 coordinates", async () => {
  const calls: URL[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url);
    const count = (url.searchParams.get("latitude") ?? "").split(",").length;
    return new Response(
      JSON.stringify(
        Array.from({ length: count }, (_, i) => forecast(i, 0, 1))
      ),
      { status: 200 }
    );
  }) as typeof fetch;

  const locations = Array.from({ length: 51 }, (_, i) => ({
    id: `loc-${i}`,
    coordinates: [i, -i] as [number, number],
  }));
  const result = await fetchWeatherBatch(locations);

  assert.equal(calls.length, 2);
  assert.equal(calls[0].searchParams.get("latitude")!.split(",").length, 50);
  assert.equal(calls[1].searchParams.get("latitude"), "50");
  assert.equal(Object.keys(result).length, 51);
  assert.equal(result["loc-0"].temperatureC, 0);
  assert.equal(result["loc-49"].temperatureC, 49);
  assert.equal(result["loc-50"].temperatureC, 0);
});

test("fetchWeatherBatch does not fetch after the signal is aborted", async () => {
  const calls = mockFetch([forecast(18, 1, 1)]);
  const controller = new AbortController();
  controller.abort();
  const result = await fetchWeatherBatch(
    [{ id: "a", coordinates: [1, 2] }],
    controller.signal
  );
  assert.deepEqual(result, {});
  assert.equal(calls.length, 0);
});
