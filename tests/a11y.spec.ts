import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { gotoApp, stubOpenMeteo } from "./helpers";

// Only serious/critical issues fail the build. Moderate/minor findings are
// still printed so they can be triaged without blocking unrelated PRs.
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

async function analyze(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact && BLOCKING_IMPACTS.has(v.impact),
  );

  if (results.violations.length > 0) {
    console.log(
      `[a11y:${label}] all violations:`,
      JSON.stringify(
        results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
        })),
      ),
    );
  }

  expect(
    blocking.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        summary: n.failureSummary,
      })),
    })),
    `serious/critical axe violations on ${label}`,
  ).toEqual([]);
}

test.describe("Accessibility (axe)", () => {
  test("main view (desktop)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubOpenMeteo(page);
    await gotoApp(page);
    await analyze(page, "main-desktop");
  });

  test("main view (mobile)", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await stubOpenMeteo(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("canvas").first()).toBeVisible();
    await expect(page.locator("body")).toContainText(/World Clock|Add|Time/i);
    await analyze(page, "main-mobile");
  });

  test("timezone manager", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubOpenMeteo(page);
    await gotoApp(page);
    await page.getByRole("button", { name: "Manage timezones" }).click();
    await expect(page.getByRole("heading", { name: /timezone/i }).first()).toBeVisible();
    await analyze(page, "timezone-manager");
  });

  test("meeting planner", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubOpenMeteo(page);
    await gotoApp(page);
    await page.getByRole("button", { name: "Meeting planner" }).click();
    await expect(page.getByRole("heading", { name: /meeting/i }).first()).toBeVisible();
    await analyze(page, "meeting-planner");
  });

  test("quick search", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubOpenMeteo(page);
    await gotoApp(page);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.locator('input[role="combobox"]')).toBeVisible();
    await analyze(page, "quick-search");
  });

  test("about dialog", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubOpenMeteo(page);
    await gotoApp(page);
    await page.getByRole("button", { name: "About World Clock" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await analyze(page, "about-dialog");
  });
});
