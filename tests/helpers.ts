import { expect, type Page, type Response } from "@playwright/test";

/** The app's only third-party fetch. Tests intercept it so CI does not depend
 *  on that API being fast or reachable. The browser still issues the request,
 *  so CSP connect-src still applies. */
export const OPEN_METEO = /https:\/\/api\.open-meteo\.com\//;

function stubForecast(index: number) {
  return {
    ...(index > 0 ? { location_id: index } : {}),
    current: {
      temperature_2m: 18 + index,
      weather_code: 1,
      is_day: 1,
    },
    daily: {
      sunrise: ["2026-01-01T06:30"],
      sunset: ["2026-01-01T17:45"],
    },
  };
}

/** Fulfil Open-Meteo requests with the same shape the real API uses: a single
 *  object for one coordinate, an ordered array for comma-separated batches. */
export async function stubOpenMeteo(page: Page): Promise<void> {
  await page.route(OPEN_METEO, (route) => {
    const url = new URL(route.request().url());
    const lats = (url.searchParams.get("latitude") ?? "").split(",").filter(Boolean);
    const lons = (url.searchParams.get("longitude") ?? "").split(",").filter(Boolean);
    const count = Math.max(lats.length, lons.length, 1);
    const forecasts = Array.from({ length: count }, (_, i) => stubForecast(i));
    const body = count === 1 ? forecasts[0] : forecasts;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    });
  });
}

/** Wait until the client app has painted: a canvas is on screen and at least
 *  one region card exists. These are the same signals the security-headers
 *  spec already asserted after navigation. */
export async function waitForAppReady(page: Page, requireCanvas = true): Promise<void> {
  if (requireCanvas) await expect(page.locator("canvas").first()).toBeVisible();
  await expect(page.locator(".region-card").first()).toBeVisible();
}

/** Navigate without networkidle. A continuously animating WebGL globe plus
 *  weather fetches can keep the network busy forever, so wait on real UI
 *  readiness instead. */
export async function gotoApp(
  page: Page,
  waitUntil: "load" | "domcontentloaded" = "load",
  requireCanvas = true
): Promise<Response | null> {
  const res = await page.goto("/", { waitUntil });
  await waitForAppReady(page, requireCanvas);
  return res;
}
