import { expect, test, type Page } from "@playwright/test";
import { gotoPage } from "./helpers.js";

const primary = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const note = (page: Page) => page.getByRole("textbox", { name: "Note" });

test("renders a named nav with the current item marked", async ({ page }) => {
  await gotoPage(page, "bottom-nav");
  const nav = primary(page);
  await expect(nav.getByRole("button")).toHaveCount(3);
  await expect(nav.getByRole("button", { name: "People" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("button", { name: "Messages" })).not.toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("selecting the active item still reports it", async ({ page }) => {
  await gotoPage(page, "bottom-nav");
  const nav = primary(page);
  await nav.getByRole("button", { name: "People" }).click();
  await expect(page.getByTestId("bottom-nav-last-select")).toHaveText("People 1");
  await nav.getByRole("button", { name: "Messages" }).click();
  await expect(page.getByTestId("bottom-nav-last-select")).toHaveText("Messages 1");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  test("items keep 44 px targets and one-line labels at 320 px", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    const buttons = page.getByRole("navigation", { name: "Five items" }).getByRole("button");
    await expect(buttons).toHaveCount(5);
    for (const button of await buttons.all()) {
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      const label = button.locator(".kit-bottom-nav__label");
      expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });

  test("steps aside while a text field has focus and returns on blur", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    await note(page).focus();
    await expect(primary(page)).toBeHidden();
    await note(page).blur();
    await expect(primary(page)).toBeVisible();
  });

  test("stays visible while a checkbox has focus", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    const pinned = page.getByRole("checkbox", { name: "Pinned" });
    await pinned.focus();
    await expect(pinned).toBeFocused();
    await expect(primary(page)).toBeVisible();
  });

  test("stays visible while a read-only field has focus", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    const account = page.getByRole("textbox", { name: "Account ID" });
    await account.focus();
    await expect(account).toBeFocused();
    await expect(primary(page)).toBeVisible();
  });

  test("stays visible while a field that opens no keyboard has focus", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    await note(page).evaluate((el) => el.setAttribute("inputmode", "none"));
    await note(page).focus();
    await expect(note(page)).toBeFocused();
    await expect(primary(page)).toBeVisible();
  });

  test("one tap on Save while typing saves once", async ({ page }) => {
    await gotoPage(page, "bottom-nav");
    // A theme that turns transitions off must keep the bar's delayed return.
    await page.evaluate(() =>
      document.documentElement.style.setProperty("--transition-fast", "0s"),
    );
    const save = page.getByRole("button", { name: "Save", exact: true });
    const saveBelowNote = async () =>
      (await save.boundingBox())!.y - (await note(page).boundingBox())!.y;
    const resting = await saveBelowNote();
    await note(page).tap();
    // The bar gave up its row, so a bar that came back at once would move Save
    // out from under the finger.
    await expect.poll(saveBelowNote).toBeGreaterThan(resting);
    await save.tap();
    await expect(page.getByTestId("bottom-nav-saves")).toHaveText("1");
    await expect(primary(page)).toBeVisible();
  });
});

test("does not hide for typing on a pointer-and-hover device", async ({ page }) => {
  await gotoPage(page, "bottom-nav");
  await note(page).focus();
  await expect(note(page)).toBeFocused();
  await expect(primary(page)).toBeVisible();
});
