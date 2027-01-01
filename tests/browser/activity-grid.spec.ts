import { expect, test, type Locator, type Page } from "@playwright/test";
import { gotoPage } from "./helpers.js";

// The demo grid is fixed: 12 weeks ending Thursday, December 3, 2026, so its
// first day is Monday, September 14.

function demoGrid(page: Page): Locator {
  return page.getByTestId("activity-grid-default").getByRole("grid", {
    name: "Emails and meetings, last 12 weeks",
  });
}

const day = (grid: Locator, date: string) => grid.locator(`[data-date="${date}"]`);

async function mountGrid(page: Page) {
  await gotoPage(page, "activity-grid");
  return page.evaluateHandle(async () => {
    const [{ mountReactive }, { default: ActivityGrid }] = await Promise.all([
      import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
      import("/src/lib/components/ActivityGrid.svelte"),
    ]);
    document.body.replaceChildren();
    const host = document.createElement("div");
    document.body.append(host);
    return mountReactive(ActivityGrid, host, {
      days: [],
      end: "2026-12-03",
      ariaLabel: "Fixture",
    });
  });
}

async function restInGap(page: Page): Promise<void> {
  const grid = demoGrid(page);
  const older = (await day(grid, "2026-11-26").boundingBox())!;
  const newer = (await day(grid, "2026-12-03").boundingBox())!;
  await page.mouse.move((older.x + older.width + newer.x) / 2, newer.y + newer.height / 2);
}

test("resting in a gap after tabbing in and out shows no words", async ({ page }) => {
  await gotoPage(page, "activity-grid");
  const grid = demoGrid(page);
  const tooltip = page.getByRole("tooltip");
  await day(grid, "2026-12-03").focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(grid.locator(":focus")).toHaveCount(0);
  await expect(tooltip).toHaveCount(0);
  await restInGap(page);
  // Past the open delay.
  await page.waitForTimeout(500);
  await expect(tooltip).toHaveCount(0);
});

test("draws seven rows of days, blank after the end day, with one tab stop", async ({ page }) => {
  const fixture = await mountGrid(page);
  const grid = page.getByRole("grid", { name: "Fixture" });
  await expect(grid.getByRole("row")).toHaveCount(7);
  await expect(grid.getByRole("gridcell")).toHaveCount(84);
  await expect(grid.locator("[data-date]")).toHaveCount(81);
  await expect(day(grid, "2026-09-17")).toHaveAccessibleName("Thursday, September 17, 2026");

  const stop = grid.locator('[tabindex="0"]');
  await expect(stop).toHaveCount(1);
  await expect(stop).toHaveAttribute("data-date", "2026-12-03");
  await day(grid, "2026-11-26").focus();
  await fixture.evaluate((f) => f.update({ end: "2026-12-10" }));
  await expect(day(grid, "2026-11-26")).toBeFocused();
  await expect(stop).toHaveCount(1);
  await expect(stop).toHaveAttribute("data-date", "2026-11-26");
  await fixture.evaluate((f) => f.update({ end: "2027-06-03" }));
  await expect(stop).toHaveCount(1);
  await expect(stop).toHaveAttribute("data-date", "2027-06-03");
});

test("arrows move a week or a day, say the day's words, and stop at the edges", async ({
  page,
}) => {
  await gotoPage(page, "activity-grid");
  const grid = demoGrid(page);
  const tooltip = page.getByRole("tooltip");
  async function press(from: string, key: string, to: string): Promise<void> {
    await day(grid, from).focus();
    await page.keyboard.press(key);
    await expect(day(grid, to)).toBeFocused();
    await expect(tooltip).toHaveText((await day(grid, to).getAttribute("aria-label"))!);
  }
  await press("2026-12-03", "ArrowLeft", "2026-11-26");
  await press("2026-11-26", "ArrowRight", "2026-12-03");
  // Up and Down cross from one week to the next.
  await press("2026-11-30", "ArrowUp", "2026-11-29");
  await press("2026-11-29", "ArrowDown", "2026-11-30");
  await press("2026-12-03", "ArrowRight", "2026-12-03");
  await press("2026-12-03", "ArrowDown", "2026-12-03");
  await press("2026-09-14", "ArrowLeft", "2026-09-14");
  await press("2026-09-14", "ArrowUp", "2026-09-14");
});

test("Enter and Space leave a focused day's words showing", async ({ page }) => {
  await gotoPage(page, "activity-grid");
  const grid = demoGrid(page);
  const tooltip = page.getByRole("tooltip");
  await day(grid, "2026-12-03").focus();
  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(tooltip).toHaveText("Thu, Dec 3: 4 emails, 2 meetings");
  }
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
});

test("a resting pointer does not replace the words of a day reached by arrow", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-15T08:00:00") });
  await gotoPage(page, "activity-grid");
  await page.clock.pauseAt(new Date("2026-01-15T09:00:00"));
  const grid = demoGrid(page);
  // The grid opens with no hover delay, so nothing is pending at the key press.
  // With a delay, the stopped clock would hold the hover's words back until
  // after the arrow, and they would replace the arrowed day's.
  await day(grid, "2026-09-16").hover();
  await day(grid, "2026-12-03").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(day(grid, "2026-11-26")).toBeFocused();
  await page.clock.runFor(1000);
  await expect(page.getByRole("tooltip")).toHaveText(
    (await day(grid, "2026-11-26").getAttribute("aria-label"))!,
  );
});

test("the pointer shows one day's words at a time, also after Escape", async ({ page }) => {
  await gotoPage(page, "activity-grid");
  const grid = demoGrid(page);
  const tooltip = page.getByRole("tooltip");
  for (const date of ["2026-09-14", "2026-09-15", "2026-09-16"]) {
    await day(grid, date).hover();
    await expect(tooltip).toHaveText((await day(grid, date).getAttribute("aria-label"))!);
  }
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await day(grid, "2026-12-03").hover();
  await expect(tooltip).toHaveText("Thu, Dec 3: 4 emails, 2 meetings");
});

test("on a narrow touch screen the squares shrink to fit and a tap shows the words", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await gotoPage(page, "activity-grid");
  const grid = page.getByTestId("activity-grid-sunday").getByRole("grid");
  const fit = await grid.evaluate((el) => {
    const squares = [...el.querySelectorAll("[data-date]")].map((day) =>
      day.getBoundingClientRect(),
    );
    return {
      overflow: el.scrollWidth - el.clientWidth,
      widest: Math.max(...squares.map((box) => box.width)),
      narrowest: Math.min(...squares.map((box) => box.width)),
      skew: Math.max(...squares.map((box) => Math.abs(box.width - box.height))),
    };
  });
  expect(fit.overflow).toBe(0);
  expect(fit.widest).toBeLessThan(24);
  expect(fit.narrowest).toBeGreaterThan(4);
  expect(fit.skew).toBeLessThan(0.5);
  const twelve = demoGrid(page);
  await day(twelve, "2026-09-16").tap();
  await expect(page.getByRole("tooltip")).toHaveText("Wed, Sep 16: 6 emails, 2 meetings");
  await context.close();
});

test("only days with a square set the shades", async ({ page }) => {
  const fixture = await mountGrid(page);
  await fixture.evaluate((f) =>
    f.update({
      days: [
        { date: "2026-09-10", count: 40, label: "Before the grid" },
        { date: "2026-11-10", count: 9, label: "Busiest" },
      ],
    }),
  );
  const grid = page.getByRole("grid", { name: "Fixture" });
  await expect(day(grid, "2026-11-10")).toHaveAttribute("data-step", "4");
});

test("a count that is not finite shades as 0 and keeps its words", async ({ page }) => {
  const fixture = await mountGrid(page);
  await fixture.evaluate((f) =>
    f.update({
      days: [
        { date: "2026-11-10", count: 9, label: "Busiest" },
        { date: "2026-11-11", count: NaN, label: "Not a number" },
        { date: "2026-11-12", count: Infinity, label: "Endless" },
      ],
    }),
  );
  const grid = page.getByRole("grid", { name: "Fixture" });
  await expect(day(grid, "2026-11-10")).toHaveAttribute("data-step", "4");
  await expect(day(grid, "2026-11-11")).toHaveAttribute("data-step", "0");
  await expect(day(grid, "2026-11-11")).toHaveAccessibleName("Not a number");
  await expect(day(grid, "2026-11-12")).toHaveAttribute("data-step", "0");
  await expect(day(grid, "2026-11-12")).toHaveAccessibleName("Endless");
});

test("the five steps differ", async ({ page }) => {
  await gotoPage(page, "activity-grid");
  const grid = demoGrid(page);
  const paints: string[] = [];
  for (const step of [0, 1, 2, 3, 4]) {
    paints.push(
      await grid
        .locator(`[data-step="${step}"]`)
        .first()
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return `${style.backgroundColor} ${style.boxShadow}`;
        }),
    );
  }
  expect(new Set(paints).size).toBe(5);
});
