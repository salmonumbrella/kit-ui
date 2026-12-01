import { expect, test } from "@playwright/test";
import { colorContrast, gotoPage, resolvedStyle, setTheme } from "./helpers.js";

test("status motion is static by default and compositor-friendly when enabled", async ({
  page,
}) => {
  await gotoPage(page, "status-dot");

  const defaultAnimationNames = await Promise.all(
    [
      page.locator(".kit-status-dot--working").first(),
      page.locator(".kit-status-bubble").first(),
    ].map((indicator) => indicator.evaluate((element) => getComputedStyle(element).animationName)),
  );

  const animatedWorking = page.locator(".kit-status-dot--working.kit-status-dot--animated");
  const optInAnimationNames = await Promise.all([
    animatedWorking.evaluate((element) => getComputedStyle(element, "::after").animationName),
    page
      .locator(".kit-status-bubble--animated")
      .evaluate((element) => getComputedStyle(element).animationName),
  ]);

  expect(defaultAnimationNames).toEqual(["none", "none"]);
  expect(optInAnimationNames[0]).toMatch(/kit-status-glow$/);
  expect(optInAnimationNames[1]).toMatch(/kit-icon-breathe$/);
});

test("an unclean ending is orange, apart from the amber stale dot and red errors", async ({
  page,
}) => {
  await gotoPage(page, "status-dot");
  const unclean = page.locator(".kit-status-dot--unclean").first();
  const stale = page.locator(".kit-status-dot--stale").first();

  for (const dark of [false, true]) {
    await setTheme(page, { dark });
    // The theme switch starts color transitions; read the settled styles.
    await page.evaluate(() => {
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    });
    const background = await unclean.evaluate((el) => getComputedStyle(el).backgroundColor);
    const red = await resolvedStyle(page, "background-color", "var(--accent-red)");
    const staleBackground = await stale.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).not.toBe(red);
    expect(background).not.toBe(staleBackground);

    // A status mark needs 3:1 against the surface it sits on.
    const surface = await resolvedStyle(page, "background-color", "var(--bg-surface)");
    expect(colorContrast(background, surface)).toBeGreaterThanOrEqual(3);
  }
});

const tones = [
  ["success", "var(--accent-green)"],
  ["warning", "var(--accent-amber)"],
  ["danger", "var(--accent-red)"],
  ["info", "var(--accent-blue)"],
  ["muted", "var(--text-muted)"],
] as const;

test("tone dots take the theme's tone colours, filled and ring, in light and dark", async ({
  page,
}) => {
  await gotoPage(page, "status-dot");

  for (const dark of [false, true]) {
    await setTheme(page, { dark });
    await page.evaluate(() => {
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    });
    const surface = await resolvedStyle(page, "background-color", "var(--bg-surface)");

    for (const [tone, token] of tones) {
      const expected = await resolvedStyle(page, "background-color", token);
      const filled = page.getByRole("img", { name: `${tone} filled`, exact: true });
      const ring = page.getByRole("img", { name: `${tone} ring`, exact: true });

      const fill = await filled.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(fill, `${tone} filled, dark=${dark}`).toBe(expected);
      // A status mark needs 3:1 against the surface it sits on.
      expect(colorContrast(fill, surface), `${tone} contrast, dark=${dark}`).toBeGreaterThanOrEqual(
        3,
      );

      const ringStyle = await ring.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          border: style.borderTopColor,
          borderStyle: style.borderTopStyle,
        };
      });
      expect(ringStyle.background, `${tone} ring background`).toBe("rgba(0, 0, 0, 0)");
      expect(ringStyle.borderStyle, `${tone} ring border style`).toBe("solid");
      expect(ringStyle.border, `${tone} ring border, dark=${dark}`).toBe(expected);

      const [filledBox, ringBox] = await Promise.all([filled.boundingBox(), ring.boundingBox()]);
      expect(ringBox?.width).toBe(filledBox?.width);
      expect(ringBox?.height).toBe(filledBox?.height);
    }
  }
});

test("tone dots are labelled images", async ({ page }) => {
  await gotoPage(page, "status-dot");

  for (const [tone] of tones) {
    for (const shape of ["filled", "ring"]) {
      const dot = page.locator(`.kit-status-dot--tone[aria-label="${tone} ${shape}"]`);
      await expect(dot).toHaveCount(1);
      await expect(dot).toHaveAttribute("role", "img");
      await expect(dot).toHaveAttribute("title", `${tone} ${shape}`);
    }
    // Without a label, the dot names itself after its tone.
    const unlabelled = page
      .getByTestId("status-dot-default-labels")
      .getByRole("img", { name: tone, exact: true });
    await expect(unlabelled).toHaveCount(1);
    await expect(unlabelled).toHaveAttribute("title", tone);
  }
});

test("a dot given both status and tone, or neither, throws when it mounts", async ({ page }) => {
  await gotoPage(page, "status-dot");

  const outcomes = await page.evaluate(async () => {
    const [{ mountReactive }, { default: StatusDot }] = await Promise.all([
      import("/tests/browser/fixtures/mount-reactive.svelte.ts"),
      import("/src/lib/components/StatusDot.svelte"),
    ]);
    // Plain-JS props, the way an untyped caller or a spread would pass them.
    const mountWith = (props: Record<string, unknown>) => {
      const host = document.createElement("div");
      document.body.append(host);
      try {
        mountReactive(StatusDot as never, host, props);
        return `rendered ${host.querySelector("[aria-label]")?.getAttribute("aria-label")}`;
      } catch (error) {
        // Dev builds append a component stack after the first line.
        return (error as Error).message.split("\n")[0];
      } finally {
        host.remove();
      }
    };
    return {
      both: mountWith({ status: "working", tone: "danger" }),
      neither: mountWith({}),
      nullish: mountWith({ status: null, tone: undefined }),
      tone: mountWith({ tone: "danger", label: "Failing" }),
      status: mountWith({ status: "stale", label: "Stale" }),
    };
  });

  expect(outcomes).toEqual({
    both: "StatusDot: pass status or tone, not both",
    neither: "StatusDot: pass status or tone",
    nullish: "StatusDot: pass status or tone",
    tone: "rendered Failing",
    status: "rendered Stale",
  });
});
