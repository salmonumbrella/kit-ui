import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { gotoPage } from "./helpers.js";

// FileDropZone (docs/components/file-drop-zone.md). `locator.drop` covers
// drops in every engine. A drag that moves over the button and is then
// released needs the Chrome DevTools Protocol, so those tests run in
// Chromium only.

const NEEDS_CDP = "real file drags need the Chrome DevTools Protocol";

function zoneIn(page: Page, name: "basic" | "disabled"): Locator {
  return page.getByTestId(`file-drop-zone-${name}`).getByRole("button");
}

function received(page: Page): Locator {
  return page.getByTestId("file-drop-zone-basic").getByRole("listitem");
}

function fileNamed(name: string) {
  return { name, mimeType: "text/plain", buffer: Buffer.from("Ada Example") };
}

/** A made-up file on disk, as the system's picker and a real drag give one. */
function fileOnDisk(testInfo: TestInfo, name: string): string {
  const path = testInfo.outputPath(name);
  writeFileSync(path, "Ada Example");
  return path;
}

async function choose(page: Page, zone: Locator, path: string): Promise<void> {
  const chooser = page.waitForEvent("filechooser");
  await zone.click();
  await (await chooser).setFiles(path);
}

/** Real drags of one file from outside the page. */
async function fileDrag(page: Page, path: string) {
  const cdp = await page.context().newCDPSession(page);
  const data = { items: [], files: [path], dragOperationsMask: 1 };
  return (type: "dragEnter" | "dragOver" | "drop", x: number, y: number) =>
    cdp.send("Input.dispatchDragEvent", { type, x, y, data });
}

/** A real drag of the file onto the middle of a target, released there.
 * `held` runs while the file is still over the target. */
async function dropper(page: Page, path: string) {
  const drag = await fileDrag(page, path);
  return async (target: Locator, held?: () => Promise<void>) => {
    await target.scrollIntoViewIfNeeded();
    const box = (await target.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await drag("dragEnter", x, y);
    await drag("dragOver", x, y);
    await held?.();
    await drag("drop", x, y);
  };
}

/** Puts the basic zone inside a fieldset, whose `disabled` it then follows. */
async function inFieldset(page: Page) {
  const fieldset = await page.getByTestId("file-drop-zone-basic").evaluateHandle((host) => {
    const wrapper = document.createElement("fieldset");
    host.before(wrapper);
    wrapper.append(host);
    return wrapper;
  });
  return (disabled: boolean) => fieldset.evaluate((el, value) => (el.disabled = value), disabled);
}

test("is a button named by its label that opens the file picker", async ({ page }) => {
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  await expect(zone).toHaveAccessibleName("Choose a file");
  await expect(zone).toHaveAccessibleDescription("vCard (.vcf) files only");
  await expect(zone.getByText("or drop it here")).toBeVisible();

  for (const open of [() => zone.click(), () => zone.press("Enter"), () => zone.press("Space")]) {
    const chooser = page.waitForEvent("filechooser");
    await open();
    expect((await chooser).isMultiple()).toBe(false);
  }
});

test("offers no drop on a touch screen", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium emulates a coarse pointer");
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  await expect(zone).toContainText("Choose a file");
  await expect(zone.getByText("or drop it here")).toBeHidden();
  await context.close();
});

test("stays highlighted while a file is dragged across it", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== "chromium", NEEDS_CDP);
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  await zone.evaluate((el) => {
    const changes: boolean[] = [];
    new MutationObserver(() =>
      changes.push(el.classList.contains("kit-file-drop-zone--dragging")),
    ).observe(el, { attributes: true, attributeFilter: ["class"] });
    Object.assign(window, { highlightChanges: changes });
  });
  const changes = () =>
    page.evaluate(() => (window as unknown as { highlightChanges: boolean[] }).highlightChanges);

  const drag = await fileDrag(page, fileOnDisk(testInfo, "contacts.vcf"));
  const box = (await zone.boundingBox())!;
  const x = box.x + box.width / 2;
  await drag("dragEnter", x, box.y + 2);
  // Down the middle, over the icon and both lines of text.
  for (let y = box.y + 2; y < box.y + box.height; y += 3) await drag("dragOver", x, y);
  await expect.poll(changes).toEqual([true]);

  await drag("dragOver", x, box.y - 20);
  await expect.poll(changes).toEqual([true, false]);
});

test("gives a dropped file to the app, or to reject when its name does not fit", async ({
  page,
}) => {
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  await zone.drop({ files: fileNamed("Contacts.VCF") });
  await zone.drop({ files: fileNamed("notes.txt") });
  await expect(received(page)).toHaveText(["Accepted Contacts.VCF", "Rejected notes.txt"]);
  await expect(zone).not.toHaveClass(/--dragging/);
});

test("takes none of several dropped files and tells the app", async ({ page }) => {
  await gotoPage(page, "file-drop-zone");
  await zoneIn(page, "basic").drop({ files: [fileNamed("ada.vcf"), fileNamed("grace.vcf")] });
  await expect(received(page)).toHaveText(["Drop one file at a time"]);
});

test("leaves drags of text and links alone", async ({ page }) => {
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  const prevented = await zone.evaluate((el) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/uri-list", "https://example.com/");
    dataTransfer.setData("text/plain", "https://example.com/");
    return ["dragenter", "dragover", "drop"].filter(
      (type) =>
        !el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer })),
    );
  });
  expect(prevented).toEqual([]);
  await expect(zone).not.toHaveClass(/--dragging/);
});

test("takes the same file again after rejecting one from the picker", async ({
  page,
}, testInfo) => {
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  // The picker's "All files" choice gets past `accept`.
  const wrong = fileOnDisk(testInfo, "notes.txt");
  await choose(page, zone, wrong);
  await choose(page, zone, wrong);
  await expect(received(page)).toHaveText(["Rejected notes.txt", "Rejected notes.txt"]);
});

test("a disabled zone takes no file and keeps the browser on the page", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== "chromium", NEEDS_CDP);
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "disabled");
  await expect(zone).toBeDisabled();

  const dropOn = await dropper(page, fileOnDisk(testInfo, "contacts.csv"));
  await dropOn(zone);
  await expect(zone).not.toHaveClass(/--dragging/);

  // A later drop on the enabled zone shows the first one had time to act. Had
  // the browser opened that file, there would be a second page.
  await dropOn(zoneIn(page, "basic"));
  await expect(received(page)).toHaveText(["Rejected contacts.csv"]);
  expect(page.context().pages()).toHaveLength(1);
  expect(page.url()).toContain("#file-drop-zone");
});

test("a zone in a disabled fieldset is not highlighted and takes no drop", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== "chromium", NEEDS_CDP);
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  const setDisabled = await inFieldset(page);
  await setDisabled(true);

  const dropOn = await dropper(page, fileOnDisk(testInfo, "contacts.vcf"));
  await dropOn(zone, () => expect(zone).not.toHaveClass(/--dragging/));

  await setDisabled(false);
  await dropOn(zone);
  await expect(received(page)).toHaveText(["Accepted contacts.vcf"]);
});

test("takes no file picked after the zone was disabled", async ({ page }, testInfo) => {
  await gotoPage(page, "file-drop-zone");
  const zone = zoneIn(page, "basic");
  const setDisabled = await inFieldset(page);
  const path = fileOnDisk(testInfo, "contacts.vcf");

  const chooser = page.waitForEvent("filechooser");
  await zone.click();
  const picker = await chooser;
  await setDisabled(true);
  await picker.setFiles(path);

  await setDisabled(false);
  await choose(page, zone, path);
  await expect(received(page)).toHaveText(["Accepted contacts.vcf"]);
});
