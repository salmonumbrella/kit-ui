<!-- A palette with a toolbar, a view and a peek, which page.evaluate cannot pass. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import CommandPalette from "../../../src/lib/components/CommandPalette.svelte";
  import Popover from "../../../src/lib/components/Popover.svelte";
  import SelectDropdown from "../../../src/lib/components/SelectDropdown.svelte";

  type Props = ComponentProps<typeof CommandPalette> & { showView?: boolean };

  let { showView = false, onviewclose, ...rest }: Props = $props();

  let sort = $state("name");

  function closeView(): void {
    showView = false;
    onviewclose?.();
  }
</script>

{#snippet toolbar()}
  <button type="button">Search mode</button>
  <input aria-label="Since" />
  <SelectDropdown
    title="Sort"
    value={sort}
    options={[
      { value: "name", label: "Name" },
      { value: "date", label: "Date" },
    ]}
    onchange={(value) => (sort = value)}
  />
  <Popover portal ariaLabel="More filters">
    {#snippet trigger({ toggle })}
      <button type="button" onclick={toggle}>More filters</button>
    {/snippet}
    <input aria-label="Until" />
  </Popover>
{/snippet}

{#snippet composer()}
  <h3>New note</h3>
  <!-- Stands for a field that uses Escape itself, to close its suggestions. -->
  <!-- svelte-ignore a11y_autofocus -->
  <textarea
    aria-label="Note"
    rows="3"
    autofocus
    onkeydown={(event) => {
      if (event.key === "Escape" && event.currentTarget.value.endsWith("@")) {
        event.preventDefault();
        event.currentTarget.value += "closed";
      }
    }}
  ></textarea>
  <button type="button" onclick={closeView}>Done</button>
{/snippet}

{#snippet peek(row: { label: string })}
  {#if row.label !== "Nobody"}<p>Peek: {row.label}</p>{/if}
{/snippet}

<CommandPalette
  {...rest}
  {toolbar}
  {peek}
  view={showView ? composer : undefined}
  onviewclose={onviewclose && closeView}
/>
