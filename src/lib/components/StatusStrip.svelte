<script lang="ts">
  import type { Snippet } from "svelte";
  import Tooltip from "./Tooltip.svelte";
  import {
    STATUS_STRIP_DEFAULTS,
    nowCell,
    statusStripKeyTarget,
    stripFill,
    type StatusStripCell,
    type StatusStripTone,
  } from "./status-strip.js";

  interface Props {
    /** Cells oldest first. Keys must be unique. */
    cells: readonly StatusStripCell[];
    /** `bars`: thin full-height bars that fill to `value` (one per day).
     * `slots`: small uniform squares (one per expected occurrence). */
    variant?: "bars" | "slots";
    /** Index of the cell the "now" line marks. */
    nowIndex?: number | undefined;
    /** Widest a cell gets in px; cells shrink to fit a narrower container. */
    cellWidth?: number | undefined;
    /** Strip height in px. */
    height?: number | undefined;
    /** Muted caption under the left end, such as "90 days ago". */
    startLabel?: string | undefined;
    /** Muted caption under the right end, such as "Today". */
    endLabel?: string | undefined;
    /** Centered caption, also appended to the accessible name. */
    summary?: string | undefined;
    /** Rich tooltip per cell; without it the tooltip shows `cell.label`. */
    tooltip?: Snippet<[StatusStripCell, number]> | undefined;
    /** Makes the cells buttons the keyboard can reach. The app shows its
     * own selection. */
    onselect?: ((key: string, index: number) => void) | undefined;
    /** Accessible name of the strip, such as "Last 20 runs". */
    ariaLabel: string;
    class?: string;
  }

  let {
    cells,
    variant = "bars",
    nowIndex = undefined,
    cellWidth = undefined,
    height = undefined,
    startLabel = undefined,
    endLabel = undefined,
    summary = undefined,
    tooltip = undefined,
    onselect = undefined,
    ariaLabel,
    class: className = "",
  }: Props = $props();

  const TONED: ReadonlySet<StatusStripTone> = new Set(["success", "warning", "danger", "info"]);

  const width = $derived(cellWidth ?? STATUS_STRIP_DEFAULTS[variant].cellWidth);
  const stripHeight = $derived(height ?? STATUS_STRIP_DEFAULTS[variant].height);
  const nowAt = $derived(nowCell(nowIndex, cells.length));
  const name = $derived(summary ? `${ariaLabel}: ${summary}` : ariaLabel);
  const hasLabels = $derived(Boolean(startLabel || endLabel || summary));

  let listEl = $state<HTMLUListElement>();
  // The cell that last had focus keeps the strip's one Tab stop.
  let lastFocused = $state<string | null>(null);
  const stopKey = $derived.by(() => {
    if (lastFocused !== null && cells.some((cell) => cell.key === lastFocused)) {
      return lastFocused;
    }
    if (nowAt !== null) return cells[nowAt]?.key ?? null;
    return cells.at(-1)?.key ?? null;
  });

  function fillHeight(cell: StatusStripCell): number {
    if (cell.pending) return 0;
    return variant === "bars" ? stripFill(cell.value, stripHeight) : stripHeight;
  }

  function cellClass(cell: StatusStripCell): string[] {
    // A bar with data but a zero value (a day fully down) has no fill, and
    // gets a ring in its tone so it reads differently from an `empty` bar.
    const zero =
      variant === "bars" && !cell.pending && cell.tone !== "empty" && fillHeight(cell) === 0;
    return [
      "kit-status-strip__cell",
      `kit-status-strip__cell--${TONED.has(cell.tone) ? "toned" : cell.tone}`,
      cell.pending ? "kit-status-strip__cell--pending" : "",
      zero ? "kit-status-strip__cell--zero" : "",
    ];
  }

  function handleKeydown(event: KeyboardEvent, index: number): void {
    if (!listEl || event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = listEl.querySelectorAll<HTMLButtonElement>("button.kit-status-strip__cell");
    const target = statusStripKeyTarget(event.key, index, buttons.length);
    if (target === null) return;
    event.preventDefault();
    buttons[target]?.focus();
  }
</script>

{#snippet fill(cell: StatusStripCell)}
  {@const px = fillHeight(cell)}
  {#if px > 0}
    <span class="kit-status-strip__fill" style:height="{px}px"></span>
  {/if}
{/snippet}

<!-- The button is already named by the label, so a plain tooltip hides its
     copy from assistive technology instead of describing the button twice. -->
{#snippet plainTip(cell: StatusStripCell)}
  <span aria-hidden="true">{cell.label}</span>
{/snippet}

{#snippet nowLine(index: number)}
  {#if index === nowAt}
    <span class="kit-status-strip__now" aria-hidden="true"></span>
  {/if}
{/snippet}

<div
  class={[
    "kit-status-strip",
    `kit-status-strip--${variant}`,
    cells.length > 0 && "kit-status-strip--sized",
    className,
  ]}
  style:--kit-status-strip-cell="{width}px"
  style:--kit-status-strip-height="{stripHeight}px"
  style:--kit-status-strip-count={cells.length}
>
  {#if onselect}
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <!-- Safari drops list semantics from a list without bullets. -->
    <ul class="kit-status-strip__cells" role="list" aria-label={name} bind:this={listEl}>
      {#each cells as cell, index (cell.key)}
        {#snippet tip()}
          {#if tooltip}
            {@render tooltip(cell, index)}
          {:else}
            {@render plainTip(cell)}
          {/if}
        {/snippet}
        <li class="kit-status-strip__item">
          <Tooltip content={tip}>
            <button
              type="button"
              class={cellClass(cell)}
              data-kit-tone={TONED.has(cell.tone) ? cell.tone : undefined}
              aria-label={cell.label}
              tabindex={cell.key === stopKey ? 0 : -1}
              onfocus={() => (lastFocused = cell.key)}
              onkeydown={(event) => handleKeydown(event, index)}
              onclick={() => onselect?.(cell.key, index)}
            >
              {@render fill(cell)}
            </button>
          </Tooltip>
          {@render nowLine(index)}
        </li>
      {/each}
    </ul>
  {:else}
    <div class="kit-status-strip__cells" role="img" aria-label={name}>
      {#each cells as cell, index (cell.key)}
        {#snippet rich()}
          {@render tooltip?.(cell, index)}
        {/snippet}
        <div class="kit-status-strip__item">
          <Tooltip text={cell.label} content={tooltip ? rich : undefined}>
            <span
              class={cellClass(cell)}
              data-kit-tone={TONED.has(cell.tone) ? cell.tone : undefined}
            >
              {@render fill(cell)}
            </span>
          </Tooltip>
          {@render nowLine(index)}
        </div>
      {/each}
    </div>
  {/if}
  {#if hasLabels}
    <div class="kit-status-strip__labels">
      <span class="kit-status-strip__start">{startLabel ?? ""}</span>
      <!-- Already part of the strip's accessible name. -->
      <span class="kit-status-strip__summary" aria-hidden="true">{summary ?? ""}</span>
      <span class="kit-status-strip__end">{endLabel ?? ""}</span>
    </div>
  {/if}
</div>

<style>
  .kit-status-strip {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: fit-content;
    max-width: 100%;
    min-width: 0;
  }

  /* Full size is every cell at cellWidth plus the gaps. The strip takes its
     container's width up to that, and in a box sized from its content
     (an auto-width flex item or table cell) it asks for exactly that. A
     narrower container shrinks the cells first, then the gaps, so the strip
     fits any box at least one pixel per cell wide. */
  .kit-status-strip--sized {
    max-width: calc(
      var(--kit-status-strip-count) * var(--kit-status-strip-cell) +
        (var(--kit-status-strip-count) - 1) * var(--space-1)
    );
  }

  /* Each cell sits in a column that also holds the gap after it, so the
     row's natural width is every cell plus its gap and its narrowest is
     1px per cell. The gap is --space-1 while the cell can keep 1px, then
     whatever is left of the column. The row reaches one gap past the strip,
     so the last cell's gap falls outside it. */
  .kit-status-strip__cells {
    --kit-status-strip-gap: clamp(0px, calc(100% - 1px), var(--space-1));
    display: grid;
    grid-auto-columns: minmax(1px, calc(var(--kit-status-strip-cell) + var(--space-1)));
    grid-auto-flow: column;
    height: var(--kit-status-strip-height);
    min-width: 0;
    margin: 0;
    /* The gap after the last cell, which a percentage of the strip's width
       gives: the same width a column's gap takes. */
    margin-inline-end: calc(
      -1 *
        clamp(
          0px,
          calc(
            (100% - var(--kit-status-strip-count) * 1px) / max(var(--kit-status-strip-count) - 1, 1)
          ),
          var(--space-1)
        )
    );
    /* Room for the now line, which reaches past the cells. */
    padding: var(--space-1) 0;
    box-sizing: content-box;
    list-style: none;
  }

  .kit-status-strip__item {
    position: relative;
    display: flex;
    min-width: 0;
    height: 100%;
    padding-inline-end: var(--kit-status-strip-gap);
    box-sizing: border-box;
  }

  .kit-status-strip__item > :global(.kit-tooltip-trigger) {
    display: flex;
    flex: 1 1 auto;
  }

  .kit-status-strip__cell {
    /* Each cell names its own fill so a toned ancestor cannot leak in. */
    --kit-status-strip-fill: var(--kit-tone);
    position: relative;
    display: flex;
    flex: 1 1 auto;
    align-items: flex-end;
    min-width: 0;
    height: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
    box-sizing: border-box;
    border: 0;
    border-radius: calc(var(--radius-sm) / 2);
    background: transparent;
    color: inherit;
    font: inherit;
  }

  .kit-status-strip--bars .kit-status-strip__cell {
    background: var(--bg-inset);
  }

  .kit-status-strip__cell--muted {
    --kit-status-strip-fill: var(--text-muted);
  }

  .kit-status-strip__cell--empty {
    --kit-status-strip-fill: var(--bg-inset);
  }

  .kit-status-strip__cell--pending,
  .kit-status-strip--bars .kit-status-strip__cell--pending {
    background: transparent;
  }

  /* Drawn over the cell rather than as its border, so it never widens a
     cell that has shrunk to 1px. */
  .kit-status-strip__cell--pending::before,
  .kit-status-strip__cell--zero::before {
    content: "";
    position: absolute;
    inset: 0;
    box-sizing: border-box;
    border-radius: inherit;
    pointer-events: none;
  }

  .kit-status-strip__cell--pending::before {
    border: 1px dashed var(--border-default);
  }

  .kit-status-strip__cell--zero::before {
    border: 1px solid var(--kit-status-strip-fill);
  }

  button.kit-status-strip__cell {
    cursor: pointer;
  }

  button.kit-status-strip__cell:focus-visible {
    outline: var(--focus-ring);
    outline-offset: 1px;
  }

  .kit-status-strip__fill {
    display: block;
    width: 100%;
    background: var(--kit-status-strip-fill);
  }

  .kit-status-strip__now {
    position: absolute;
    top: calc(-1 * var(--space-1));
    bottom: calc(-1 * var(--space-1));
    /* Centered on the cell, which is the column less its gap. */
    inset-inline: 0 var(--kit-status-strip-gap);
    /* No wider than its cell, so the line on an end cell stays in the row. */
    width: min(2px, calc(100% - var(--kit-status-strip-gap)));
    margin-inline: auto;
    border-radius: 1px;
    background: var(--text-primary);
    pointer-events: none;
  }

  .kit-status-strip__labels {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: var(--space-4);
    color: var(--text-muted);
    font-size: var(--font-size-2xs);
    line-height: 1.3;
  }

  .kit-status-strip__summary {
    text-align: center;
  }

  .kit-status-strip__end {
    text-align: right;
  }
</style>
