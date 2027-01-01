import { expect, test } from "@playwright/test";
import {
  colorContrast,
  contrastOf,
  gotoPage,
  resolvedStyle,
  setTheme,
  useTheme,
} from "./helpers.js";

test.describe("Avatar", () => {
  test("shows initials named by the person", async ({ page }) => {
    await gotoPage(page, "avatar");
    const row = page.getByTestId("avatar-initials");
    await expect(row.getByRole("img", { name: "Ada Lovelace" })).toHaveText("AL");
    await expect(row.getByRole("img", { name: "jane.doe@example.com" })).toHaveText("JD");
  });

  test("falls back to initials when the picture is missing or broken", async ({ page }) => {
    await gotoPage(page, "avatar");
    const row = page.getByTestId("avatar-picture");
    await expect(row.getByRole("img", { name: "Ada Lovelace" }).locator("img")).toBeVisible();
    const broken = row.getByRole("img", { name: "Grace Hopper" });
    await expect(broken.locator("img")).toHaveCount(0);
    await expect(broken).toHaveText("GH");
    await expect(row.getByRole("img", { name: "Alan Turing" })).toHaveText("AT");
  });

  test("keeps a key's color and sizes the box in pixels", async ({ page }) => {
    await gotoPage(page, "avatar");
    const sizes = page.getByTestId("avatar-sizes").locator(".kit-avatar");
    const boxes = await sizes.evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return [rect.width, rect.height, getComputedStyle(node).backgroundColor];
      }),
    );
    expect(boxes.map(([width, height]) => [width, height])).toEqual([
      [16, 16],
      [20, 20],
      [24, 24],
      [32, 32],
      [40, 40],
    ]);
    expect(new Set(boxes.map(([, , background]) => background)).size).toBe(1);
  });

  test("decorative avatars stay out of the accessibility tree", async ({ page }) => {
    await gotoPage(page, "avatar");
    const list = page.getByTestId("avatar-list");
    await expect(list.getByRole("img")).toHaveCount(0);
    await expect(list.locator(".kit-avatar").first()).toHaveAttribute("aria-hidden", "true");
  });

  test("draws a named ring from 12 o'clock around an inset picture", async ({ page }) => {
    await gotoPage(page, "avatar");
    const ada = page
      .getByTestId("avatar-ring")
      .getByRole("img", { name: "Ada Lovelace, Due in 5 days" });
    await expect(ada).toHaveAttribute("title", "Due in 5 days");
    const arc = ada.locator(".kit-avatar__ring-arc");
    await expect(arc).toHaveAttribute("pathLength", "1");
    await expect(arc).toHaveAttribute("stroke-dasharray", "0.75 1");

    const start = await arc.evaluate((el) => {
      const circle = el as SVGCircleElement;
      const point = circle.getPointAtLength(0).matrixTransform(circle.getScreenCTM()!);
      const box = circle.ownerSVGElement!.getBoundingClientRect();
      return { x: point.x - box.x - box.width / 2, y: point.y - box.y - box.height / 2 };
    });
    expect(start.x).toBeCloseTo(0, 0);
    expect(start.y).toBeLessThan(0);

    // Zine's dark border is as light as its success arc.
    await useTheme(page, "zine");
    await setTheme(page, { dark: true });
    const track = await ada.locator(".kit-avatar__ring-track").evaluate((el) => {
      let behind = el.closest(".kit-avatar")!.parentElement!;
      while (getComputedStyle(behind).backgroundColor === "rgba(0, 0, 0, 0)") {
        behind = behind.parentElement!;
      }
      const { stroke, opacity } = getComputedStyle(el);
      return { stroke, opacity, behind: getComputedStyle(behind).backgroundColor };
    });
    const seenTrack = await resolvedStyle(
      page,
      "color",
      `color-mix(in srgb, ${track.stroke} ${Number(track.opacity) * 100}%, ${track.behind})`,
    );
    const arcColor = await arc.evaluate((el) => getComputedStyle(el).stroke);
    expect(colorContrast(arcColor, seenTrack)).toBeGreaterThanOrEqual(1.5);

    // The demo has no ringed picture and no ringed avatar this small.
    await page.evaluate(async () => {
      const [{ mount }, { default: Avatar }] = await Promise.all([
        import("/node_modules/.vite/deps/svelte.js"),
        import("/src/lib/components/Avatar.svelte"),
      ]);
      const target = document.createElement("div");
      target.dataset["testid"] = "mounted-rings";
      document.body.append(target);
      const ring = { value: 0.5, label: "Due soon" };
      const src =
        "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'/>";
      mount(Avatar, { target, props: { name: "Picture", size: 96, src, ring } });
      mount(Avatar, { target, props: { name: "Tiny", size: 6, ring } });
    });
    const mounted = page.getByTestId("mounted-rings");
    const picture = mounted.getByRole("img", { name: "Picture, Due soon" });
    const outer = (await picture.boundingBox())!;
    const inner = (await picture.locator("img").boundingBox())!;
    // A 3px stroke and a 2px gap on each side.
    expect([inner.x - outer.x, inner.y - outer.y, inner.width, inner.height]).toEqual([
      5, 5, 86, 86,
    ]);
    const tiny = (await mounted.getByRole("img", { name: "Tiny, Due soon" }).boundingBox())!;
    expect([tiny.width, tiny.height]).toEqual([6, 6]);

    // Chip styles the icons in its label, which must not move a ring.
    await page.evaluate(async () => {
      const [{ createRawSnippet, flushSync, mount }, { default: Chip }] = await Promise.all([
        import("/node_modules/.vite/deps/svelte.js"),
        import("/src/lib/components/Chip.svelte"),
      ]);
      const target = document.querySelector('[data-testid="mounted-rings"]')!;
      const avatars = [...target.children];
      const children = createRawSnippet(() => ({ render: () => "<span></span>" }));
      mount(Chip, { target, props: { children } });
      flushSync();
      target.querySelector(".kit-chip__label")!.append(...avatars);
    });
    const chipped = mounted.locator(".kit-chip__label .kit-avatar");
    await expect(chipped).toHaveCount(2);
    for (const avatar of await chipped.all()) {
      expect(await avatar.locator(".kit-avatar__ring").boundingBox()).toEqual(
        await avatar.boundingBox(),
      );
    }
  });

  test("clamps a ring value above 1 to a full circle", async ({ page }) => {
    await gotoPage(page, "avatar");
    const grace = page
      .getByTestId("avatar-ring")
      .getByRole("img", { name: "Grace Hopper, Overdue" });
    await expect(grace.locator(".kit-avatar__ring-arc")).toHaveAttribute(
      "stroke-dasharray",
      "none",
    );
  });

  for (const dark of [false, true]) {
    test(`initials meet AA contrast in ${dark ? "dark" : "light"}`, async ({ page }) => {
      await gotoPage(page, "avatar");
      await setTheme(page, { dark });
      const avatars = page.getByTestId("avatar-initials").locator(".kit-avatar__initials");
      const count = await avatars.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        await expect.poll(() => contrastOf(avatars.nth(i))).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
