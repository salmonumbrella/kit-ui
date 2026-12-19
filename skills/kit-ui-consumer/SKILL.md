---
name: kit-ui-consumer
description: Use when adopting, upgrading or rolling back @kenn-io/kit-ui in a Svelte app. Find the installed API, try a control in isolation and check for regressions before migrating a screen.
---

# Adopt one Kit UI control

## Find the app and its installed package

Start with the screen's imports. Find the workspace manifest that builds it,
the lockfile that governs that workspace and the source directories its build
includes. Run the following from **that frontend package**. If there's no
Svelte app, use a disposable Svelte 5 starter with the same dependency pin
and peers. For a first install, save the app baseline below before adding
the project's workspace reference, an approved archive or a full commit
SHA on Kit UI's main branch. Take the first CLI scan once it's installed.

Use one Bash or Zsh session in the frontend. With a recent Node that
supports `findPackageJSON`, resolve the installed manifest directly.

```sh
manifest=$(node -p 'require("node:module").findPackageJSON("@kenn-io/kit-ui", process.cwd()+"/package.json")')
```

On older Node without `findPackageJSON`, run
`node -p 'require.resolve("@kenn-io/kit-ui")'`. Walk up from that entry to
the `package.json` named `@kenn-io/kit-ui` and set `manifest` to its absolute
filename. If resolution fails, check the workspace dependency report
(e.g. `bun why @kenn-io/kit-ui`) and restore the locked install. For a
custom resolver, use the workspace's Node launcher. Repeat discovery and
stop if you can't confirm the manifest and compiler with this command.

```sh
node -e '
  const kit = require(process.argv[1])
  console.log(process.argv[1], kit.name, kit.version, kit.exports["."], kit.bin)
  console.log(kit.peerDependencies, kit.peerDependenciesMeta)
  console.log("Svelte", require("svelte/compiler").VERSION, require("./package.json").scripts)
' "$manifest"
```

Compare the resolved path with the build's aliases and the lock entry.
Record the workspace or file target and revision, full Git SHA, or registry
version and integrity. The version alone can be identical across commits.
Check required peers against the printed ranges, including Svelte and
Lucide. The bundler must compile Svelte 5 source from dependencies (e.g.
Vite with the Svelte plugin). The root export points to TypeScript and
Svelte source, with separate declarations.

Open the root export's `default` file relative to the printed manifest.
Follow `SelectDropdown` to its component and option type. Compare the actual
props, callback and keyboard handling with any local copy before switching
imports. Use the installed revision as the API contract. Use the component
directly for a single choice. Wrap it in a `ProjectPicker` if several
screens map project IDs to localized labels. Keep authorization, fetching,
retries and saving the selection in the app.

## Record the baseline

Save the current manifest, lockfile, bundler config and screen, including
local edits. Trace global styles through the app entry or root layout and
record the CSS import order. Find who sets `html.dark`, theme attributes
and storage. Inventory duplicate controls, token overrides and custom
dismissal handlers. Record each exception with its location and reason.
Run the app's build and checks. Record selection, focus and appearance
across reloads, including the saved mode or absence of a preference. Keep
this baseline browser context untouched for rollback.

Replace the example paths with **all** app source directories. Keep this
list and working directory fixed for every scan. If the installed revision
has no checker, record that gap and compare the app checks and inventory
manually.

```bash
sources=(ui "shared widgets")
bin=$(node -p 'require(process.argv[1]).bin?.["kit-ui-check"] ?? ""' "$manifest")
if [ -n "$bin" ]; then
  checker="$(dirname "$manifest")/$bin"
  reports=$(mktemp -d)
  node "$checker" --list-rules
  node "$checker" "${sources[@]}" --warn --json > "$reports/before.json"
fi
```

If scanning, check for errors, confirm `scanned` is positive and save the
original report path. For an upgrade, repeat discovery and the baseline
commands with the new pin. Compare both reports when available to separate
rule changes from UI changes on the unchanged app.

## Try it and compare

Add `import "@kenn-io/kit-ui/theme.css";` once at the global entry before app
overrides if it isn't already loaded. Keep the existing appearance controller,
storage key and controls. Let that owner set `html.dark` from the user's
preference, even if the checker flags `manual-color-scheme`. Don't add a
second writer. Only in a new app with no owner or saved preference, call
`initTheme()` once at startup and use `ThemeToggle` from Kit UI.

Use a **separate disposable browser context** with synthetic preferences
for the [project picker exercise](references/project-picker.md) and the
migrated screen. Tabs in one context share local storage. Keep the test
context through each reload, then close it even on failure. If preferences
sync to a server, use a separate test account too.

Resolve the exercise link relative to this SKILL.md. Keep the skill directory
intact when copying it separately from the package. Mount the fixture on a
temporary screen and start the app's dev server. If Vite or Vite+ fails
dependency optimization on TypeScript in Kit UI's `.svelte.ts` files,
add `"@kenn-io/kit-ui"` to the app's `optimizeDeps.exclude` list,
preserving existing entries, then restart.
This lets the Svelte plugin compile the package as source.

Migrate one call site only after the exercise passes. Run the same interactions
there, including inside any parent dialog, then repeat the app's build, type
and browser checks where available.

Keep the strict scan's status while comparing the reports. The parentheses
limit `exit` to a subshell.

```bash
(
  [ -n "$bin" ] || exit 0
  scan_rc=0
  node "$checker" "${sources[@]}" --json > "$reports/after.json" || scan_rc=$?
  if [ "$scan_rc" -gt 1 ] || [ ! -s "$reports/after.json" ]; then
    echo "Kit UI scan failed" >&2
    exit 2
  fi
  diff_rc=0
  diff -u "$reports/before.json" "$reports/after.json" || diff_rc=$?
  [ "$diff_rc" -le 1 ] || exit 2
  exit "$scan_rc"
)
```

With a checker, exit 0 means clean, 1 means findings (including existing
ones) and 2 means the scan or comparison failed. An empty diff can still
mean findings. See `$reports/after.json` for the full list. Review changes by
file and rule even if the count is unchanged. A clean scan cannot verify
focus or app behavior.

## Undo and verify

Remove the temporary screen and undo only the migration hunks. Restore the
old control, handlers, bundler config, theme setup and CSS import order.
Restore the prior dependency and peer specs together with their lockfile
changes, or remove newly added ones. Reinstall from the lockfile at its owning
root (e.g. `bun install --frozen-lockfile`).

- **First install** — Confirm the new dependency is absent from the app's
  manifest and its workspace entry in the restored lockfile. Skip Kit UI
  discovery and scanning. A stale binary can survive in `node_modules`.
- **Existing install** — Repeat discovery and confirm the restored revision.
  Repeat the baseline block to resolve its own checker. If available, compare
  the fresh scan with the saved original report.

In both cases rerun the app's original build and checks. Reload the same
origin in the untouched baseline context. Verify the prior selection,
focus, appearance and exact saved mode, including an absent key. Remove
temporary reports.

## Contributor checkout only

The packed library omits the gallery, tests and contributor skills
`svelte-code-writer` and `svelte-core-bestpractices`. Its dev dependencies
such as `@sveltejs/mcp`, `svelte-check`, Vite+, and Playwright aren't installed
for consumers by the package. In a Kit UI checkout use the Bun version in
`packageManager` at its root. If Chromium is missing, run
`bunx playwright install chromium` after the locked install.

```sh
bun install --frozen-lockfile
bun run check:usage
bun run test:browser tests/browser/select-dropdown.spec.ts
```

`check:usage` scans the demo and runs selected rules on the library. The
browser spec exercises the gallery in Chromium. To try the fixture in a
disposable checkout, temporarily mount it in `src/demo/pages/SelectDropdownDemo.svelte`
and open SelectDropdown with `bun run dev`. The gallery already owns theme
setup. Restore the demo afterward. Keep downstream verification in the app.
