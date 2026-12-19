import { expect, onTestFinished, test } from "bun:test";
import { marked, type MarkedToken } from "marked";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";

function tempDirectory() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "kit-ui-svelte-")));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function links(page: string) {
  const hrefs: string[] = [];
  void marked.walkTokens(marked.lexer(readFileSync(page, "utf8")), (token) => {
    const t = token as MarkedToken;
    if (t.type === "link" || t.type === "image") hrefs.push(t.href);
  });
  return hrefs;
}

function resolves(skill: string, page: string, href: string) {
  if (URL.canParse(href)) return /^(?:https?:\/\/|mailto:)/i.test(href);
  if (href.startsWith("/")) return false;
  const url = new URL(href, pathToFileURL(page));
  if (!existsSync(url)) return false;
  const target = realpathSync(url);
  if (!target.startsWith(skill + sep) || !statSync(target).isFile()) return false;
  if (!url.hash) return true;

  // Match Forge's heading IDs. Only the heading is normalized, never the fragment.
  const fragment = decodeURIComponent(url.hash.slice(1));
  const tokens = marked.lexer(readFileSync(target, "utf8")) as MarkedToken[];
  return tokens.some(
    (t) =>
      t.type === "heading" &&
      t.text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") === fragment,
  );
}

test("bundled Svelte references work outside the checkout", () => {
  const skill = join(tempDirectory(), "skill");
  cpSync(new URL("../skills/svelte-core-bestpractices/", import.meta.url), skill, {
    recursive: true,
    verbatimSymlinks: true,
  });
  const refs = join(skill, "references");
  const broken: string[] = [];
  for (const name of readdirSync(refs, { recursive: true, encoding: "utf8" })) {
    if (!name.endsWith(".md")) continue;
    const page = join(refs, name);
    expect(realpathSync(page).startsWith(skill + sep)).toBe(true);
    for (const href of links(page)) {
      if (!resolves(skill, page, href)) broken.push(`${name}: ${href}`);
    }
  }
  expect(broken).toEqual([]);
  expect(links(join(refs, "@render.md"))).toContain("snippet.md");
  expect(links(join(refs, "snippet.md"))).toContain("@render.md");
  expect(links(join(refs, "await-expressions.md"))).toContain(
    "https://svelte.dev/docs/svelte/$effect#$effect.pending",
  );
  expect(links(join(refs, "svelte-reactivity.md"))).toContain(
    "https://svelte.dev/docs/svelte/svelte-reactivity#MediaQuery",
  );
});

test("local sections must exist with exact anchor case and stay inside the skill", () => {
  const skill = join(tempDirectory(), "skill");
  const refs = join(skill, "references");
  mkdirSync(refs, { recursive: true });
  writeFileSync(join(skill, "SKILL.md"), "");
  const page = join(refs, "demo(2).md");
  writeFileSync(page, "## Snippet scope\n\n~~~\n## MediaQuery\n[example]($effect)\n~~~\n");
  writeFileSync(join(skill, "../outside.md"), "");
  symlinkSync("../../outside.md", join(refs, "alias.md"));
  for (const href of ["../SKILL.md", "#snippet-scope", "demo(2).md#snippet-scope"]) {
    expect(resolves(skill, page, href), href).toBe(true);
  }
  for (const href of [
    "missing.md",
    "/docs/kit/configuration",
    "$effect",
    "../../outside.md",
    "alias.md",
    "demo(2).md#Snippet-scope",
    "#mediaquery",
    "#missing-section",
  ]) {
    expect(resolves(skill, page, href), href).toBe(false);
  }
});

test("wrapped and reference links count, code examples do not", () => {
  const page = join(tempDirectory(), "example.md");
  writeFileSync(
    page,
    "`[inline](/docs/kit/example)` and [local](../SKILL.md)\n\n" +
      "````md\n```\n[example](missing.md)\n```\n````\n" +
      "~~~\n[example]($effect)\n~~~\n" +
      ">     [literal](missing.md)\n>\n" +
      "> ```md\n> [example](/docs/svelte/use)\n> ```\n" +
      "> [`MediaQuery`](\n>     /docs/svelte/svelte-reactivity#MediaQuery) [spread][ref]\n>\n" +
      "> [ref]: /tutorial/svelte/spread-props\n",
  );
  expect(links(page)).toEqual([
    "../SKILL.md",
    "/docs/svelte/svelte-reactivity#MediaQuery",
    "/tutorial/svelte/spread-props",
  ]);
});
