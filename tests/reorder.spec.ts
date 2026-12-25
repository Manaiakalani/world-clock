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
  // Cards take their accessible name from their visible content (WCAG 2.5.3),
  // so identify them by city via the reorder buttons' labels.
  const moveUps = page.getByRole("button", { name: /^Move .+ up$/ });
  const firstLabel = await moveUps.nth(0).getAttribute("aria-label");
  const secondLabel = await moveUps.nth(1).getAttribute("aria-label");
  expect(firstLabel).toBeTruthy();
  expect(secondLabel).toBeTruthy();
  const firstCity = firstLabel!.replace(/^Move /, "").replace(/ up$/, "");
  const secondCity = secondLabel!.replace(/^Move /, "").replace(/ up$/, "");
  await expect(cards.nth(0)).toContainText(firstCity);
  await expect(cards.nth(1)).toContainText(secondCity);

  const moveUp = page.getByRole("button", { name: `Move ${secondCity} up`, exact: true });
  await expect(moveUp).toBeVisible();
  const box = await moveUp.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);

  await moveUp.click();
  await expect(cards.nth(0)).toContainText(secondCity);
  // Once the card reaches the top, its "move up" button is disabled; focus
  // should land on the opposite arrow so keyboard users keep their place.
  const moveDown = page.getByRole("button", { name: `Move ${secondCity} down`, exact: true });
  await expect(moveDown).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cards.nth(0)).toContainText(firstCity);
});
