import { expect, test, type Page } from "@playwright/test";
import { gotoPage } from "./helpers.js";

test("search ranks label and keyword phrases ahead of separate words", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const { host } = mountCommandPalette({
      open: true,
      commands: [
        { id: "keyword", label: "Send invoice", keywords: "Acme", section: "Accounts" },
        { id: "label", label: "Invoice, Acme", section: "Sales" },
        { id: "other", label: "Invoice, Other" },
        { id: "alias", label: "Billing", keywords: "Acme invoice", section: "Accounts" },
        { id: "phrase", label: "Create Acme invoice", section: "Sales", disabled: true },
      ],
      onrun: (command) => {
        host.dataset["ran"] = command.id;
      },
    });
  });
  await page.getByRole("combobox", { name: "Command palette" }).fill("acme invoice");
  await expect(page.getByRole("option")).toHaveText([
    "Create Acme invoice",
    "Billing",
    "Send invoice",
    "Invoice, Acme",
  ]);
  await expect(page.locator(".kit-command-palette__section")).toHaveText([
    "Sales",
    "Accounts",
    "Sales",
  ]);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mounted-palette")).toHaveAttribute("data-ran", "alias");
});

for (const entry of ["search", "Recent"]) {
  test(`root ${entry} prefixes short child labels with their group`, async ({ page }) => {
    await gotoPage(page, "command-palette");
    await page.evaluate(async (entry) => {
      const { mountCommandPalette } =
        await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
      mountCommandPalette({
        open: true,
        commands: [
          { id: "group", label: "Group by…", children: [{ id: "group-date", label: "Date" }] },
          { id: "sort", label: "Sort by…", children: [{ id: "sort-date", label: "Date" }] },
        ],
        recentIds: entry === "Recent" ? ["group-date", "sort-date"] : [],
        onrun: () => {},
      });
    }, entry);
    if (entry === "search") {
      await page.getByRole("combobox", { name: "Command palette" }).fill("date");
    }
    await expect(page.getByRole("option").nth(0)).toHaveText("Group by… › Date");
    const sortDate = page.getByRole("option", { name: "Sort by… › Date", exact: true });
    await expect(sortDate).toBeVisible();
  });
}

test("a parent with no children is disabled", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    mountCommandPalette({
      open: true,
      commands: [{ id: "views", label: "Saved views…", children: [] }],
      onrun: () => {},
    });
  });
  await expect(page.getByRole("option", { name: "Saved views…", exact: true })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

// CommandPalette acceptance (docs/components/command-palette.md):
// combobox ARIA state, disabled-skip highlighting, Escape semantics,
// scope suspension, all-disabled inertness.

for (const entry of [
  "root Recent",
  "child list",
  "child search",
  "child Recent",
  "root fallback",
]) {
  test(`onrun receives the caller's command object from ${entry}`, async ({ page }) => {
    await gotoPage(page, "command-palette");
    await page.evaluate(async (entry) => {
      const { mountCommandPalette } =
        await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
      const command =
        entry === "root fallback"
          ? { id: "search", label: 'Search archive for "quarterly budget"' }
          : { id: "theme", label: "Toggle theme" };
      const commands =
        entry === "root fallback"
          ? [{ id: "search", label: "Search archive" }]
          : entry.startsWith("child")
            ? [{ id: "appearance", label: "Appearance", section: "Settings", children: [command] }]
            : [command];
      const { host } = mountCommandPalette({
        open: true,
        // Keep the fixture's deep state proxy from replacing the caller's objects.
        commands: Object.freeze(commands) as typeof commands,
        recentIds: entry.endsWith("Recent") ? [command.id] : [],
        fallbacks: entry === "root fallback" ? () => [command] : undefined,
        onrun: (selected) => {
          host.dataset["sameCommand"] = String(selected === command);
        },
      });
    }, entry);
    if (entry === "child list") {
      await page.getByRole("option", { name: "Appearance", exact: true }).click();
    }
    if (entry.endsWith("search") || entry === "root fallback") {
      await page
        .getByRole("combobox", { name: "Command palette" })
        .fill(entry === "root fallback" ? "quarterly budget" : "theme");
      await page.keyboard.press("Enter");
    } else {
      await page
        .getByRole("option", {
          name: entry === "child Recent" ? "Appearance › Toggle theme" : "Toggle theme",
          exact: true,
        })
        .click();
    }
    await expect(page.getByTestId("mounted-palette")).toHaveAttribute("data-same-command", "true");
  });
}

test("palette layout and keyboard hints", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();
  const search = page.locator(".kit-command-palette__search");
  const option = page.getByRole("option").first();
  expect((await search.boundingBox())!.height).toBe(48);
  expect((await option.boundingBox())!.height).toBe(36);
  const icon = await option.locator(".kit-command-palette__icon svg").boundingBox();
  expect(icon!.width).toBe(16);
  expect(icon!.height).toBe(16);
  expect((await search.locator("svg").boundingBox())!.x).toBe(icon!.x);
  const label = (await option.locator(".kit-command-palette__label").boundingBox())!;
  expect(label.x - icon!.x - icon!.width).toBe(8);
  await expect(
    page
      .getByRole("option", { name: "Archive session", exact: true })
      .locator(".kit-command-palette__icon"),
  ).toBeVisible();
  const input = search.locator(".kit-text-input");
  await expect(input).toHaveCSS("border-top-width", "0px");
  await expect(search.locator(".kit-text-input__control")).toHaveCSS("outline-style", "none");
  const footer = page.locator(".kit-command-palette__footer");
  expect((await footer.boundingBox())!.height).toBe(32);
  expect((await footer.locator("kbd").first().boundingBox())!.x).toBe(icon!.x);
  const sections = page.locator(".kit-command-palette__section");
  for (let i = 1; i < (await sections.count()); i++) {
    const gap = await sections.nth(i).evaluate((section) => {
      return (
        section.getBoundingClientRect().top -
        section.previousElementSibling!.getBoundingClientRect().bottom
      );
    });
    expect(gap).toBe(8);
  }
});

test("fallback icons do not shift regular labels while typing", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const { default: Search } = await import("/node_modules/@lucide/svelte/dist/icons/search.js");
    mountCommandPalette({
      open: true,
      commands: [{ id: "theme", label: "Toggle theme" }],
      fallbacks: () => [{ id: "search", label: "Search archive", icon: Search }],
      onrun: () => {},
    });
  });
  const input = page.getByRole("combobox", { name: "Command palette" });
  const label = page
    .getByRole("option", { name: "Toggle theme", exact: true })
    .locator(".kit-command-palette__label");
  await expect(label).toBeVisible();
  const x = (await label.boundingBox())!.x;
  await input.fill("theme");
  const fallbackIcon = page
    .getByRole("option", { name: "Search archive", exact: true })
    .locator("svg");
  await expect(fallbackIcon).toBeVisible();
  expect((await label.boundingBox())!.x).toBe(x);
});

test("footer uses default labels and accepts navigateLabel, runLabel, and closeLabel", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  const fixture = await page.evaluateHandle(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    return mountCommandPalette({
      open: true,
      commands: [{ id: "theme", label: "Toggle theme" }],
      onrun: () => {},
    });
  });
  const footer = page.locator(".kit-command-palette__footer");
  await expect(footer).toBeVisible();
  await expect(footer).toHaveAttribute("aria-hidden", "true");
  await expect(footer).toContainText("navigate ·");
  await expect(footer).toContainText("run ·");
  await expect(footer).toContainText("close");
  await fixture.evaluate(({ update }) =>
    update({ navigateLabel: "naviguer", runLabel: "exécuter", closeLabel: "fermer" }),
  );
  await expect(footer).toContainText("naviguer ·");
  await expect(footer).toContainText("exécuter ·");
  await expect(footer).toContainText("fermer");
});

test.describe("touch palette", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("hides keyboard hints on touch", async ({ page }) => {
    await gotoPage(page, "command-palette");
    await page.getByRole("button", { name: /Open palette/ }).click();
    await expect(page.locator(".kit-command-palette__footer")).toBeHidden();
  });
});

test("a resting pointer does not highlight a command", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.locator(".kit-command-palette");
  const later = page.getByRole("option", { name: "Find session…", exact: true });
  const bounds = await later.boundingBox();
  expect(bounds).toBeTruthy();
  await page.keyboard.press("Escape");
  await expect(palette).not.toBeVisible();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);

  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("option", { name: /^New session/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(later).toHaveAttribute("aria-selected", "false");
});

test("pointer movement highlights a command and reopening resets the highlight", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  await page.keyboard.press("ControlOrMeta+k");
  const later = page.getByRole("option", { name: "Find session…", exact: true });
  await later.hover();
  await expect(later).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator(".kit-command-palette")).not.toBeVisible();
  await page.mouse.move(0, 0);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("option", { name: /^New session/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("combobox wiring announces the highlighted option", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();

  const input = page.locator(".kit-command-palette input");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("role", "combobox");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  const listboxId = await input.getAttribute("aria-controls");
  expect(listboxId).toBeTruthy();
  await expect(page.locator(`[id="${listboxId}"]`)).toHaveAttribute("role", "listbox");

  // Arrow navigation moves aria-activedescendant to the selected option.
  const before = await input.getAttribute("aria-activedescendant");
  await page.keyboard.press("ArrowDown");
  const after = await input.getAttribute("aria-activedescendant");
  expect(after).not.toBe(before);
  await expect(page.locator(`[id="${after}"]`)).toHaveAttribute("aria-selected", "true");
});

test("filtering skips a disabled first result and Enter runs the highlight", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.locator(".kit-command-palette input");

  // "arch" matches disabled "Archive session" (prefix) then "Find session…".
  await input.fill("arch");
  const options = page.locator(".kit-command-palette__option");
  await expect(options.first()).toHaveAttribute("aria-disabled", "true");
  await expect(options.first()).toHaveAttribute("aria-selected", "false");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-command-palette")).not.toBeVisible();
  await expect(page.locator(".kit-flash-banner")).toContainText("Find session");
});

test("Enter on Clear search empties the query without running a command", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const { host } = mountCommandPalette({
      open: true,
      commands: [{ id: "source", label: "Source" }],
      onrun: () => {
        host.dataset["ran"] = "true";
      },
    });
    host.dataset["ran"] = "false";
  });
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("source");
  await input.press("Tab");
  await expect(page.getByRole("button", { name: "Clear search" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-command-palette")).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(page.getByTestId("mounted-palette")).toHaveAttribute("data-ran", "false");
});

test("Escape clears the query first, then closes; page shortcuts are suspended while open", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  const readout = page.locator(".readout code").nth(1);

  // Page-level "g" shortcut works while the palette is closed.
  await page.keyboard.press("g");
  await expect(readout).toHaveText("1");

  // "mod+k" resolves to ⌘ on Mac and Ctrl elsewhere — mirror it.
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.locator(".kit-command-palette");
  await expect(palette).toBeVisible();

  // While open, "g" goes to the query, not the page shortcut.
  await page.keyboard.press("g");
  await expect(readout).toHaveText("1");

  const input = page.locator(".kit-command-palette input");
  await expect(input).toHaveValue("g");

  await page.keyboard.press("Escape"); // clears
  await expect(input).toHaveValue("");
  await expect(palette).toBeVisible();
  await page.keyboard.press("Escape"); // closes
  await expect(palette).not.toBeVisible();

  // Scope popped — the page shortcut resumes.
  await page.keyboard.press("g");
  await expect(readout).toHaveText("2");
});

test("no matches leaves Enter inert and shows the empty label", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.locator(".kit-command-palette input");
  await input.fill("zzzzz");
  await expect(page.locator(".kit-command-palette__empty")).toBeVisible();
  await expect(input).not.toHaveAttribute("aria-activedescendant", /./);
  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-command-palette")).toBeVisible(); // nothing ran
});

test("an all-disabled result set leaves Enter inert with no active descendant", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.locator(".kit-command-palette input");

  // "archive" matches only the disabled "Archive session" command.
  await input.fill("archive");
  const options = page.locator(".kit-command-palette__option");
  await expect(options).toHaveCount(1);
  await expect(options.first()).toHaveAttribute("aria-disabled", "true");
  await expect(input).not.toHaveAttribute("aria-activedescendant", /./);

  // Enter and arrows have no runnable target — the palette stays open
  // and nothing runs.
  await page.keyboard.press("ArrowDown");
  await expect(input).not.toHaveAttribute("aria-activedescendant", /./);
  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-command-palette")).toBeVisible();
  await expect(page.locator(".kit-flash-banner")).toHaveCount(0);
});

test("a no-match fallback is active and runs with trimmed text", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("checkbox", { name: "Search action" }).check();
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("  zzzxxyy  ");
  const fallback = page.getByRole("option", { name: 'Search for "zzzxxyy" Enter' });
  await expect(fallback).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-flash-banner")).toHaveText('Searched for "zzzxxyy"');
  await page.getByRole("button", { name: /Open palette/ }).click();
  await expect(input).toHaveValue("");
});

test("matches are bold and trailing fallback rows stay plain", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("checkbox", { name: "Search action" }).check();
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("  tHeMe  ");
  const options = page.getByRole("option");
  await expect(options).toHaveCount(2);
  await expect(options.first().locator("mark")).toHaveText("theme");
  await expect(options.last()).toContainText('Search for "tHeMe"');
  await expect(options.last().locator("mark")).toHaveCount(0);
});

test("fallbacks skip listed ids, follow every section, and skip disabled rows", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const { host } = mountCommandPalette({
      open: true,
      initialQuery: "theme",
      commands: [
        { id: "one", label: "Theme one", section: "First" },
        { id: "two", label: "Theme two", section: "Second" },
      ],
      fallbacks: () => [
        { id: "one", label: "Duplicate" },
        { id: "disabled", label: "Disabled fallback", section: "First", disabled: true },
        { id: "search", label: "Search theme", section: "First" },
        { id: "search", label: "Repeated search", section: "First" },
        { id: "search", label: "Repeated in another section", section: "Second" },
      ],
      onrun: (command, query) => {
        host.dataset["ran"] = `${command.id}:${query}`;
      },
    });
  });
  const options = page.getByRole("option");
  await expect(options).toHaveText(["Theme one", "Theme two", "Disabled fallback", "Search theme"]);
  await expect(page.locator(".kit-command-palette__section")).toHaveText([
    "First",
    "Second",
    "First",
  ]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("mounted-palette")).toHaveAttribute("data-ran", "search:theme");
});

test("changing the seed while open preserves typing and uses the next seed on reopen", async ({
  page,
}) => {
  await gotoPage(page, "command-palette");
  const fixture = await page.evaluateHandle(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    return mountCommandPalette({
      open: true,
      initialQuery: "theme",
      commands: [{ id: "theme", label: "Toggle theme" }],
      onrun: () => {},
    });
  });
  const input = page.getByRole("combobox", { name: "Command palette" });
  await expect(input).toHaveValue("theme");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option")).toContainText("Toggle theme");
  await input.fill("typed search");
  await fixture.evaluate(({ update }) => update({ initialQuery: "" }));
  await expect(input).toHaveValue("typed search");
  await expect(input).toBeFocused();
  await fixture.evaluate(({ update }) => update({ open: false }));
  await expect(input).not.toBeVisible();
  await fixture.evaluate(({ update }) => update({ initialQuery: "next", open: true }));
  await expect(input).toHaveValue("next");
});

for (const parentId of ["group", ""]) {
  test(`child lists follow command refreshes and forget a removed parent with id ${JSON.stringify(parentId)}`, async ({
    page,
  }) => {
    await gotoPage(page, "command-palette");
    const fixture = await page.evaluateHandle(async (parentId) => {
      const { mountCommandPalette } =
        await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
      const parent = {
        id: parentId,
        label: "Group by…",
        section: "View",
        children: [
          { id: "source", label: "Source" },
          { id: "date", label: "Date" },
        ],
      };
      const fixture = mountCommandPalette({
        open: true,
        commands: [parent],
        onrun: (command) => (fixture.host.dataset["ran"] = command.id),
      });
      return { ...fixture, parent };
    }, parentId);
    await page.getByRole("option", { name: "Group by…", exact: true }).click();
    await fixture.evaluate(({ update }) =>
      update({ commands: [{ id: "root", label: "Root command" }] }),
    );
    await expect(page.getByRole("listbox", { name: "Command palette" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveText(["Root command"]);
    await fixture.evaluate(({ update, parent }) => update({ commands: [parent] }));
    await expect(page.getByRole("option")).toHaveText(["Group by…"]);
    await page.getByRole("option").click();
    await fixture.evaluate(({ update, parent }) =>
      update({
        commands: [
          {
            ...parent,
            children: parent.children.map((c) => ({ ...c, disabled: c.id === "source" })),
          },
        ],
      }),
    );
    await expect(page.getByRole("option", { name: "Source" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(page.getByRole("option", { name: "Date" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
}

test("a parent opens children and records a child in Recent", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("button", { name: /Open palette/ }).click();
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("Group by…");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("placeholder", "");
  await expect(page.getByRole("listbox", { name: "Group by…" })).toBeVisible();
  await expect(page.getByRole("option")).toHaveText(["account", "Source", "Date"]);
  await expect(page.locator(".kit-flash-banner")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page.locator(".kit-command-palette")).not.toBeVisible();
  await expect(page.locator(".kit-flash-banner")).toContainText("Ran: Source");
  await page.getByRole("button", { name: /Open palette/ }).click();
  await expect(input).toHaveAttribute("placeholder", "Type a command…");
  await expect(page.locator(".kit-command-palette__section").first()).toHaveText("Recent");
  await expect(page.getByRole("option").first()).toHaveText("Group by… › Source");
});

test("root search reaches children with inherited sections and keywords", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.keyboard.press("ControlOrMeta+k");
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("source");
  await expect(page.getByRole("option")).toHaveText(["Sources", "Group by… › Source"]);
  await expect(page.locator(".kit-command-palette__section")).toHaveText(["Navigate", "View"]);
  await input.fill("timestamp");
  await expect(page.getByRole("option")).toHaveText(["Group by… › Date"]);
});

test("fallbacks are suppressed when a child search has no matches", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.getByRole("checkbox", { name: "Search action" }).check();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("option", { name: "Group by…", exact: true }).click();
  const input = page.getByRole("combobox", { name: "Command palette" });
  await input.fill("zzzxxyy");
  await expect(page.locator(".kit-command-palette__empty")).toHaveText("No matching commands");
  await expect(page.getByRole("option")).toHaveCount(0);
});

for (const disabledCount of [0, 25]) {
  test(`opening and leaving a long group with ${disabledCount} disabled children shows the highlight`, async ({
    page,
  }) => {
    await gotoPage(page, "command-palette");
    await page.evaluate(async (disabledCount) => {
      const { mountCommandPalette } =
        await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
      mountCommandPalette({
        open: true,
        commands: [
          ...Array.from({ length: 30 }, (_, i) => ({ id: `root-${i}`, label: `Root ${i}` })),
          {
            id: "group",
            label: "Group by…",
            children: Array.from({ length: 30 }, (_, i) => ({
              id: `child-${i}`,
              label: `Child ${i}`,
              disabled: i < disabledCount,
            })),
          },
        ],
        onrun: () => {},
      });
    }, disabledCount);
    const list = page.getByRole("listbox");
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("option", { name: "Group by…", exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press("Enter");
    const child = page.getByRole("option", { name: `Child ${disabledCount}`, exact: true });
    await expect(child).toHaveAttribute("aria-selected", "true");
    await expect(child).toBeInViewport();
    await page.keyboard.press("ArrowUp");
    expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
    const root = page.getByRole("option", { name: "Root 0", exact: true });
    await expect(root).toHaveAttribute("aria-selected", "true");
    await expect(root).toBeInViewport();
  });
}

for (const trigger of ["chip click", "Backspace", "Escape"]) {
  test(`leaving a child list via ${trigger}`, async ({ page }) => {
    await gotoPage(page, "command-palette");
    await page.getByRole("button", { name: /Open palette/ }).click();
    await page.getByRole("option", { name: "Group by…", exact: true }).click();
    const input = page.getByRole("combobox", { name: "Command palette" });
    await input.fill(trigger === "Backspace" ? "g" : "source");
    if (trigger === "chip click") {
      await page.locator(".kit-command-palette__parent").click();
    } else {
      await input.press(trigger);
      await expect(input).toHaveValue("");
      await expect(page.getByRole("listbox", { name: "Group by…" })).toBeVisible();
      await input.press(trigger);
    }
    await expect(input).toHaveValue("");
    await expect(page.getByRole("listbox", { name: "Command palette", exact: true })).toBeVisible();
    await expect(input).toBeFocused();
    await expect(page.getByRole("option", { name: /^New session/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
}

for (const target of ["enabled option", "disabled option", "chip"]) {
  test(`pressing the ${target} keeps search focused`, async ({ page }) => {
    await gotoPage(page, "command-palette");
    await page.getByRole("button", { name: /Open palette/ }).click();
    if (target !== "enabled option") {
      await page.getByRole("option", { name: "Group by…", exact: true }).click();
    }
    const input = page.getByRole("combobox", { name: "Command palette" });
    const pressed =
      target === "chip"
        ? page.locator(".kit-command-palette__parent")
        : page.getByRole("option", {
            name: target === "enabled option" ? "Find session…" : "account",
            exact: true,
          });
    if (target === "disabled option") {
      await pressed.click({ force: true });
    } else {
      await pressed.hover();
      await page.mouse.down();
      await input.hover();
      await page.mouse.up();
    }
    await expect(input).toBeFocused();
    await page.keyboard.type("date");
    await expect(input).toHaveValue("date");
  });
}

test("a disabled parent's children stay disabled in root search and Recent", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    mountCommandPalette({
      open: true,
      commands: [
        {
          id: "group",
          label: "Group by…",
          disabled: true,
          children: [{ id: "source", label: "Source" }],
        },
      ],
      recentIds: ["source"],
      onrun: () => {},
    });
  });
  const input = page.getByRole("combobox", { name: "Command palette" });
  const child = page.getByRole("option", { name: "Group by… › Source", exact: true });
  for (const query of ["", "source"]) {
    await input.fill(query);
    await expect(child).toHaveAttribute("aria-disabled", "true");
  }
});

type MountProps = Parameters<
  (typeof import("./fixtures/mount-command-palette.svelte.js"))["mountCommandPalette"]
>[0];

/** An open palette whose `onrun` records each id on the mounted host. */
async function mountRecording(page: Page, props: Partial<MountProps>) {
  await gotoPage(page, "command-palette");
  return page.evaluateHandle(async (props) => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const fixture = mountCommandPalette({
      open: true,
      commands: [],
      onrun: (command) => {
        fixture.host.dataset["ran"] = `${fixture.host.dataset["ran"] ?? ""}${command.id};`;
      },
      ...props,
    });
    return fixture;
  }, props);
}

const palette = (page: Page) => page.getByRole("combobox", { name: "Command palette" });

const ADA = {
  id: "person:1",
  label: "Ada Rivers",
  section: "People",
  actions: [
    { id: "person:1:note", label: "Log note", combo: "n" },
    { id: "person:1:track", label: "Track", combo: "t" },
  ],
};

test("host rows come first, unfiltered and in order, each listed once", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "riv",
    recentIds: ["person:1", "rivers"],
    commands: [
      { id: "person:1", label: "Ada Rivers", section: "Recent" },
      { id: "rivers", label: "Rivers report", section: "Go to" },
    ],
    results: [
      { id: "person:1", label: "Ada Rivers", section: "People" },
      { id: "org:1", label: "Example Labs", section: "Organizations" },
      { id: "person:2", label: "Nil Match", section: "People" },
      { id: "person:2", label: "Nil Match again", section: "People" },
    ],
  });
  await fixture.evaluate(({ update }) =>
    update({ fallbacks: () => [{ id: "org:1", label: "Repeated" }] }),
  );
  await expect(page.getByRole("option")).toHaveText([
    "Ada Rivers",
    "Example Labs",
    "Nil Match",
    "Rivers report",
  ]);
  await expect(page.locator(".kit-command-palette__section")).toHaveText([
    "People",
    "Organizations",
    "People",
    "Go to",
  ]);
  await expect(page.getByRole("option").first().locator("mark")).toHaveText("Riv");

  // With no text and no pill they still lead, ahead of Recent, each id once.
  await palette(page).fill("");
  await expect(page.getByRole("option")).toHaveText([
    "Ada Rivers",
    "Example Labs",
    "Nil Match",
    "Rivers report",
  ]);
  await expect(page.locator(".kit-command-palette__section")).toHaveText([
    "People",
    "Organizations",
    "People",
    "Recent",
  ]);
});

test("a result under the id of a childless command reaches onrun", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "ada",
    commands: [{ id: "person:1", label: "Ada Rivers" }],
    results: [{ id: "person:1", label: "Ada Rivers", children: [{ id: "note", label: "Note" }] }],
  });
  await page.keyboard.press("Enter");
  await expect.poll(() => fixture.evaluate(({ host }) => host.dataset["ran"])).toBe("person:1;");
});

test("a row shows a second line, and an avatar in place of its icon", async ({ page }) => {
  await mountRecording(page, {
    initialQuery: "ada",
    results: [
      {
        id: "person:1",
        label: "Ada Rivers",
        description: "Example Labs",
        avatar: { name: "Ada Rivers" },
      },
    ],
  });
  const row = page.getByRole("option");
  await expect(row.locator(".kit-command-palette__description")).toHaveText("Example Labs");
  await expect(row.locator(".kit-avatar")).toHaveCSS("width", "32px");
  await expect(row.locator(".kit-command-palette__icon")).toHaveCount(0);
  const label = (await row.locator(".kit-command-palette__label").boundingBox())!;
  const description = (await row.locator(".kit-command-palette__description").boundingBox())!;
  expect(description.y).toBeGreaterThanOrEqual(label.y + label.height);
});

test("the highlight stays on a listed row as late results replace each other", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "a",
    commands: [{ id: "about", label: "About" }],
  });
  const selected = page.getByRole("option", { selected: true });
  await expect(selected).toHaveText("About");
  await fixture.evaluate(({ update }) =>
    update({
      results: [
        { id: "person:1", label: "Ada" },
        { id: "person:2", label: "Avi" },
      ],
    }),
  );
  await expect(selected).toHaveText("Ada");
  await page.keyboard.press("ArrowDown");
  await fixture.evaluate(({ update }) =>
    update({
      results: [
        { id: "person:2", label: "Avi" },
        { id: "person:1", label: "Ada" },
      ],
    }),
  );
  await expect(selected).toHaveText("Avi");
  await fixture.evaluate(({ update }) =>
    update({
      results: [
        { id: "person:2", label: "Avi", disabled: true },
        { id: "person:1", label: "Ada" },
      ],
    }),
  );
  await expect(selected).toHaveCount(0);
  await expect(palette(page)).not.toHaveAttribute("aria-activedescendant", /./);
  await fixture.evaluate(({ update }) => update({ results: [{ id: "person:1", label: "Ada" }] }));
  await expect(selected).toHaveCount(0);
  await expect(palette(page)).not.toHaveAttribute("aria-activedescendant", /./);
});

test("→ opens a row's actions only from the end of the input", async ({ page }) => {
  await mountRecording(page, { initialQuery: "ada", results: [ADA] });
  const input = palette(page);
  const note = page.getByRole("option", { name: /Log note/ });
  await input.press("ArrowLeft");
  await input.press("ArrowRight"); // moves the caret back to the end
  await expect(note).toHaveCount(0);
  await expect(page.locator(".kit-command-palette__footer")).toContainText("actions ·");
  await input.press("ArrowRight");
  await expect(note).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(page.getByRole("listbox", { name: "Ada Rivers" })).toBeVisible();
  await expect(page.locator(".kit-command-palette__footer")).not.toContainText("actions");
});

test("an action's letter runs the app's own action instead of being typed", async ({ page }) => {
  await gotoPage(page, "command-palette");
  const fixture = await page.evaluateHandle(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const track = { id: "track", label: "Track", combo: "t" };
    const row = { id: "person:1", label: "Ada Rivers", actions: [track] };
    const fixture = mountCommandPalette({
      open: true,
      initialQuery: "ada",
      commands: [],
      // Keep the fixture's deep state proxy from replacing the caller's objects.
      results: Object.freeze([row]) as (typeof row)[],
      onrun: (command) => (fixture.host.dataset["same"] = String(command === track)),
    });
    return fixture;
  });
  const input = palette(page);
  await input.press("ArrowRight");
  await input.press("ControlOrMeta+t");
  await expect(page.getByRole("dialog")).toBeVisible();
  await input.press("Shift+T");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await fixture.evaluate(({ host }) => host.dataset["same"])).toBe("true");
});

for (const key of ["ArrowLeft", "Escape", "Backspace"]) {
  test(`${key} in an empty actions list returns to the search and the row`, async ({ page }) => {
    const fixture = await mountRecording(page, {
      initialQuery: "a",
      results: [{ id: "person:0", label: "Abe" }, ADA],
    });
    const input = palette(page);
    await input.press("ArrowDown");
    await input.press("ArrowRight");
    await expect(input).toHaveValue("");
    // A search still running as the list opens can drop the row and bring it back.
    await fixture.evaluate(({ update }) => update({ results: [] }));
    await expect(page.getByRole("option", { name: /Log note/ })).toBeVisible();
    await input.press(key);
    await expect(input).toHaveValue("a");
    await fixture.evaluate(
      ({ update }, ada) => update({ results: [{ id: "person:0", label: "Abe" }, ada] }),
      ADA,
    );
    await expect(page.getByRole("option", { name: "Ada Rivers", exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
}

test("a row's actions follow the app's updates while they are listed", async ({ page }) => {
  const fixture = await mountRecording(page, { commands: [ADA] });
  await palette(page).press("ArrowRight");
  await fixture.evaluate(
    ({ update }, ada) =>
      update({ commands: [{ ...ada, actions: [{ id: "stop", label: "Stop tracking" }] }] }),
    ADA,
  );
  await expect(page.getByRole("option")).toHaveText(["Stop tracking"]);

  await fixture.evaluate(
    ({ update }, ada) => update({ commands: [{ ...ada, disabled: true }] }),
    ADA,
  );
  await expect(page.getByRole("option")).toHaveCount(0);
  await palette(page).press("t");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  await palette(page).fill("");

  await fixture.evaluate(({ update }, ada) => update({ commands: [ada] }), ADA);
  await expect(page.getByRole("option")).toHaveCount(2);
  await fixture.evaluate(({ update }, ada) => update({ commands: [{ ...ada, actions: [] }] }), ADA);
  await expect(page.getByRole("option")).toHaveCount(0);

  await fixture.evaluate(({ update }, ada) => update({ commands: [ada] }), ADA);
  await expect(page.getByRole("option")).toHaveCount(2);
  await fixture.evaluate(({ update }) => update({ commands: [] }));
  await expect(page.getByRole("option")).toHaveCount(0);
  await palette(page).press("t");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
});

for (const source of ["results", "fallbacks"]) {
  test(`a row from ${source} keeps what was last seen of it once dropped`, async ({ page }) => {
    const fixture = await mountRecording(page, { initialQuery: "ada" });
    const list = (rows: (typeof ADA & { disabled?: boolean })[]) =>
      fixture.evaluate(
        ({ update }, { source, rows }) =>
          update(source === "results" ? { results: rows } : { fallbacks: () => rows }),
        { source, rows },
      );
    const options = page.getByRole("option");
    await list([ADA]);
    await palette(page).press("ArrowRight");
    await expect(options).toHaveCount(2);
    await list([{ ...ADA, actions: [{ id: "stop", label: "Stop tracking", combo: "s" }] }]);
    await expect(options).toContainText(["Stop tracking"]);
    await list([]);
    await expect(options).toContainText(["Stop tracking"]);

    await list([{ ...ADA, disabled: true }]);
    await expect(options).toHaveCount(0);
    await list([]);
    await expect(options).toHaveCount(0);
    await palette(page).press("t");
    await palette(page).press("n");
    expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  });
}

test("an actions list filters on its own text, and leaves the app's search", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "ada",
    query: "",
    results: [ADA],
  });
  await fixture.evaluate((fixture) =>
    fixture.update({
      onrun: (command, query) => (fixture.host.dataset["ran"] = `${command.id} for ${query}`),
    }),
  );
  const input = palette(page);
  const bound = () =>
    fixture.evaluate(({ mutate }) => {
      let query: string | undefined;
      mutate((props) => (query = props.query));
      return query;
    });
  await input.press("ArrowRight");
  await expect(input).toHaveValue("");
  await input.pressSequentially("ack");
  await expect(page.getByRole("option")).toContainText(["Track"]);
  await expect(page.getByRole("option").locator("mark")).toHaveText("ack");
  expect(await bound()).toBe("ada");
  // Only a listed action answers to its letter. "ack" hides the note's n.
  await input.press("n");
  await expect(input).toHaveValue("ackn");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();

  // The app may still be searching. The actions are all there.
  await fixture.evaluate(({ update }) => update({ loading: true }));
  await input.fill("zzz");
  await expect(page.locator(".kit-command-palette__empty")).toHaveText("No matching commands");
  await expect(page.getByRole("listbox")).not.toHaveAttribute("aria-busy");

  await input.fill("ack");
  await input.press("Enter");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBe("person:1:track for ada");
});

test("going back from a low row leaves it in view, as the app searches", async ({ page }) => {
  const people = Array.from({ length: 30 }, (_, i) => ({
    ...ADA,
    id: `person:${i}`,
    label: `Person ${i}`,
  }));
  const fixture = await mountRecording(page, { initialQuery: "a", query: "", results: people });
  // The app answers each change of the bound query a moment after it.
  const search = () =>
    fixture.evaluate(({ mutate, update }, people) => {
      let query: string | undefined;
      mutate((props) => (query = props.query));
      update({ results: query ? people : [] });
    }, people);
  const selected = page.getByRole("option", { selected: true });
  for (let i = 0; i < 20; i += 1) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await search();
  await page.keyboard.press("ArrowLeft");
  await search();
  await expect(selected).toHaveText("Person 20");
  await expect(selected).toBeInViewport();
});

test("a double-click on a row's actions button only opens the list", async ({ page }) => {
  const fixture = await mountRecording(page, { initialQuery: "ada", results: [ADA] });
  await page.getByRole("button", { name: "Actions for Ada Rivers" }).dblclick();
  await expect(page.getByRole("option", { name: /Log note/ })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
});

test("an action's letter runs on a layout that types another character", async ({ page }) => {
  const fixture = await mountRecording(page, { initialQuery: "ada", results: [ADA] });
  await palette(page).press("ArrowRight");
  // The key marked N on a Russian layout.
  await palette(page).evaluate((el) => {
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key: "т", code: "KeyN", bubbles: true, cancelable: true }),
    );
  });
  await expect
    .poll(() => fixture.evaluate(({ host }) => host.dataset["ran"]))
    .toBe("person:1:note;");
});

test("a keepOpen row runs without closing the palette", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "inv",
    results: [{ id: "facet:tag:investor", label: "investor", keepOpen: true }],
  });
  await page.keyboard.press("Enter");
  await expect
    .poll(() => fixture.evaluate(({ host }) => host.dataset["ran"]))
    .toBe("facet:tag:investor;");
  await expect(page.getByRole("dialog")).toBeVisible();
});

/** Ada, with a note action that leaves the palette open. */
const ADA_NOTE = {
  ...ADA,
  actions: [
    { id: "person:1:note", label: "Log note", combo: "n", keepOpen: true },
    ADA.actions[1]!,
  ],
};

test("a keepOpen action goes back to the search before it runs", async ({ page }) => {
  const fixture = await mountRecording(page, {
    initialQuery: "ada",
    query: "",
    commands: [ADA_NOTE],
  });
  const input = palette(page);
  await input.press("ArrowRight");
  await input.press("n");
  await expect(input).toHaveValue("ada");
  await expect(page.getByRole("option", { name: "Ada Rivers" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  // The next name is typed, and runs nothing.
  await input.press("t");
  await expect(input).toHaveValue("adat");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBe("person:1:note;");

  // Text that the app writes as the action runs is not written over.
  await fixture.evaluate((fixture) =>
    fixture.update({ onrun: () => fixture.update({ query: "> Ada " }) }),
  );
  await input.fill("ada");
  await input.press("ArrowRight");
  await input.press("n");
  await expect(input).toHaveValue("> Ada ");
});

test("loading marks the list busy and says so while it is empty", async ({ page }) => {
  const fixture = await mountRecording(page, { initialQuery: "zz", loading: true });
  await expect(page.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".kit-command-palette__empty")).toHaveText("Searching…");
  await fixture.evaluate(({ update }) => update({ loading: false }));
  await expect(page.getByRole("listbox")).not.toHaveAttribute("aria-busy");
  await expect(page.locator(".kit-command-palette__empty")).toHaveText("No matching commands");
});

test("the bound query follows the search field both ways", async ({ page }) => {
  const fixture = await mountRecording(page, { initialQuery: "seed", query: "" });
  const input = palette(page);
  const bound = () =>
    fixture.evaluate(({ mutate }) => {
      let query: string | undefined;
      mutate((props) => (query = props.query));
      return query;
    });
  await expect.poll(bound).toBe("seed");
  await input.fill("typed");
  await expect.poll(bound).toBe("typed");
  await fixture.evaluate(({ update }) => update({ query: "written" }));
  await expect(input).toHaveValue("written");
});

test.describe("touch row actions", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the row's trailing button opens its actions", async ({ page }) => {
    const fixture = await mountRecording(page, { initialQuery: "ada", results: [ADA] });
    const button = page.getByRole("button", { name: "Actions for Ada Rivers" });
    await expect(button).toHaveAttribute("tabindex", "-1");
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    await button.tap();
    await expect(palette(page)).toBeFocused();
    await page.getByRole("option", { name: /Track/ }).tap();
    await expect
      .poll(() => fixture.evaluate(({ host }) => host.dataset["ran"]))
      .toBe("person:1:track;");
  });
});

type SnippetProps = Parameters<
  (typeof import("./fixtures/mount-command-palette.svelte.js"))["mountCommandPaletteSnippets"]
>[0];

/** A recording palette with a toolbar, a peek, and a view when `showView`. */
async function mountSnippets(page: Page, props: Partial<SnippetProps>) {
  await gotoPage(page, "command-palette");
  return page.evaluateHandle(async (props) => {
    const { mountCommandPaletteSnippets } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const fixture = mountCommandPaletteSnippets({
      open: true,
      commands: [],
      onrun: (command) => {
        fixture.host.dataset["ran"] = `${fixture.host.dataset["ran"] ?? ""}${command.id};`;
      },
      onviewclose: () => {
        fixture.host.dataset["viewClosed"] = "true";
      },
      ...props,
    });
    return fixture;
  }, props);
}

const TOKENS = [
  { id: "tag:investor", label: "tag: investor" },
  { id: "company:example", label: "company: Example" },
];

/** A recording palette whose pills come off when it asks, as in an app. */
async function mountPills(page: Page, props: Partial<MountProps> = {}) {
  const fixture = await mountRecording(page, { tokens: TOKENS, ...props });
  await fixture.evaluate((fixture) =>
    fixture.update({
      ontokenremove: (id) => {
        fixture.host.dataset["removed"] = `${fixture.host.dataset["removed"] ?? ""}${id};`;
        fixture.mutate((props) => {
          props.tokens = props.tokens?.filter((token) => token.id !== id);
        });
      },
    }),
  );
  return fixture;
}

test("a pill's button removes it and leaves the cursor in the search field", async ({ page }) => {
  await mountPills(page);
  const remove = page.getByRole("button", { name: "Remove company: Example" });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(remove).toHaveCount(0);
  await expect(palette(page)).toBeFocused();
  await page.getByRole("button", { name: "Remove tag: investor" }).click();
  await expect(page.locator(".kit-command-palette__search .kit-chip")).toHaveCount(0);
  await expect(palette(page)).toBeFocused();
});

for (const key of ["Escape", "Backspace"]) {
  test(`${key} on a pill's button leaves the cursor in the search field`, async ({ page }) => {
    await mountPills(page);
    const remove = page.getByRole("button", { name: "Remove company: Example" });
    await remove.focus();
    await page.keyboard.press(key);
    await expect(remove).toHaveCount(0);
    await expect(palette(page)).toBeFocused();
  });
}

test("a held Enter that removes a pill, or closes a view, runs no row", async ({ page }) => {
  const fixture = await mountSnippets(page, { commands: [ADA], tokens: TOKENS });
  await fixture.evaluate((fixture) =>
    fixture.update({
      ontokenremove: (id) =>
        fixture.mutate((props) => {
          props.tokens = props.tokens?.filter((token) => token.id !== id);
        }),
    }),
  );
  const hold = async (name: string) => {
    const button = page.getByRole("button", { name });
    await button.focus();
    await page.keyboard.down("Enter");
    await expect(button).toHaveCount(0);
    await expect(palette(page)).toBeFocused();
    await page.keyboard.down("Enter"); // the same press, still held
    await page.keyboard.up("Enter");
    expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  };
  await hold("Remove company: Example");
  await fixture.evaluate(({ update }) => update({ showView: true }));
  await hold("Done");
  await page.keyboard.press("Enter");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBe("person:1;");
});

test("the field beside pills keeps its height as the focus moves", async ({ page }) => {
  await mountPills(page);
  const field = page.locator(".kit-command-palette__search .kit-search-input");
  const height = async () => (await field.boundingBox())!.height;
  await expect(palette(page)).toBeFocused();
  const focused = await height();
  await page.getByRole("button", { name: "Remove tag: investor" }).focus();
  expect(await height()).toBe(focused);
});

test("Backspace in an empty search removes the last pill, once per press", async ({ page }) => {
  const fixture = await mountPills(page, { initialQuery: "a" });
  const input = palette(page);
  await page.keyboard.down("Backspace"); // deletes the text
  await page.keyboard.down("Backspace"); // the same press, still held
  await page.keyboard.up("Backspace");
  await expect(input).toHaveValue("");
  expect(await fixture.evaluate(({ host }) => host.dataset["removed"])).toBeUndefined();
  await input.press("Backspace");
  expect(await fixture.evaluate(({ host }) => host.dataset["removed"])).toBe("company:example;");
});

test("a long pill is cut short, and keeps its remove button in the palette", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const label = `company: ${"Northwind Example Holdings ".repeat(4)}`.trim();
  await mountPills(page, { tokens: [{ id: "company", label }] });
  const remove = page.getByRole("button", { name: `Remove ${label}` });
  await expect(remove).toBeVisible();
  const dialog = (await page.getByRole("dialog").boundingBox())!;
  const button = (await remove.boundingBox())!;
  expect(button.x + button.width).toBeLessThanOrEqual(dialog.x + dialog.width);
});

test("many pills scroll in the search area, beside the field and the rows", async ({ page }) => {
  const tokens = Array.from({ length: 200 }, (_, i) => ({ id: `tag:${i}`, label: `tag: ${i}` }));
  const fixture = await mountRecording(page, {
    tokens,
    results: [{ id: "p", label: "Ada Rivers" }],
  });
  const area = page.locator(".kit-command-palette__search");
  const usable = async () => {
    await expect(palette(page)).toBeInViewport({ ratio: 0.9 });
    await expect(page.getByRole("option")).toBeInViewport({ ratio: 0.9 });
  };
  await usable();
  // Back up to the first pill, then another filter comes on.
  await area.evaluate((el) => (el.scrollTop = 0));
  await expect(area.getByText("tag: 0", { exact: true })).toBeInViewport();
  await fixture.evaluate(
    ({ update }, tokens) => update({ tokens: [...tokens, { id: "new", label: "tag: new" }] }),
    tokens,
  );
  await usable();
});

test("pills alone list the app's rows, and a changed set starts over", async ({ page }) => {
  const results = [
    { id: "person:1", label: "Ada Rivers" },
    { id: "person:2", label: "Avi Stone" },
  ];
  const fixture = await mountPills(page, { results, commands: [{ id: "x", label: "Settings" }] });
  await expect(page.getByRole("option")).toHaveText(["Ada Rivers", "Avi Stone", "Settings"]);
  await page.keyboard.press("ArrowDown");
  await fixture.evaluate(
    ({ update }, [, avi]) => update({ results: [{ id: "person:3", label: "Bea Lane" }, avi!] }),
    results,
  );
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("option", { selected: true })).toHaveText("Bea Lane");
});

test("a changed pill value or set starts over at the top of the list", async ({ page }) => {
  const results = Array.from({ length: 40 }, (_, i) => ({
    id: `person:${i}`,
    label: `Person ${i}`,
  }));
  const fixture = await mountPills(page, { results });
  const selected = page.getByRole("option", { selected: true });
  const moveDown = async () => {
    for (let i = 0; i < 20; i += 1) await page.keyboard.press("ArrowDown");
    await expect(selected).toHaveText("Person 20");
  };
  const startedOver = async () => {
    await expect(selected).toHaveText("Person 0");
    await expect(selected).toBeInViewport();
  };
  await moveDown();
  // A filter that is replaced keeps its pill's id.
  await fixture.evaluate(
    ({ update }, [, company]) =>
      update({ tokens: [{ id: "tag:investor", label: "tag: founder" }, company!] }),
    TOKENS,
  );
  await startedOver();
  await moveDown();
  await page.keyboard.press("Backspace");
  await startedOver();
});

test("Escape clears the text, then the pills from last to first, then closes", async ({ page }) => {
  const fixture = await mountPills(page, { initialQuery: "ada" });
  const input = palette(page);
  await page.keyboard.down("Escape"); // clears the text
  await page.keyboard.down("Escape"); // held: no further
  await page.keyboard.up("Escape");
  await expect(input).toHaveValue("");
  await expect(page.locator(".kit-command-palette__search .kit-chip")).toHaveCount(2);
  await input.press("Escape");
  expect(await fixture.evaluate(({ host }) => host.dataset["removed"])).toBe(
    "company:example;tag:investor;",
  );
  await expect(page.getByRole("dialog")).toBeVisible();
  await input.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const from of ["the search field", "Clear search", "the toolbar", "an actions list"]) {
  test(`onbeforeclear keeps the text on an Escape from ${from}`, async ({ page }) => {
    const fixture = await mountSnippets(page, { commands: [ADA] });
    await fixture.evaluate((fixture) =>
      fixture.update({
        onbeforeclear: (query) => {
          const asked = fixture.host.dataset["asked"];
          fixture.host.dataset["asked"] = query;
          return asked !== undefined;
        },
      }),
    );
    const input = palette(page);
    if (from === "an actions list") await input.press("ArrowRight");
    await input.fill("Log");
    const control =
      from === "Clear search"
        ? page.getByRole("button", { name: "Clear search" })
        : from === "the toolbar"
          ? page.getByRole("textbox", { name: "Since" })
          : input;
    await control.press("Escape");
    await expect(input).toHaveValue("Log");
    await expect(input).toBeFocused();
    expect(await fixture.evaluate(({ host }) => host.dataset["asked"])).toBe("Log");
    await input.press("Escape");
    await expect(input).toHaveValue("");
    await expect(page.getByRole("dialog")).toBeVisible();
  });
}

test("a view replaces the list until Escape closes it, and only it", async ({ page }) => {
  const fixture = await mountSnippets(page, {
    commands: [ADA],
    initialQuery: "ada",
    showView: true,
  });
  const input = palette(page);
  const note = page.getByRole("textbox", { name: "Note" });
  await expect(note).toBeVisible();
  await expect(page.getByRole("listbox", { name: "Command palette" })).toHaveCount(0);
  await expect(input).toHaveAttribute("readonly");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  // The hidden rows cannot be run.
  await input.press("Enter");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  await note.press("Escape");
  await expect(note).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("ada");
  await expect(page.getByRole("option", { name: "Ada Rivers" })).toBeVisible();
  expect(await fixture.evaluate(({ host }) => host.dataset["viewClosed"])).toBe("true");
});

test("a held action letter does not type into the view it opens", async ({ page }) => {
  const fixture = await mountSnippets(page, { commands: [ADA_NOTE] });
  await fixture.evaluate((fixture) =>
    fixture.update({ onrun: () => fixture.update({ showView: true }) }),
  );
  await palette(page).press("ArrowRight");
  const note = page.getByRole("textbox", { name: "Note" });
  await page.keyboard.down("n");
  await expect(note).toBeFocused();
  await page.keyboard.down("n"); // the same press, still held
  await page.keyboard.up("n");
  await expect(note).toHaveValue("");
  await page.keyboard.press("n");
  await expect(note).toHaveValue("n");
});

test("Escape goes past a view that has no onviewclose", async ({ page }) => {
  const fixture = await mountSnippets(page, { initialQuery: "ada", showView: true });
  await fixture.evaluate(({ update }) => update({ onviewclose: undefined }));
  const input = palette(page);
  await input.press("Escape");
  await expect(input).toHaveValue("");
  await input.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a view opened from the palette takes the focus for its autofocus field", async ({ page }) => {
  const fixture = await mountSnippets(page, { commands: [ADA] });
  await expect(palette(page)).toBeFocused();
  await fixture.evaluate(({ update }) => update({ showView: true }));
  await expect(page.getByRole("textbox", { name: "Note" })).toBeFocused();
});

test("closing a palette that shows a view returns the focus to its trigger", async ({ page }) => {
  await gotoPage(page, "command-palette");
  const trigger = page.getByRole("button", { name: "Search theme" });
  await trigger.focus();
  const fixture = await page.evaluateHandle(async () => {
    const { mountCommandPaletteSnippets } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    return mountCommandPaletteSnippets({ open: true, commands: [], onrun: () => {} });
  });
  await fixture.evaluate(({ update }) => update({ showView: true }));
  await expect(page.getByRole("textbox", { name: "Note" })).toBeFocused();
  await fixture.evaluate(({ update }) => update({ open: false }));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("keys and presses in a view belong to its controls", async ({ page }) => {
  const fixture = await mountSnippets(page, { commands: [ADA] });
  await palette(page).press("ArrowRight"); // an actions list, with letters
  await fixture.evaluate(({ update }) => update({ showView: true }));
  const note = page.getByRole("textbox", { name: "Note" });
  await note.click();
  await expect(note).toBeFocused();
  for (const key of ["n", "t", "x", "Backspace", "Enter", "t", "ArrowUp", "ArrowRight", "n"]) {
    await page.keyboard.press(key);
  }
  // The arrows moved the caret to the first line, where the last letter went.
  await expect(note).toHaveValue("ntn\nt");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  // A press on the view's own text does not take the cursor from the note.
  await page.getByRole("heading", { name: "New note" }).dblclick({ position: { x: 8, y: 8 } });
  expect(await page.evaluate(() => getSelection()!.toString())).toContain("New");
});

test("Escape a view control used leaves the view open", async ({ page }) => {
  await mountSnippets(page, { showView: true });
  const note = page.getByRole("textbox", { name: "Note" });
  await note.fill("@");
  await note.press("Escape");
  await expect(note).toHaveValue("@closed");
  await note.press("Escape");
  await expect(note).toHaveCount(0);
});

test("keys and presses in the toolbar belong to its controls", async ({ page }) => {
  const fixture = await mountSnippets(page, {
    commands: [ADA, { id: "other", label: "Other" }],
    tokens: TOKENS,
  });
  const input = palette(page);
  await page.getByRole("button", { name: "Search mode" }).click();
  await expect(input).toBeFocused();
  const since = page.getByRole("textbox", { name: "Since" });
  await since.click();
  await page.keyboard.type("may");
  for (const key of ["ArrowDown", "Enter", "Home", "ArrowRight", "Backspace"]) {
    await page.keyboard.press(key);
  }
  await expect(since).toHaveValue("ay");
  await expect(page.getByRole("option", { selected: true })).toContainText("Ada Rivers");
  await expect(page.getByRole("option")).toHaveCount(2);
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
});

test("a dropdown open in the palette covers the rows, and Escape closes it first", async ({
  page,
}) => {
  const fixture = await mountSnippets(page, {
    initialQuery: "ada",
    commands: [ADA, { id: "lane", label: "Ada Lane" }],
  });
  await page.getByRole("combobox", { name: /^Sort/ }).click();
  const option = page.getByRole("option", { name: "Date" });
  await expect(option).toBeVisible();
  // Opened by the mouse, so the search field still has the keys.
  await expect(palette(page)).toBeFocused();
  await palette(page).press("ArrowDown");
  await palette(page).press("Enter");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
  await expect(page.locator(".kit-command-palette__option.highlighted")).toContainText(
    "Ada Rivers",
  );
  await palette(page).press("Escape");
  await expect(option).toHaveCount(0);
  await expect(palette(page)).toHaveValue("ada");
});

test("a field in a popover opened from the toolbar takes presses and keys", async ({ page }) => {
  const fixture = await mountSnippets(page, { commands: [ADA] });
  await page.getByRole("button", { name: "More filters" }).click();
  const until = page.getByRole("textbox", { name: "Until" });
  await until.click();
  await expect(until).toBeFocused();
  await page.keyboard.type("may");
  await page.keyboard.press("Enter");
  await expect(until).toHaveValue("may");
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
});

test("hints replace the footer, for the highlighted row", async ({ page }) => {
  await gotoPage(page, "command-palette");
  await page.evaluate(async () => {
    const { mountCommandPalette } =
      await import("/tests/browser/fixtures/mount-command-palette.svelte.ts");
    const track = { id: "track", label: "Track" };
    const row = { id: "person:1", label: "Ada Rivers", actions: [track] };
    mountCommandPalette({
      open: true,
      // Keep the fixture's deep state proxy from replacing the caller's objects.
      commands: Object.freeze([row]) as (typeof row)[],
      // Listed as a copy under Recent, and still handed over as the app's own.
      recentIds: [row.id],
      onrun: () => {},
      hints: (highlighted) => [
        {
          keys: ["⇧"],
          label: highlighted === row ? "the row" : highlighted === track ? "the action" : "no row",
        },
      ],
    });
  });
  const footer = page.locator(".kit-command-palette__footer");
  await expect(footer).toContainText("the row");
  await expect(footer).not.toContainText("navigate");
  await expect(footer).not.toContainText("close");
  await palette(page).press("ArrowRight");
  await expect(footer).toContainText("the action");
  await palette(page).fill("zzz");
  await expect(footer).toContainText("no row");
});

test("Shift held for a moment peeks at the highlighted row", async ({ page }) => {
  await mountSnippets(page, {
    commands: [
      { id: "ada", label: "Ada Rivers" },
      { id: "avi", label: "Avi Stone" },
      { id: "nobody", label: "Nobody" },
    ],
  });
  const card = page.locator(".kit-command-palette__peek");
  await page.keyboard.down("Shift");
  await expect(card).toHaveText("Peek: Ada Rivers");
  const dialog = (await page.getByRole("dialog").boundingBox())!;
  const beside = (await card.boundingBox())!;
  expect(beside.x).toBeGreaterThanOrEqual(dialog.x + dialog.width);
  expect(beside.x + beside.width).toBeLessThanOrEqual(1280);
  await page.keyboard.up("Shift");
  await expect(card).toHaveCount(0);

  // Any other key ends it, as when Shift and an arrow select text.
  await page.keyboard.down("Shift");
  await expect(card).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(card).toHaveCount(0);
  await page.keyboard.up("Shift");

  // A row with nothing to show leaves no empty card.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await expect(card).toHaveCount(1);
  await expect(card).toBeHidden();
  await page.keyboard.up("Shift");

  await page.setViewportSize({ width: 700, height: 800 });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await expect(card).toHaveText("Peek: Ada Rivers");
  const narrow = (await page.getByRole("dialog").boundingBox())!;
  expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(narrow.y + narrow.height);
  await page.keyboard.up("Shift");
});

test("keys an input method composes with do not run, move, peek or step back", async ({ page }) => {
  const fixture = await mountSnippets(page, {
    initialQuery: "a",
    commands: [ADA, { id: "avi", label: "Avi Stone" }],
    tokens: TOKENS,
  });
  const input = palette(page);
  await expect(input).toHaveValue("a");
  await input.evaluate((el) => {
    for (const key of ["Escape", "ArrowDown", "ArrowRight", "Enter", "Backspace", "Shift"]) {
      el.dispatchEvent(new KeyboardEvent("keydown", { key, isComposing: true, bubbles: true }));
    }
  });
  // Longer than the peek waits.
  await page.waitForTimeout(400);
  await expect(input).toHaveValue("a");
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(page.getByRole("option", { selected: true })).toContainText("Ada Rivers");
  await expect(page.locator(".kit-command-palette__peek")).toHaveCount(0);
  expect(await fixture.evaluate(({ host }) => host.dataset["ran"])).toBeUndefined();
});
