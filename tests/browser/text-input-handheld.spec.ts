import { expect, test, type Page } from "@playwright/test";
import { fontSize, gotoPage } from "./helpers.js";

const forceTouch = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.add("kit-type-touch"));

test("TextInput sizes follow the type scale with a handheld minimum", async ({ page }) => {
  await gotoPage(page, "text-input");
  const small = page.getByRole("textbox", { name: "Small example" });
  const medium = page.getByRole("textbox", { name: "Medium example" });
  const large = page.getByRole("textbox", { name: "Large form example" });
  expect.soft(await fontSize(small)).toBe(11);
  expect.soft(await fontSize(medium)).toBe(12);
  expect.soft(await fontSize(large)).toBe(13);

  await forceTouch(page);
  // Large already reaches 16px from the touch scale alone.
  expect.soft(await fontSize(small)).toBe(16);
  expect.soft(await fontSize(medium)).toBe(16);
  expect.soft(await fontSize(large)).toBe(16);
  await large.evaluate((el) => (el.parentElement!.style.fontSize = "20px"));
  expect(await fontSize(large)).toBe(20);
});

test.describe("on a touch device", () => {
  test.use({ hasTouch: true });

  test("TextInput applies the handheld minimum automatically", async ({ page }) => {
    await gotoPage(page, "text-input");
    expect(await fontSize(page.getByRole("textbox", { name: "Small example" }))).toBe(16);
  });
});

test("Typeahead keeps larger custom input text", async ({ page }) => {
  await gotoPage(page, "typeahead");
  const name = "Filter repositories…";
  await page.getByRole("button", { name }).click();
  const input = page.getByRole("combobox", { name });
  expect.soft(await fontSize(input)).toBe(11);
  await forceTouch(page);
  expect.soft(await fontSize(input)).toBe(16);
  await input.evaluate((el) => el.style.setProperty("--typeahead-control-font-size", "20px"));
  expect(await fontSize(input)).toBe(20);
});

test("MentionTextarea respects the minimum even when embedded", async ({ page }) => {
  await gotoPage(page, "mention-textarea");
  const field = page.getByRole("textbox", { name: "Task description" });
  const embedded = page.getByRole("textbox", { name: "Message" });
  await embedded.evaluate((el) => (el.parentElement!.style.fontSize = "13px"));
  expect.soft(await fontSize(field)).toBe(12);
  expect.soft(await fontSize(embedded)).toBe(13);
  await forceTouch(page);
  expect.soft(await fontSize(field)).toBe(16);
  expect(await fontSize(embedded)).toBe(16);
});

test("FindBar keeps the handheld minimum under a smaller root", async ({ page }) => {
  await gotoPage(page, "find-bar");
  await page.evaluate(() => (document.documentElement.style.fontSize = "14px"));
  const input = page.locator(".kit-find-bar__input").first();
  expect.soft(await fontSize(input)).toBe(14 * 0.8125);
  await forceTouch(page);
  expect(await fontSize(input)).toBe(16);
});
