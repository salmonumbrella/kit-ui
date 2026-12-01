import { expect, test, type Page } from "@playwright/test";
import type { StatusStripCell } from "../../src/lib/components/status-strip.js";
import { gotoPage } from "./helpers.js";

test.beforeEach(async ({ page }) => {
  await gotoPage(page, "status-strip");
});

const runs = (count: number): StatusStripCell[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `run-${i}`,
    tone: i === 3 ? "danger" : "success",
    label: `Run ${i}: ${i === 3 ? "failed" : "passed"}`,
  }));

interface MountOptions {
  cells: StatusStripCell[];
  variant?: "bars" | "slots";
  nowIndex?: number;
  ariaLabel: string;
  summary?: string;
  interactive?: boolean;
  richTooltip?: boolean;
  width?: number;
}

/** Mount a strip between two buttons, so Tab order around it is observable. */
async function mountStrip(page: Page, options: MountOptions) {
  return page.evaluateHandle(async ({ interactive, richTooltip, width, ...props }) => {
    const [{ mountReactive }, { default: StatusStrip }, { createRawSnippet }] = await Promise.all([
      import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
      import("/src/lib/components/StatusStrip.svelte"),
      import("/node_modules/.vite/deps/svelte.js"),
    ]);
    document.body.replaceChildren();
    const before = document.createElement("button");
    before.textContent = "Before";
    const host = document.createElement("div");
    host.dataset.testid = "host";
    if (width !== undefined) host.style.width = `${width}px`;
    const after = document.createElement("button");
    after.textContent = "After";
    document.body.append(before, host, after);
    const record = window as unknown as { selects: [string, number][] };
    record.selects = [];
    return mountReactive(StatusStrip, host, {
      ...props,
      onselect: interactive
        ? (key: string, index: number) => record.selects.push([key, index])
        : undefined,
      tooltip: richTooltip
        ? createRawSnippet((cell: () => StatusStripCell, index: () => number) => ({
            render: () => `<span data-testid="rich">${cell().label} at ${index()}</span>`,
          }))
        : undefined,
    });
  }, options);
}

const selects = (page: Page) =>
  page.evaluate(() => (window as unknown as { selects: [string, number][] }).selects);

test("an interactive strip is one Tab stop that starts on the now cell", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "After" })).toBeFocused();
});

test("without a now cell the newest cell takes the Tab stop", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), ariaLabel: "Runs", interactive: true });
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Run 4: passed" })).toBeFocused();
});

test("arrows, Home and End move focus without selecting", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  await page.getByRole("button", { name: "Run 2: passed" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Run 3: failed" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("button", { name: "Run 4: passed" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByRole("button", { name: "Run 0: passed" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "Run 0: passed" })).toBeFocused();
  expect(await selects(page)).toEqual([]);

  // The Tab stop remembers the last focused cell.
  await page.getByRole("button", { name: "After" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Run 0: passed" })).toBeFocused();
});

test("Enter, Space and click each select a cell once", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  await page.getByRole("button", { name: "Run 2: passed" }).focus();
  await page.keyboard.press("Enter");
  expect(await selects(page)).toEqual([["run-2", 2]]);
  await page.keyboard.press("Space");
  expect(await selects(page)).toEqual([
    ["run-2", 2],
    ["run-2", 2],
  ]);
  await page.getByRole("button", { name: "Run 3: failed" }).click();
  expect(await selects(page)).toEqual([
    ["run-2", 2],
    ["run-2", 2],
    ["run-3", 3],
  ]);
});

test("a removed focused cell hands the Tab stop back to the now cell", async ({ page }) => {
  const fixture = await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
  });
  await page.getByRole("button", { name: "Run 0: passed" }).focus();
  await fixture.evaluate((strip, cells) => strip.update({ cells }), runs(5).slice(1));
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Run 3: failed" })).toBeFocused();
});

test("the demo readout shows the last selected cell", async ({ page }) => {
  const strip = page.getByTestId("status-strip-interactive");
  await strip.getByRole("button", { name: "Run 20 · passed" }).focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("status-strip-event")).toHaveText("run-0 (index 0)");
});

test("the demo strip without onselect is a labelled picture", async ({ page }) => {
  await expect(
    page
      .getByTestId("status-strip-runs")
      .getByRole("img", { name: "Last 20 runs: 17 passed, 2 failed, 1 skipped" }),
  ).toBeVisible();
});

test("the narrow demo keeps all 90 bars inside its box", async ({ page }) => {
  const box = page.getByTestId("status-strip-narrow");
  const host = await box.boundingBox();
  const rects = await box
    .locator(".kit-status-strip__cell")
    .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().right));
  expect(rects).toHaveLength(90);
  for (const right of rects) expect(right).toBeLessThanOrEqual(host!.x + host!.width + 0.5);
});

test("focus shows a rich tooltip when one is given", async ({ page }) => {
  await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
    richTooltip: true,
  });
  const cell = page.getByRole("button", { name: "Run 2: passed" });
  await cell.focus();
  const tip = page.getByRole("tooltip");
  await expect(tip.getByTestId("rich")).toHaveText("Run 2: passed at 2");
  const id = await tip.getAttribute("id");
  await expect(cell).toHaveAttribute("aria-describedby", id!);
});

test("hovering a passive cell shows its plain label", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), ariaLabel: "Runs" });
  await page.locator(".kit-status-strip__cell").nth(3).hover();
  await expect(page.getByRole("tooltip")).toHaveText("Run 3: failed");
});

test("a strip without onselect is one labelled image and adds no Tab stop", async ({ page }) => {
  await mountStrip(page, {
    cells: runs(5),
    ariaLabel: "Last 5 runs",
    summary: "4 passed, 1 failed",
  });
  await expect(page.getByRole("img", { name: "Last 5 runs: 4 passed, 1 failed" })).toBeVisible();
  await expect(page.getByTestId("host").getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("host").getByRole("list")).toHaveCount(0);
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "After" })).toBeFocused();
});

test("the now cell carries the now line", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 1, ariaLabel: "Runs" });
  const items = page.locator(".kit-status-strip__item");
  await expect(page.locator(".kit-status-strip__now")).toHaveCount(1);
  await expect(items.nth(1).locator(".kit-status-strip__now")).toHaveCount(1);
});

test("a pending slot has a dashed outline and no fill", async ({ page }) => {
  const pending = page
    .getByTestId("status-strip-pending")
    .locator(".kit-status-strip__cell--pending");
  const outline = await pending
    .first()
    .evaluate((cell) => getComputedStyle(cell, "::before").borderTopStyle);
  expect(outline).toBe("dashed");
  await expect(pending.first().locator(".kit-status-strip__fill")).toHaveCount(0);
});

test("a bar fills from the bottom to its value", async ({ page }) => {
  await mountStrip(page, {
    cells: [
      { key: "a", tone: "success", label: "Half", value: 0.5 },
      { key: "b", tone: "danger", label: "None", value: 0 },
    ],
    variant: "bars",
    ariaLabel: "Uptime",
  });
  const cells = page.locator(".kit-status-strip__cell");
  const half = cells.nth(0);
  const fill = half.locator(".kit-status-strip__fill");
  const [box, fillBox] = await Promise.all([half.boundingBox(), fill.boundingBox()]);
  expect(box!.height).toBe(28);
  expect(fillBox!.height).toBe(14);
  expect(fillBox!.y + fillBox!.height).toBe(box!.y + box!.height);
  await expect(cells.nth(1).locator(".kit-status-strip__fill")).toHaveCount(0);
});

test("a 90-bar strip in a narrow container stays within it", async ({ page }) => {
  await mountStrip(page, {
    cells: Array.from({ length: 90 }, (_, i) => ({
      key: `day-${i}`,
      tone: "success" as const,
      label: `Day ${i}`,
    })),
    variant: "bars",
    ariaLabel: "90 days",
    width: 360,
  });
  const host = await page.getByTestId("host").boundingBox();
  const rights = await page
    .locator(".kit-status-strip__cell")
    .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect()));
  expect(rights).toHaveLength(90);
  for (const rect of rights) {
    expect(rect.width).toBeGreaterThan(0);
    expect(rect.right).toBeLessThanOrEqual(host!.x + host!.width + 0.5);
  }
});

test("cells keep their full width when the container has room", async ({ page }) => {
  const slot = page
    .getByTestId("status-strip-interactive")
    .locator(".kit-status-strip__cell")
    .first();
  const bar = page.getByTestId("status-strip-bars").locator(".kit-status-strip__cell").first();
  expect((await slot.boundingBox())!.width).toBe(10);
  expect((await bar.boundingBox())!.width).toBe(6);
});

test("at 640px the 90-bar strip shrinks inside its card", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  const strip = page.getByTestId("status-strip-bars").locator(".kit-status-strip");
  const card = page
    .getByTestId("status-strip-bars")
    .locator("xpath=ancestor::*[contains(@class,'demo-section__canvas')]");
  const [stripBox, cardBox] = await Promise.all([strip.boundingBox(), card.boundingBox()]);
  expect(stripBox!.x + stripBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640);
});

const ninetyDays = (pending = false): StatusStripCell[] =>
  Array.from({ length: 90 }, (_, i) => ({
    key: `day-${i}`,
    tone: pending ? ("muted" as const) : ("success" as const),
    label: `Day ${i}`,
    pending,
  }));

/** Every cell sits inside the host, has width, and is the button the
 * pointer reaches at its center. */
async function expectCellsFit(page: Page) {
  const result = await page.getByTestId("host").evaluate((host) => {
    const box = host.getBoundingClientRect();
    const buttons = [...host.querySelectorAll<HTMLElement>("button.kit-status-strip__cell")];
    return {
      host: { left: box.left, right: box.right },
      cells: buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        const item = button.closest(".kit-status-strip__item")!.getBoundingClientRect();
        const hit = document
          .elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
          ?.closest("button");
        return {
          left: rect.left,
          right: rect.right,
          width: rect.width,
          itemWidth: item.width,
          reached: hit === button,
        };
      }),
      now: host.querySelector(".kit-status-strip__now")?.getBoundingClientRect().toJSON(),
    };
  });
  expect(result.cells).toHaveLength(90);
  for (const cell of result.cells) {
    expect(cell.width).toBeGreaterThan(0);
    expect(cell.width).toBeLessThanOrEqual(cell.itemWidth + 0.01);
    expect(cell.left).toBeGreaterThanOrEqual(result.host.left - 0.5);
    expect(cell.right).toBeLessThanOrEqual(result.host.right + 0.5);
    expect(cell.reached).toBe(true);
  }
  return result;
}

for (const width of [240, 150]) {
  test(`90 bars fit a ${width}px host, each visible and reachable`, async ({ page }) => {
    await mountStrip(page, {
      cells: ninetyDays(),
      variant: "bars",
      nowIndex: 89,
      ariaLabel: "90 days",
      interactive: true,
      width,
    });
    const { host, now } = await expectCellsFit(page);
    expect(now!.width).toBeGreaterThan(0);
    expect(now!.right).toBeLessThanOrEqual(host.right + 0.5);
  });
}

test("90 pending slots fit a 280px host without the outline widening them", async ({ page }) => {
  await mountStrip(page, {
    cells: ninetyDays(true),
    variant: "slots",
    ariaLabel: "90 check-ins",
    interactive: true,
    width: 280,
  });
  await expectCellsFit(page);
});

/** Mount `count` default slots into the element marked `data-testid="host"`
 * in `layout`, and return the strip's and every cell's rendered width. */
async function slotWidthsIn(page: Page, layout: string, count = 20) {
  return page.evaluate(
    async ({ layout, count }) => {
      const [{ mountReactive }, { default: StatusStrip }] = await Promise.all([
        import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
        import("/src/lib/components/StatusStrip.svelte"),
      ]);
      document.body.innerHTML = layout;
      const host = document.querySelector<HTMLElement>('[data-testid="host"]')!;
      mountReactive(StatusStrip, host, {
        cells: Array.from({ length: count }, (_, i) => ({
          key: `run-${i}`,
          tone: "success" as const,
          label: `Run ${i}`,
        })),
        variant: "slots" as const,
        ariaLabel: "Runs",
      });
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const cells = [...host.querySelectorAll(".kit-status-strip__cell")];
      return {
        strip: host.querySelector(".kit-status-strip")!.getBoundingClientRect().width,
        host: host.getBoundingClientRect().width,
        cells: cells.map((cell) => cell.getBoundingClientRect().width),
      };
    },
    { layout, count },
  );
}

// 20 slots at 10px with 2px gaps.
const FULL_SLOTS = 20 * 10 + 19 * 2;

test("20 slots keep their full size in an auto-width flex item", async ({ page }) => {
  const sizes = await slotWidthsIn(
    page,
    `<div style="display:flex;gap:8px;width:900px"><span>Job</span><div data-testid="host"></div></div>`,
  );
  expect(sizes.cells).toEqual(Array(20).fill(10));
  expect(sizes.strip).toBe(FULL_SLOTS);
  expect(sizes.host).toBe(FULL_SLOTS);
});

test("20 slots keep their full size in an auto-layout table cell", async ({ page }) => {
  const sizes = await slotWidthsIn(
    page,
    `<table><tr><td>Job</td><td data-testid="host"></td></tr></table>`,
  );
  expect(sizes.cells).toEqual(Array(20).fill(10));
  expect(sizes.strip).toBe(FULL_SLOTS);
});

test("an auto-width flex item still shrinks the strip in a narrow row", async ({ page }) => {
  const sizes = await slotWidthsIn(
    page,
    `<div style="display:flex;gap:8px;width:150px"><span data-testid="name">Job</span><div data-testid="host"></div></div>`,
  );
  const name = await page.getByTestId("name").boundingBox();
  const row = 150 - 8 - name!.width;
  expect(sizes.host).toBeLessThanOrEqual(row + 0.5);
  expect(sizes.strip).toBeLessThanOrEqual(sizes.host + 0.5);
  for (const width of sizes.cells) {
    expect(width).toBeGreaterThanOrEqual(1);
    expect(width).toBeLessThan(10);
  }
});

test("a zero-uptime bar has no fill but looks different from missing data", async ({ page }) => {
  await mountStrip(page, {
    cells: [
      { key: "down", tone: "danger", value: 0, label: "Down" },
      { key: "missing", tone: "empty", label: "No data" },
    ],
    variant: "bars",
    ariaLabel: "Days",
  });
  const cells = page.locator(".kit-status-strip__cell");
  await expect(cells.nth(0).locator(".kit-status-strip__fill")).toHaveCount(0);
  const [down, missing] = await Promise.all([cells.nth(0).screenshot(), cells.nth(1).screenshot()]);
  expect(down.equals(missing)).toBe(false);
});

test("a plain tooltip does not repeat the cell name as its description", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  const cell = page.getByRole("button", { name: "Run 2: passed" });
  await cell.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Run 2: passed");
  await expect(cell).toHaveAccessibleName("Run 2: passed");
  await expect(cell).toHaveAccessibleDescription("");
});
