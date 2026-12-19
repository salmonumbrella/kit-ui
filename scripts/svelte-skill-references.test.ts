import { expect, test } from "bun:test";
import { marked, type MarkedToken } from "marked";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

function links(page: string) {
  const tokens = marked.lexer(readFileSync(page, "utf8"));
  const { reflinkSearch, reflink } = marked.Lexer.rules.inline.gfm;
  const hrefs: string[] = [];
  void marked.walkTokens(tokens, (token) => {
    const t = token as MarkedToken;
    if (t.type === "link" || t.type === "image") hrefs.push(t.href);
    // Look for explicit [text][label] left as plain text only after Marked
    // has resolved inline links, reference definitions and code spans.
    if (t.type !== "text" || t.tokens) return;
    for (const [ref] of t.raw.matchAll(reflinkSearch)) {
      if (reflink.test(ref)) throw new Error(`${page}: missing definition for ${ref}`);
    }
  });
  return hrefs;
}

function destination(skill: string, page: string, href: string) {
  if (URL.canParse(href)) return /^(?:https?:\/\/|mailto:)/i.test(href) ? href : undefined;
  if (href.startsWith("/")) return;

  // URL normalization erases excursions through the install directory's parent.
  let depth = relative(skill, page).split(sep).length - 1;
  const path = decodeURIComponent(href.split(/[?#]/, 1)[0]!);
  for (const part of path.split(/[/\\]/)) {
    if (!part || part === ".") continue;
    depth += part === ".." ? -1 : 1;
    if (depth < 0) return;
  }
  const url = new URL(href, pathToFileURL(page));
  if (!existsSync(url)) return;
  const target = realpathSync(url);
  if (!target.startsWith(skill + sep) || !statSync(target).isFile()) return;
  if (!url.hash) return url.href;

  const fragment = decodeURIComponent(url.hash.slice(1));
  let found = false;
  Bun.markdown.render(
    readFileSync(target, "utf8"),
    {
      heading: (_, { id }) => {
        found ||= id === fragment;
      },
    },
    { headings: { ids: true } },
  );
  return found ? url.href : undefined;
}

test("bundled Svelte references work outside the checkout", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "kit-ui-svelte-"));
  const skill = join(realpathSync(temp.path), "skill");
  cpSync(new URL("../skills/svelte-core-bestpractices/", import.meta.url), skill, {
    recursive: true,
    verbatimSymlinks: true,
  });
  const refs = join(skill, "references");
  const broken: string[] = [];
  const destinations = new Map<string, string[]>();
  const names = readdirSync(refs, { recursive: true, encoding: "utf8" });
  for (const name of ["../SKILL.md", ...names]) {
    if (!name.endsWith(".md")) continue;
    const page = join(refs, name);
    expect(realpathSync(page).startsWith(skill + sep)).toBe(true);
    const urls: string[] = [];
    for (const href of links(page)) {
      const url = destination(skill, page, href);
      if (url) urls.push(url);
      else broken.push(`${name}: ${href}`);
    }
    destinations.set(name, urls);
  }
  expect(broken).toEqual([]);
  expect(destinations.get("@render.md")).toContain(pathToFileURL(join(refs, "snippet.md")).href);
  expect(destinations.get("snippet.md")).toContain(pathToFileURL(join(refs, "@render.md")).href);
  expect(destinations.get("await-expressions.md")).toContain(
    "https://svelte.dev/docs/svelte/$effect#$effect.pending",
  );
  expect(destinations.get("svelte-reactivity.md")).toContain(
    "https://svelte.dev/docs/svelte/svelte-reactivity#MediaQuery",
  );
});

test("local sections must exist with exact anchor case and stay inside the skill", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "kit-ui-svelte-"));
  const skill = join(realpathSync(temp.path), "skill");
  const refs = join(skill, "references");
  mkdirSync(refs, { recursive: true });
  writeFileSync(join(skill, "SKILL.md"), "");
  const page = join(refs, "snippet.md");
  writeFileSync(
    page,
    "> ## More details\n\n## $inspect.trace(...)\n\n## $inspect.trace(...)\n\n~~~\n## MediaQuery\n~~~\n",
  );
  writeFileSync(join(skill, "../outside.md"), "");
  symlinkSync("../../outside.md", join(refs, "alias.md"));
  for (const href of [
    "../SKILL.md",
    "#more-details",
    "./snippet.md#inspecttrace",
    "#inspecttrace-1",
  ]) {
    expect(destination(skill, page, href), href).toBeDefined();
  }
  for (const href of [
    pathToFileURL(join(skill, "SKILL.md")).pathname,
    "$effect",
    "../../skill/SKILL.md",
    "%2e%2e/%2E%2E/skill/SKILL.md",
    "alias.md",
    "snippet.md#More-details",
    "#inspect-trace",
    "#mediaquery",
  ]) {
    expect(destination(skill, page, href), href).toBeUndefined();
  }
});

test("missing definitions fail for explicit references outside code", () => {
  using temp = mkdtempDisposableSync(join(tmpdir(), "kit-ui-svelte-"));
  const page = join(temp.path, "example.md");
  const example =
    "> [!NOTE] `[inline][missing]`\n\n```md\n[example][missing]\n```\n\n[actions]: ./use.md\n";
  writeFileSync(page, example + "\n[API][Docs](snippet.md) [use][Actions]\n");
  expect(links(page)).toEqual(["snippet.md", "./use.md"]);
  writeFileSync(page, example + "\n[actions][action]\n");
  expect(() => links(page)).toThrow(/example\.md.*\[actions\]\[action\]/);
});
