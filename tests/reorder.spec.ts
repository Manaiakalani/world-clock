import { test, expect } from "@playwright/test";
import { gotoApp, stubOpenMeteo } from "./helpers";

test("the server-rendered initial shell includes loading UI", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("Loading your saved regions");
});

test("regions can be reordered with focusable 44px buttons", async ({ page }) => {
  await stubOpenMeteo(page);
  await gotoApp(page, "domcontentloaded", false);
  await page.getByRole("button", { name: /^Custom order/ }).click();

  const cards = page.locator(".region-card");
  const originalFirstLabel = await cards.nth(0).getAttribute("aria-label");
  const originalSecondLabel = await cards.nth(1).getAttribute("aria-label");
  expect(originalFirstLabel).toBeTruthy();
  expect(originalSecondLabel).toBeTruthy();

  const secondCity = originalSecondLabel!.split(",")[0];
  const moveUp = page.getByRole("button", { name: `Move ${secondCity} up`, exact: true });
  await expect(moveUp).toBeVisible();
  const box = await moveUp.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);

  await moveUp.click();
  await expect(cards.nth(0)).toHaveAttribute("aria-label", originalSecondLabel!);
  await expect(moveUp).toBeFocused();

  const moveDown = page.getByRole("button", { name: `Move ${secondCity} down`, exact: true });
  await moveDown.focus();
  await page.keyboard.press("Enter");
  await expect(cards.nth(0)).toHaveAttribute("aria-label", originalFirstLabel!);
});
