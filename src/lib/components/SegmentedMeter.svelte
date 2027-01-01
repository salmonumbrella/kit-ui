<script lang="ts" module>
  import type { MeterSegment } from "./segmented-meter.js";

  export type { MeterSegment };
</script>

<script lang="ts">
  import Button from "./Button.svelte";
  import { formatNumber } from "../utils/format.js";

  interface Props {
    /** The parts, in bar and legend order. A part at 0 shows only in the
     * legend. */
    segments: readonly MeterSegment[];
    /** Accessible name of the bar and legend together. */
    ariaLabel: string;
    /** Makes each legend item a button that reports its part's `key`. */
    onselect?: ((key: string) => void) | undefined;
  }

  let { segments, ariaLabel, onselect = undefined }: Props = $props();

  // A value that is not a number above zero counts as 0.
  const counted = $derived(
    segments.map((segment) => ({
      ...segment,
      value: Number.isFinite(segment.value) && segment.value > 0 ? segment.value : 0,
    })),
  );
  const drawn = $derived(counted.filter((segment) => segment.value > 0));
  // Flex factors that add up to less than 1 leave part of the bar empty, so
  // each is taken against the largest value.
  const largest = $derived(Math.max(...drawn.map((segment) => segment.value)));
  const barName = $derived(
    drawn.map((segment) => `${formatNumber(segment.value)} ${segment.label}`).join(", "),
  );
</script>

<div class="kit-segmented-meter" role="group" aria-label={ariaLabel}>
  <div
    class="kit-segmented-meter__bar"
    class:kit-segmented-meter__bar--empty={drawn.length === 0}
    role="img"
    aria-label={barName || ariaLabel}
  >
    {#each drawn as segment (segment.key)}
      <span
        class="kit-segmented-meter__part"
        data-kit-tone={segment.tone}
        style:flex-grow={segment.value / largest}
      ></span>
    {/each}
  </div>
  <ul class="kit-segmented-meter__legend">
    {#each counted as segment (segment.key)}
      <!-- One box, so a Button's own gap does not widen the swatch's. -->
      {#snippet item()}
        <span class="kit-segmented-meter__item">
          <span
            class="kit-segmented-meter__swatch"
            data-kit-tone={segment.tone}
            aria-hidden="true"
          ></span>
          {formatNumber(segment.value)}
          {segment.label}
        </span>
      {/snippet}
      <li>
        {#if onselect}
          <Button surface="soft" size="sm" onclick={() => onselect(segment.key)}>
            {@render item()}
          </Button>
        {:else}
          {@render item()}
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .kit-segmented-meter {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }

  .kit-segmented-meter__bar {
    box-sizing: border-box;
    display: flex;
    /* Keeps neighboring parts apart, since two tones can look alike. */
    gap: var(--space-1);
    height: 8px;
    overflow: hidden;
    border-radius: calc(var(--radius-sm) / 2);
  }

  .kit-segmented-meter__bar--empty {
    border: 1px solid var(--border-default);
    background: var(--bg-inset);
  }

  .kit-segmented-meter__part,
  .kit-segmented-meter__swatch {
    background: var(--kit-tone);
    forced-color-adjust: none;
  }

  .kit-segmented-meter__part[data-kit-tone="muted"],
  .kit-segmented-meter__swatch[data-kit-tone="muted"] {
    --kit-tone: var(--border-choice);
  }

  .kit-segmented-meter__part {
    flex-basis: 0;
    min-width: 2px;
  }

  .kit-segmented-meter__legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3) var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }

  .kit-segmented-meter__item {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
  }

  .kit-segmented-meter__swatch {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: calc(var(--radius-sm) / 2);
  }
</style>
