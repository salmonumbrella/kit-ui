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

const days = (count: number, pending = false): StatusStripCell[] =>
  Array.from({ length: count }, (_, i) => ({
    key: `day-${i}`,
    tone: pending ? ("muted" as const) : ("success" as const),
    label: `Day ${i}`,
    pending,
  }));

interface MountOptions {
  cells: StatusStripCell[];
  variant?: "bars" | "slots";
  nowIndex?: number;
  ariaLabel: string;
  summary?: string;
  startLabel?: string;
  endLabel?: string;
  interactive?: boolean;
  richTooltip?: boolean;
  /** Host width in px. */
  width?: number;
  /** Host scrolls its overflow, so any overflow shows in scrollWidth. */
  scroll?: boolean;
  dir?: "rtl";
  /** Markup holding an element with `data-testid="host"`, replacing the
   * default host between two buttons. */
  layout?: string;
}

/** Mount a strip, by default between two buttons so Tab order around it is
 * observable. */
async function mountStrip(page: Page, options: MountOptions) {
  return page.evaluateHandle(
    async ({ interactive, richTooltip, width, scroll, dir, layout, ...props }) => {
      const [{ mountReactive }, { default: StatusStrip }, { createRawSnippet }] = await Promise.all(
        [
          import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
          import("/src/lib/components/StatusStrip.svelte"),
          import("/node_modules/.vite/deps/svelte.js"),
        ],
      );
      if (layout) {
        document.body.innerHTML = layout;
      } else {
        const before = document.createElement("button");
        before.textContent = "Before";
        const host = document.createElement("div");
        host.dataset.testid = "host";
        const after = document.createElement("button");
        after.textContent = "After";
        document.body.replaceChildren(before, host, after);
      }
      const host = document.querySelector<HTMLElement>('[data-testid="host"]')!;
      if (width !== undefined) host.style.width = `${width}px`;
      if (scroll) host.style.overflow = "auto";
      if (dir) host.dir = dir;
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
    },
    options,
  );
}

const selects = (page: Page) =>
  page.evaluate(() => (window as unknown as { selects: [string, number][] }).selects);

const focusedCells = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    return active?.matches("button.kit-status-strip__cell")
      ? active.getAttribute("aria-label")
      : null;
  });

test("an interactive strip is one Tab stop on the now cell, else the newest", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  await page.getByRole("button", { name: "Before" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "After" })).toBeFocused();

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

test("the demo readout shows the last selected cell, and the plain demo is a picture", async ({
  page,
}) => {
  const strip = page.getByTestId("status-strip-interactive");
  await strip.getByRole("button", { name: "Run 20 · passed" }).focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("status-strip-event")).toHaveText("run-0 (index 0)");
  await expect(
    page
      .getByTestId("status-strip-runs")
      .getByRole("img", { name: "Last 20 runs: 17 passed, 2 failed, 1 skipped" }),
  ).toBeVisible();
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

test("a plain tooltip does not repeat the cell name as its description", async ({ page }) => {
  await mountStrip(page, { cells: runs(5), nowIndex: 2, ariaLabel: "Runs", interactive: true });
  const cell = page.getByRole("button", { name: "Run 2: passed" });
  await cell.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Run 2: passed");
  await expect(cell).toHaveAccessibleName("Run 2: passed");
  await expect(cell).toHaveAccessibleDescription("");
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

// Each row mounts a strip in a host that scrolls its overflow (or flush to
// the page edge) and checks the strip adds no scroll, every cell sits inside
// the host with at least 1px, and the pointer reaches each cell.
const SIZING: {
  name: string;
  options: MountOptions;
  /** Exact cell width the row must keep. */
  cellWidth?: number;
  /** Viewport width; the strip is mounted flush to the page edge. */
  viewport?: number;
}[] = [
  { name: "90 bars in 360px", options: { cells: days(90), ariaLabel: "Days", width: 360 } },
  {
    name: "90 bars in 240px",
    options: { cells: days(90), ariaLabel: "Days", width: 240, nowIndex: 89, interactive: true },
  },
  {
    name: "90 bars in 150px",
    options: { cells: days(90), ariaLabel: "Days", width: 150, nowIndex: 89, interactive: true },
  },
  {
    name: "90 pending slots in 280px",
    options: {
      cells: days(90, true),
      variant: "slots",
      ariaLabel: "Check-ins",
      width: 280,
      interactive: true,
    },
  },
  {
    name: "20 slots in exactly their full 238px",
    options: {
      cells: runs(20),
      variant: "slots",
      ariaLabel: "Runs",
      width: 238,
      interactive: true,
    },
    cellWidth: 10,
  },
  {
    name: "90 bars in exactly 90px",
    options: { cells: days(90), ariaLabel: "Days", width: 90, nowIndex: 89, interactive: true },
    cellWidth: 1,
  },
  {
    name: "1 slot",
    options: { cells: runs(1), variant: "slots", ariaLabel: "Runs", width: 100, interactive: true },
    cellWidth: 10,
  },
  { name: "0 cells", options: { cells: [], ariaLabel: "Runs", width: 100 } },
  {
    name: "90 bars flush to a 300px page",
    options: {
      cells: days(90),
      ariaLabel: "Days",
      nowIndex: 89,
      interactive: true,
      layout: `<style>body{margin:0}</style><div data-testid="host"></div>`,
    },
    viewport: 300,
  },
];

for (const row of SIZING) {
  test(`sizing: ${row.name} stays inside its box without adding scroll`, async ({ page }) => {
    if (row.viewport) await page.setViewportSize({ width: row.viewport, height: 600 });
    await mountStrip(page, { ...row.options, scroll: !row.viewport });
    if (row.options.interactive) {
      // The last cell keeps its focus ring inside the box too.
      await page.getByRole("button", { name: row.options.cells.at(-1)!.label }).focus();
      await page.keyboard.press("End");
    }
    const result = await page.getByTestId("host").evaluate((host) => {
      const box = host.getBoundingClientRect();
      const cells = [...host.querySelectorAll<HTMLElement>(".kit-status-strip__cell")];
      return {
        left: box.left,
        right: box.right,
        scroll: host.scrollWidth - host.clientWidth,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        now: host.querySelector(".kit-status-strip__now")?.getBoundingClientRect().toJSON(),
        cells: cells.map((cell) => {
          const rect = cell.getBoundingClientRect();
          // Some whole-pixel point, as a mouse gives, lands on the cell.
          // Chromium hit-tests pixel-snapped boxes, so a fractional center
          // can land on a neighbouring 1px cell.
          let reached = false;
          for (let x = Math.floor(rect.left); x < rect.right && !reached; x++) {
            const hit = document.elementFromPoint(x, rect.top + rect.height / 2);
            reached = hit?.closest(".kit-status-strip__cell") === cell;
          }
          return { left: rect.left, right: rect.right, width: rect.width, reached };
        }),
      };
    });
    expect(result.cells).toHaveLength(row.options.cells.length);
    expect(result.scroll).toBeLessThanOrEqual(0);
    expect(result.page).toBeLessThanOrEqual(0);
    for (const cell of result.cells) {
      expect(cell.width).toBeGreaterThanOrEqual(1 - 0.01);
      if (row.cellWidth !== undefined) expect(cell.width).toBeCloseTo(row.cellWidth, 1);
      expect(cell.left).toBeGreaterThanOrEqual(result.left - 0.5);
      expect(cell.right).toBeLessThanOrEqual(result.right + 0.5);
      expect(cell.reached).toBe(true);
    }
    if (result.now) {
      expect(result.now.width).toBeGreaterThan(0);
      expect(result.now.right).toBeLessThanOrEqual(result.right + 0.5);
    }
  });
}

test("at 640px the 90-bar demo strip shrinks inside its card", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  const strip = page.getByTestId("status-strip-bars").locator(".kit-status-strip");
  const card = page
    .getByTestId("status-strip-bars")
    .locator("xpath=ancestor::*[contains(@class,'demo-section__canvas')]");
  const [stripBox, cardBox] = await Promise.all([strip.boundingBox(), card.boundingBox()]);
  expect(stripBox!.x + stripBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640);
});

// 20 slots at 10px with 2px gaps.
const FULL_SLOTS = 20 * 10 + 19 * 2;

// A box sized from its content gets the strip's full size when it has room.
const INTRINSIC: {
  name: string;
  layout: string;
  variant: "bars" | "slots";
  strip?: number;
  cellWidth?: number;
  /** Width of the row holding a 900px-or-narrower flex item. */
  narrowRow?: number;
}[] = [
  {
    name: "an auto-width flex item",
    layout: `<div style="display:flex;gap:8px;width:900px"><span>Job</span><div data-testid="host"></div></div>`,
    variant: "slots",
    strip: FULL_SLOTS,
    cellWidth: 10,
  },
  {
    name: "an auto-layout table cell",
    layout: `<table><tr><td>Job</td><td data-testid="host"></td></tr></table>`,
    variant: "slots",
    strip: FULL_SLOTS,
    cellWidth: 10,
  },
  {
    name: "a narrow flex row",
    layout: `<div style="display:flex;gap:8px;width:150px"><span data-testid="name">Job</span><div data-testid="host"></div></div>`,
    variant: "slots",
    narrowRow: 150,
  },
  {
    name: "an auto-width flex item of bars",
    layout: `<div style="display:flex;gap:8px;width:900px"><span>Job</span><div data-testid="host"></div></div>`,
    variant: "bars",
    cellWidth: 6,
  },
];

for (const row of INTRINSIC) {
  test(`intrinsic: 20 ${row.variant} in ${row.name}`, async ({ page }) => {
    await mountStrip(page, {
      cells: runs(20),
      variant: row.variant,
      ariaLabel: "Runs",
      layout: row.layout,
    });
    const sizes = await page.getByTestId("host").evaluate((host) => ({
      host: host.getBoundingClientRect().width,
      strip: host.querySelector(".kit-status-strip")!.getBoundingClientRect().width,
      cells: [...host.querySelectorAll(".kit-status-strip__cell")].map(
        (cell) => cell.getBoundingClientRect().width,
      ),
    }));
    expect(sizes.cells).toHaveLength(20);
    if (row.strip !== undefined) expect(sizes.strip).toBe(row.strip);
    if (row.cellWidth !== undefined) expect(sizes.cells).toEqual(Array(20).fill(row.cellWidth));
    if (row.narrowRow !== undefined) {
      const name = await page.getByTestId("name").boundingBox();
      expect(sizes.host).toBeLessThanOrEqual(row.narrowRow - 8 - name!.width + 0.5);
      expect(sizes.strip).toBeLessThanOrEqual(sizes.host + 0.5);
      for (const width of sizes.cells) {
        expect(width).toBeGreaterThanOrEqual(1);
        expect(width).toBeLessThan(10);
      }
    }
  });
}

test("in a right-to-left page the oldest cell stays on the left", async ({ page }) => {
  await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
    startLabel: "Oldest",
    endLabel: "Newest",
    summary: "4 passed",
    dir: "rtl",
  });
  const x = (name: string) =>
    page
      .getByRole("button", { name })
      .boundingBox()
      .then((box) => box!.x);
  expect(await x("Run 0: passed")).toBeLessThan(await x("Run 1: passed"));
  const start = await page.locator(".kit-status-strip__start").boundingBox();
  const end = await page.locator(".kit-status-strip__end").boundingBox();
  expect(start!.x).toBeLessThan(end!.x);

  // ArrowRight moves to the cell on the right, the next newer one.
  const from = await x("Run 2: passed");
  await page.getByRole("button", { name: "Run 2: passed" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Run 3: failed" })).toBeFocused();
  expect(await x("Run 3: failed")).toBeGreaterThan(from);

  // Text keeps the caller's direction.
  const direction = (locator: ReturnType<Page["locator"]>) =>
    locator.evaluate((el) => getComputedStyle(el).direction);
  await expect(page.getByRole("tooltip")).toHaveText("Run 3: failed");
  expect(await direction(page.getByRole("tooltip"))).toBe("rtl");
  expect(await direction(page.locator(".kit-status-strip__summary"))).toBe("rtl");
});

test("removing the focused cell keeps focus on its neighbour", async ({ page }) => {
  const strip = await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
  });
  // The window slides past a focused cell that stays: focus stays on it.
  await page.getByRole("button", { name: "Run 2: passed" }).focus();
  await strip.evaluate((s, cells) => s.update({ cells }), runs(6).slice(1));
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();

  // The window slides past the focused oldest cell: its neighbour takes focus.
  await page.getByRole("button", { name: "Run 1: passed" }).focus();
  await strip.evaluate((s, cells) => s.update({ cells }), runs(7).slice(2));
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();

  // The newest cell leaves: focus moves to the one before it.
  await page.getByRole("button", { name: "Run 6: passed" }).focus();
  await strip.evaluate((s, cells) => s.update({ cells }), runs(6).slice(2));
  await expect(page.getByRole("button", { name: "Run 5: passed" })).toBeFocused();

  // The one Tab stop follows focus.
  await page.getByRole("button", { name: "After" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Run 5: passed" })).toBeFocused();
});

test("removing a cell leaves focus the app put elsewhere alone", async ({ page }) => {
  const strip = await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
  });
  // The app moves focus in the same update that removes the focused cell.
  await page.getByRole("button", { name: "Run 0: passed" }).focus();
  await strip.evaluate((s, cells) => {
    s.update({ cells });
    [...document.querySelectorAll("button")].find((b) => b.textContent === "After")!.focus();
  }, runs(5).slice(1));
  await expect(page.getByRole("button", { name: "After" })).toBeFocused();

  // Focus outside the strip stays where it is.
  await page.getByRole("button", { name: "Before" }).focus();
  await strip.evaluate((s, cells) => s.update({ cells }), runs(5).slice(2));
  await expect(page.getByRole("button", { name: "Before" })).toBeFocused();

  // So does focus on the page itself, when it never was in the strip.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await strip.evaluate((s, cells) => s.update({ cells }), runs(5).slice(3));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(await focusedCells(page)).toBeNull();
});

test("changing the cells in place keeps focus like replacing them", async ({ page }) => {
  const strip = await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
  });
  // A focused cell that stays keeps focus.
  await page.getByRole("button", { name: "Run 2: passed" }).focus();
  await strip.evaluate((s) => s.props.cells.shift());
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();

  // Removing the focused oldest cell moves focus to its neighbour.
  await page.getByRole("button", { name: "Run 1: passed" }).focus();
  await strip.evaluate((s) => s.props.cells.shift());
  await expect(page.getByRole("button", { name: "Run 2: passed" })).toBeFocused();

  // So does removing it with splice, and adding a cell in the same change.
  await page.getByRole("button", { name: "Run 4: passed" }).focus();
  await strip.evaluate((s, cell) => s.props.cells.splice(2, 1, cell), {
    key: "run-9",
    tone: "success" as const,
    label: "Run 9: passed",
  });
  await expect(page.getByRole("button", { name: "Run 9: passed" })).toBeFocused();

  // Focus outside the strip stays where it is.
  await page.getByRole("button", { name: "Before" }).focus();
  await strip.evaluate((s) => s.props.cells.shift());
  await expect(page.getByRole("button", { name: "Before" })).toBeFocused();
});

test("moving the focused cell keeps focus on that cell", async ({ page }) => {
  const strip = await mountStrip(page, {
    cells: runs(5),
    nowIndex: 2,
    ariaLabel: "Runs",
    interactive: true,
  });
  // New cells in a new order.
  await page.getByRole("button", { name: "Run 3: failed" }).focus();
  await strip.evaluate((s, cells) => s.update({ cells }), runs(5).reverse());
  await expect(page.getByRole("button", { name: "Run 3: failed" })).toBeFocused();

  // The same cells swapped in place.
  await strip.evaluate((s, cells) => s.update({ cells }), runs(5));
  await page.getByRole("button", { name: "Run 3: failed" }).focus();
  await strip.evaluate((s) => {
    const cells = s.props.cells;
    [cells[1], cells[3]] = [cells[3]!, cells[1]!];
  });
  await expect(page.getByRole("button", { name: "Run 3: failed" })).toBeFocused();
});

const ROW_CONTROL =
  '<button type="button" data-testid="row" onclick="window.rowClicks = (window.rowClicks ?? 0) + 1" style="padding: 12px"><span data-testid="host" style="display: block"></span></button>';

test("pressing a passive strip inside a control hides the cell's tooltip", async ({ page }) => {
  await mountStrip(page, {
    cells: runs(5),
    variant: "slots",
    ariaLabel: "Runs",
    layout: ROW_CONTROL,
  });
  await page.locator(".kit-status-strip__cell").nth(2).hover();
  await expect(page.getByRole("tooltip")).toHaveText("Run 2: passed");
  // The press is on the row control, so the tooltip inside it hides.
  await page.mouse.down();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await page.mouse.up();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("pressing a passive strip inside another tooltip's control hides that tooltip", async ({
  page,
}) => {
  await page.evaluate(async (cells) => {
    const [{ mountReactive }, { default: StripInTooltip }] = await Promise.all([
      import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
      import("/tests/browser/fixtures/StripInTooltip.svelte"),
    ]);
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    mountReactive(StripInTooltip, host, { cells });
  }, runs(5));
  // Hovering a cell shows its own details.
  await page.locator(".kit-status-strip__cell").nth(2).hover();
  await expect(page.getByRole("tooltip").filter({ hasText: "Run 2: passed" })).toBeVisible();
  // Pressing it presses the row control, which hides the row's tooltip and
  // keeps it hidden when the control takes focus.
  await page.mouse.down();
  await expect(page.getByTestId("row")).toBeFocused();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
  await expect(page.getByRole("tooltip").filter({ hasText: "Open the service" })).toHaveCount(0);
  await page.mouse.up();
});

test("an empty selectable strip is a labelled image, not an empty list", async ({ page }) => {
  await mountStrip(page, { cells: [], ariaLabel: "Runs", interactive: true });
  await expect(page.getByTestId("host").getByRole("list")).toHaveCount(0);
  await expect(page.getByTestId("host").getByRole("img", { name: "Runs" })).toBeAttached();
});

test.describe("touch", () => {
  test.use({ hasTouch: true });

  test("tapping a passive cell shows its plain or rich details", async ({ page }) => {
    await mountStrip(page, { cells: runs(5), ariaLabel: "Runs" });
    await page.locator(".kit-status-strip__cell").nth(3).tap();
    await expect(page.getByRole("tooltip")).toHaveText("Run 3: failed");
    // Tapping elsewhere hides it.
    await page.touchscreen.tap(600, 400);
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    await mountStrip(page, { cells: runs(5), ariaLabel: "Runs", richTooltip: true });
    await page.locator(".kit-status-strip__cell").nth(1).tap();
    await expect(page.getByRole("tooltip").getByTestId("rich")).toHaveText("Run 1: passed at 1");

    // Still no Tab stop.
    await page.getByRole("button", { name: "Before" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "After" })).toBeFocused();
  });

  test("tapping a passive strip inside a control only activates the control", async ({ page }) => {
    await mountStrip(page, {
      cells: runs(5),
      variant: "slots",
      ariaLabel: "Runs",
      layout: ROW_CONTROL,
    });
    await page.locator(".kit-status-strip__cell").nth(2).tap();
    expect(await page.evaluate(() => (window as unknown as { rowClicks?: number }).rowClicks)).toBe(
      1,
    );
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });

  // Composite-widget rows count as controls even when they are not native
  // links or buttons. A passive focusable region does not.
  for (const role of [
    "button",
    "link",
    "tab",
    "menuitem",
    "option",
    "switch",
    "checkbox",
    "radio",
    "treeitem",
  ]) {
    test(`tapping a passive strip inside a role=${role} row only activates the row`, async ({
      page,
    }) => {
      await mountStrip(page, {
        cells: runs(5),
        variant: "slots",
        ariaLabel: "Runs",
        layout: `<div role="${role}" onclick="window.rowClicks = (window.rowClicks ?? 0) + 1" style="padding: 12px"><span data-testid="host" style="display: block"></span></div>`,
      });
      await page.locator(".kit-status-strip__cell").nth(2).tap();
      expect(
        await page.evaluate(() => (window as unknown as { rowClicks?: number }).rowClicks),
      ).toBe(1);
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
      await expect(page.getByRole("tooltip")).toHaveCount(0);
    });
  }

  // A focusable box that a press does not activate, such as a ScrollBox
  // region or a tab panel, is not a control: a tap still shows details.
  for (const role of ["region", "tabpanel"]) {
    test(`tapping a passive cell inside a focusable ${role} shows its details`, async ({
      page,
    }) => {
      await mountStrip(page, {
        cells: runs(5),
        ariaLabel: "Runs",
        layout: `<div role="${role}" tabindex="0" aria-label="Box" style="overflow: auto; padding: 12px"><span data-testid="host" style="display: block"></span></div>`,
      });
      await page.locator(".kit-status-strip__cell").nth(3).tap();
      await expect(page.getByRole("tooltip")).toHaveText("Run 3: failed");
    });
  }

  test("a label around a passive region still shows cell details", async ({ page }) => {
    await mountStrip(page, {
      cells: runs(5),
      ariaLabel: "Runs",
      layout: `<label style="padding: 12px"><span role="region" tabindex="0" aria-label="Box"><span data-testid="host" style="display: block"></span></span></label>`,
    });
    await page.locator(".kit-status-strip__cell").nth(3).tap();
    await expect(page.getByRole("tooltip")).toHaveText("Run 3: failed");
  });
});
