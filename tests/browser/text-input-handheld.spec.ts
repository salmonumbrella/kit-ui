import { expect, test, type Locator } from "@playwright/test";
import { gotoPage } from "./helpers.js";

async function fontSize(field: Locator) {
  return field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
}

for (const mode of ["touch", "forced touch", "desktop"]) {
  test.describe(mode, () => {
    test.use({ hasTouch: mode === "touch" });

    test.beforeEach(async ({ page }) => {
      if (mode === "forced touch") {
        await page.addInitScript(() => {
          document.addEventListener("DOMContentLoaded", () => {
            document.documentElement.classList.add("kit-type-touch");
          });
        });
      }
    });

    test("TextInput sizes follow the type scale with a handheld minimum", async ({ page }) => {
      await gotoPage(page, "text-input");
      for (const [name, desktop] of [
        ["Small example", 11],
        ["Medium example", 12],
        ["Large form example", 13],
      ] as const) {
        const field = page.getByRole("textbox", { name });
        expect.soft(await fontSize(field), name).toBe(mode === "desktop" ? desktop : 16);
      }
      const large = page.getByRole("textbox", { name: "Large form example" });
      await large.evaluate((el) => (el.parentElement!.style.fontSize = "20px"));
      expect(await fontSize(large)).toBe(20);
    });

    test("Typeahead keeps larger custom input text", async ({ page }) => {
      await gotoPage(page, "typeahead");
      const name = "Filter repositories…";
      await page.getByRole("button", { name }).click();
      const input = page.getByRole("combobox", { name });
      expect.soft(await fontSize(input)).toBe(mode === "desktop" ? 11 : 16);
      await input.evaluate((el) => el.style.setProperty("--typeahead-control-font-size", "20px"));
      expect(await fontSize(input)).toBe(20);
    });

    test("MentionTextarea respects the minimum even when embedded", async ({ page }) => {
      await gotoPage(page, "mention-textarea");
      const field = page.getByRole("textbox", { name: "Task description" });
      const embedded = page.getByRole("textbox", { name: "Message" });
      await embedded.evaluate((el) => (el.parentElement!.style.fontSize = "13px"));
      expect.soft(await fontSize(field)).toBe(mode === "desktop" ? 12 : 16);
      expect(await fontSize(embedded)).toBe(mode === "desktop" ? 13 : 16);
    });

    test("FindBar keeps the handheld minimum under a smaller root", async ({ page }) => {
      await gotoPage(page, "find-bar");
      await page.evaluate(() => (document.documentElement.style.fontSize = "14px"));
      const input = page.locator(".kit-find-bar__input").first();
      expect(await fontSize(input)).toBe(mode === "desktop" ? 14 * 0.8125 : 16);
    });
  });
}
