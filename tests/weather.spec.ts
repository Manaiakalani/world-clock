import { test, expect } from "@playwright/test";
import { OPEN_METEO, gotoApp } from "./helpers";

test("batches Open-Meteo requests and maps each response to the right region card", async ({ page }) => {
  const requests: URL[] = [];
  await page.route(OPEN_METEO, async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const lats = (url.searchParams.get("latitude") ?? "").split(",");
    const lons = (url.searchParams.get("longitude") ?? "").split(",");
    const body = lats.map((lat, i) => ({
      ...(i > 0 ? { location_id: i } : {}),
      latitude: Number(lat),
      longitude: Number(lons[i]),
      current: {
        temperature_2m: 20 + i,
        weather_code: 0,
        is_day: 1,
      },
      daily: {
        sunrise: ["2026-01-01T06:30"],
        sunset: ["2026-01-01T17:45"],
      },
    }));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    });
  });

  await gotoApp(page);

  // Default zones should arrive in one batched request, not one request each.
  await expect.poll(() => requests.length, { timeout: 15_000 }).toBe(1);
  const cards = page.locator(".region-card");
  await expect(cards.first()).toContainText("20°", { timeout: 15_000 });
  const url = requests[0];
  const lats = (url.searchParams.get("latitude") ?? "").split(",");
  const lons = (url.searchParams.get("longitude") ?? "").split(",");
  expect(lats.length).toBeGreaterThan(1);
  expect(lons.length).toBe(lats.length);

  // Cards render in the same order the coordinates were requested, so each
  // card's temperature proves the array response was mapped back correctly.
  const count = await cards.count();
  expect(count).toBe(lats.length);
  for (let i = 0; i < count; i++) {
    await expect(cards.nth(i)).toContainText(`${20 + i}°`, { timeout: 15_000 });
  }
});

test("pauses weather refresh while the document is hidden", async ({ page }) => {
  await page.clock.install();
  const requests: URL[] = [];
  await page.route(OPEN_METEO, async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const lats = (url.searchParams.get("latitude") ?? "").split(",");
    const body = lats.map((_, i) => ({
      ...(i > 0 ? { location_id: i } : {}),
      current: { temperature_2m: 15, weather_code: 1, is_day: 1 },
      daily: { sunrise: ["2026-01-01T06:30"], sunset: ["2026-01-01T17:45"] },
    }));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    });
  });

  await page.goto("/", { waitUntil: "load" });
  await page.clock.runFor(3_000);
  await expect(page.locator(".region-card").first()).toContainText("15°");
  const initialRequests = requests.length;
  expect(initialRequests).toBe(1);

  // Advance one refresh interval while visible: exactly one new request.
  await page.clock.fastForward(15 * 60 * 1000);
  await expect.poll(() => requests.length).toBe(initialRequests + 1);

  // Hide the tab, then advance two intervals: no refresh should fire.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(30 * 60 * 1000);
  expect(requests.length).toBe(initialRequests + 1);

  // Becoming visible after an overdue interval catches up once, not repeatedly.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => requests.length).toBe(initialRequests + 2);
  await page.clock.runFor(1_000);
  expect(requests.length).toBe(initialRequests + 2);
});
