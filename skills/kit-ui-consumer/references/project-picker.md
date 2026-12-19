# Try a project picker

Mount this component on a temporary route in the app shell. Use synthetic
data. The app owns the available projects, selected ID and failure state.
`SelectDropdown` owns the open list, highlight, focus and dismissal. Avoid a
second Escape listener or outside-click handler.

```svelte
<script>
  import { SelectDropdown } from "@kenn-io/kit-ui";

  const projects = Array.from({ length: 100 }, (_, i) => ({
    value: String(i + 1),
    label: `Project ${i + 1}`,
  }));
  let selected = $state("1");
  let failed = $state(false);
  let empty = $state(false);
  let options = $derived(empty ? [] : projects);
</script>

{#if failed}
  <p role="alert">Could not load projects</p>
{:else if options.length === 0}
  <p role="status">No projects found</p>
{:else}
  <SelectDropdown title="Project" value={selected} {options} onchange={(id) => (selected = id)} />
{/if}
<p>Selected ID: {selected}</p>
<button type="button" onclick={() => (empty = !empty)}>
  {empty ? "Show projects" : "Empty results"}
</button>
<button type="button" onclick={() => (failed = !failed)}>
  {failed ? "Retry" : "Simulate error"}
</button>
```

1. Tab to the combobox named **Project: Project 1**. Enter opens a listbox.
   ArrowDown highlights **Project 2**. Enter closes it, leaves focus on the
   trigger and changes its name and the displayed ID to match project 2.
2. Reopen and arrow down past the visible rows. Check that the active option
   scrolls into view. Escape must close the list and focus the trigger without
   changing ID 2. Reopen and Tab until focus reaches **Empty results**.
   The scrollable list can take a Tab stop. It closes when focus leaves the
   picker. Also check that clicking outside dismisses it.
3. Activate **Empty results**. Expect a status and no picker. **Show projects**
   restores the selection. Activate **Simulate error**. Expect the alert and
   no stale picker. **Retry** restores project 2. In a real loader reconcile
   missing IDs before rendering or submitting. An unmatched value can display
   the first option while the app still holds the old ID.
4. Switch light and dark using the host. Inspect the trigger and open list
   for readable text, visible focus and resolved tokens such as `--bg-popover`.
   Reload and verify the host's preference still wins.
