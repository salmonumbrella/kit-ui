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

With a `node_modules` install and Node supporting `findPackageJSON`, resolve
the manifest even though the package doesn't export a `package.json` subpath:

```sh
manifest=$(node -p 'require("node:module").findPackageJSON("@kenn-io/kit-ui", process.cwd()+"/package.json")')
node -e '
  const kit = require(process.argv[1])
  console.log(process.argv[1], kit.version, kit.exports["."], kit.bin)
  console.log(kit.peerDependencies, kit.peerDependenciesMeta)
  console.log("Svelte", require("svelte/compiler").VERSION, require("./package.json").scripts)
' "$manifest"
```

If resolution fails, use the workspace package manager's dependency report
(e.g. `bun why @kenn-io/kit-ui`) and restore its locked install if missing.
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

Save the current dependency spec, lock entry, screen and ordered style imports
(including local edits). Trace global styles through the app entry or root
layout, including CSS imports. Find who sets `html.dark`, theme attributes and
storage. Inventory duplicate controls, token overrides and custom dismissal
handlers. Record each exception with its location and reason.

Inspect the installed `bin` map and app scripts above. If the revision
lacks `kit-ui-check`, skip the CLI steps, record the gap and use the app's
own checks and manual inventory. Otherwise, in the same shell, set `src`
to a real app source directory and keep reports outside it:

```sh
src=ui # replace with the source directory found above
reports=$(mktemp -d)
bin=$(node -p 'require(process.argv[1]).bin["kit-ui-check"]' "$manifest")
checker="$(dirname "$manifest")/$bin"
node "$checker" --list-rules
node "$checker" "$src" --warn --json > "$reports/before.json"
```

Check that `scanned` is positive and covers the screen. Pass additional
directories as separate arguments. Save the existing build, test and screen
results too. For an upgrade, keep the original report, repeat discovery
and the baseline commands after changing the pin, then compare both scans
of the unchanged app to separate rule changes from UI changes.

## Try it and compare

Add `import "@kenn-io/kit-ui/theme.css";` once at the global entry before app
overrides if it isn't already loaded. Let the existing appearance controller
set the root class. A `manual-color-scheme` finding can flag that controller.
If choosing Kit UI to take over, replace the old writer and call `initTheme()`
once at startup. Leave the picker free of theme setup.

Run the [project picker exercise](references/project-picker.md) in a
temporary screen. Resolve that link relative to this SKILL.md. Keep the
skill directory intact when copying it separately from the package. Migrate
one call site only after the exercise passes. Run the same interactions
there, including inside any parent dialog, then repeat the app's build, type
and browser checks where available.

```sh
node "$checker" "$src" --warn --json > "$reports/after.json"
diff -u "$reports/before.json" "$reports/after.json"
node "$checker" "$src"
```

Review new findings by file and rule even if the count is unchanged. Explain
removed findings and line shifts. The final scan exits 1 on findings,
including existing ones. A clean scan cannot verify focus or app behavior.

## Undo and verify

Remove the temporary screen and undo only the migration hunks. Restore the
old control, handlers, theme writer and exact CSS imports in their original
order. Restore the prior dependency and peer specs together with their lockfile
changes, or remove newly added ones. Reinstall from the lockfile at its owning
root (e.g. `bun install --frozen-lockfile`). Repeat discovery and confirm the
prior resolution. Rerun the baseline scan, build and screen checks. Confirm
the old selection, focus and appearance, then remove the temporary reports.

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
