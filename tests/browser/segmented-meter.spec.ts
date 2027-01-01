import { expect, test, type Locator, type Page } from "@playwright/test";
import { colorContrast, gotoPage, resolvedStyle, setTheme } from "./helpers.js";

const meterIn = (page: Page, testId: string): Locator =>
  page.getByTestId(testId).getByRole("group", { name: "Keeping up" });

const parts = (meter: Locator) => meter.locator(".kit-segmented-meter__part");

const widths = (locator: Locator) =>
  locator.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));

test("draws each part in proportion to its value and leaves a zero part out", async ({ page }) => {
  await gotoPage(page, "segmented-meter");
  const meter = meterIn(page, "meter-select");
  await expect(parts(meter)).toHaveCount(2);
  const [within, overdue] = await widths(parts(meter));
  expect(Math.abs(within! / overdue! - 31 / 11)).toBeLessThan(0.02);
  await expect(meter.getByRole("img")).toHaveAccessibleName("31 Within cadence, 11 Overdue");
  await expect(meter.getByRole("listitem")).toHaveText([
    "31 Within cadence",
    "11 Overdue",
    "0 No contact yet",
  ]);
});

test("a legend button reports its part", async ({ page }) => {
  await gotoPage(page, "segmented-meter");
  const meter = meterIn(page, "meter-select");
  await expect(meter.getByRole("button")).toHaveCount(3);
  await meter.getByRole("button", { name: "11 Overdue" }).click();
  await expect(page.getByTestId("meter-selected")).toHaveText("overdue");
});

test("without onselect the legend is plain text", async ({ page }) => {
  await gotoPage(page, "segmented-meter");
  const meter = meterIn(page, "meter-tones");
  await expect(meter.getByRole("listitem")).toHaveCount(4);
  await expect(meter.getByRole("button")).toHaveCount(0);
});

test("with every value zero the bar is a named, empty track", async ({ page }) => {
  await gotoPage(page, "segmented-meter");
  const meter = meterIn(page, "meter-empty");
  await expect(parts(meter)).toHaveCount(0);
  const bar = meter.getByRole("img");
  await expect(bar).toHaveAccessibleName("Keeping up");
  const box = await bar.boundingBox();
  expect(box!.height).toBe(8);
  await expect(bar).toHaveCSS("border-top-width", "1px");
});

for (const theme of [
  { name: "light", dark: false, highContrast: false },
  { name: "dark", dark: true, highContrast: false },
  { name: "high contrast", dark: false, highContrast: true },
  { name: "dark high contrast", dark: true, highContrast: true },
]) {
  test(`every tone stands out from the surface in ${theme.name}`, async ({ page }) => {
    await gotoPage(page, "segmented-meter");
    await setTheme(page, theme);
    const meter = meterIn(page, "meter-tones");
    await expect(parts(meter)).toHaveCount(4);
    const surface = await resolvedStyle(page, "background-color", "var(--bg-surface)");
    const fills = await parts(meter).evaluateAll((nodes) =>
      nodes.map((node) => getComputedStyle(node).backgroundColor),
    );
    expect(new Set(fills).size).toBe(4);
    for (const fill of fills) expect(colorContrast(fill, surface)).toBeGreaterThanOrEqual(3);
  });
}

async function mountMeter(page: Page, values: number[]): Promise<Locator> {
  await gotoPage(page, "segmented-meter");
  await page.evaluate(async (values) => {
    const [{ mountReactive }, { default: SegmentedMeter }] = await Promise.all([
      import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
      import("/src/lib/components/SegmentedMeter.svelte"),
    ]);
    const host = document.createElement("div");
    host.style.width = "300px";
    document.body.replaceChildren(host);
    mountReactive(SegmentedMeter, host, {
      segments: values.map((value, i) => ({
        key: `${i}`,
        label: `Part ${i}`,
        value,
        tone: "success" as const,
      })),
      ariaLabel: "Fixture",
    });
  }, values);
  return page.getByRole("group", { name: "Fixture" });
}

test("a part far smaller than the rest is still drawn", async ({ page }) => {
  const meter = await mountMeter(page, [999, 1]);
  await expect(parts(meter)).toHaveCount(2);
  const [, small] = await widths(parts(meter));
  expect(small).toBeGreaterThanOrEqual(2);
});

test("parts totalling less than 1 fill the bar", async ({ page }) => {
  const meter = await mountMeter(page, [0.1, 0.2]);
  await expect(parts(meter)).toHaveCount(2);
  const [first, second] = await widths(parts(meter));
  const [bar] = await widths(meter.getByRole("img"));
  const gap = await meter
    .getByRole("img")
    .evaluate((el) => parseFloat(getComputedStyle(el).columnGap));
  expect(Math.abs(first! + gap + second! - bar!)).toBeLessThan(0.5);
});
