<script lang="ts" module>
  import type { ActivityGridDay } from "./activity-grid.js";

  export type { ActivityGridDay };
</script>

<script lang="ts">
  import Tooltip from "./Tooltip.svelte";
  import { activityGridColumns } from "./activity-grid.js";
  import { activityStep, addDays, formatDayCellLabel, type WeekStart } from "./date-range.js";

  interface Props {
    /** One entry per day, in any order. A day with no entry counts as 0 and is
     * labeled with its date. Entries outside the grid are ignored. */
    days: readonly ActivityGridDay[];
    /** The last day shown, YYYY-MM-DD. */
    end: string;
    /** How many weeks to show, counting the one that holds `end`. */
    weeks?: number;
    weekStart?: WeekStart;
    /** Accessible name of the grid. */
    ariaLabel: string;
  }

  let { days, end, weeks = 12, weekStart = "monday", ariaLabel }: Props = $props();

  // Days each arrow moves. A column is a week, so sideways moves seven.
  const STEP: Record<string, number> = {
    ArrowLeft: -7,
    ArrowRight: 7,
    ArrowUp: -1,
    ArrowDown: 1,
  };

  const columns = $derived(activityGridColumns(end, weeks, weekStart));
  const dates = $derived(columns.flat().filter((date) => date !== null));
  // A count that is not finite is 0, so it cannot blank the other days' shades.
  const byDate = $derived(
    new Map(days.map((day) => [day.date, Number.isFinite(day.count) ? day : { ...day, count: 0 }])),
  );
  // The busiest day with a square sets the shades.
  const max = $derived(
    dates.reduce((busiest, date) => Math.max(busiest, byDate.get(date)?.count ?? 0), 0),
  );

  let gridEl = $state<HTMLDivElement>();
  // The day last focused holds the tab stop while it is shown.
  let focusedDate = $state("");
  const tabStop = $derived(dates.includes(focusedDate) ? focusedDate : end);

  function moveFocus(event: KeyboardEvent, from: string): void {
    // Enter and Space must not reach the Tooltip, which would hide the words.
    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
    if (!(event.key in STEP) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    gridEl?.querySelector<HTMLElement>(`[data-date="${addDays(from, STEP[event.key]!)}"]`)?.focus();
  }
</script>

<!-- Left to right on every page: the oldest week is on the left. -->
<div
  class="kit-activity-grid"
  role="grid"
  dir="ltr"
  aria-label={ariaLabel}
  style:--kit-activity-grid-weeks={columns.length}
  bind:this={gridEl}
>
  {#each { length: 7 }, weekday}
    <div class="kit-activity-grid__row" role="row">
      {#each columns as week, column (week[weekday] ?? column)}
        {@const date = week[weekday]}
        <div class="kit-activity-grid__cell" role="gridcell">
          {#if date}
            {@const day = byDate.get(date)}
            {@const label = day?.label ?? formatDayCellLabel(date)}
            <Tooltip text={label} openDelayMs={0} class="kit-activity-grid__bubble">
              <!-- A day has no action, and a tap is how touch users read it,
                   so the press must not reach the Tooltip, which would hide. -->
              <button
                class="kit-activity-grid__day"
                type="button"
                data-date={date}
                data-step={activityStep(day?.count ?? 0, max)}
                tabindex={date === tabStop ? 0 : -1}
                aria-label={label}
                onpointerdown={(event) => event.stopPropagation()}
                onfocus={() => (focusedDate = date)}
                onkeydown={(event) => moveFocus(event, date)}
              ></button>
            </Tooltip>
          {/if}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .kit-activity-grid {
    --kit-activity-grid-size: 14px;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  /* Squares shrink evenly in a narrow container. */
  .kit-activity-grid__row {
    display: grid;
    grid-template-columns: repeat(
      var(--kit-activity-grid-weeks),
      minmax(0, var(--kit-activity-grid-size))
    );
    gap: var(--space-1);
  }

  .kit-activity-grid__cell {
    display: grid;
    aspect-ratio: 1;
  }

  /* Set --kit-calendar-activity-color to shade in another accent, as in
   * Calendar. */
  .kit-activity-grid__day {
    --kit-activity-grid-accent: var(--kit-calendar-activity-color, var(--accent-green));
    flex: 1;
    padding: 0;
    border: 0;
    border-radius: calc(var(--radius-sm) / 2);
    background: transparent;
    forced-color-adjust: none;
  }

  /* Above the next squares, which would cover part of the focus ring. */
  .kit-activity-grid__day:focus-visible {
    position: relative;
  }

  /* A day at 0 is an outline, so it differs from step 1 in more than shade. */
  .kit-activity-grid__day[data-step="0"] {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text-primary) 18%, transparent);
  }

  .kit-activity-grid__day[data-step="1"] {
    background: color-mix(in srgb, var(--kit-activity-grid-accent) 22%, transparent);
  }

  .kit-activity-grid__day[data-step="2"] {
    background: color-mix(in srgb, var(--kit-activity-grid-accent) 44%, transparent);
  }

  .kit-activity-grid__day[data-step="3"] {
    background: color-mix(in srgb, var(--kit-activity-grid-accent) 68%, transparent);
  }

  .kit-activity-grid__day[data-step="4"] {
    background: var(--kit-activity-grid-accent);
  }

  /* The bubble never blocks the squares under it. */
  :global(.kit-activity-grid__bubble) {
    pointer-events: none;
  }

  @media (hover: none), (pointer: coarse) {
    .kit-activity-grid {
      --kit-activity-grid-size: 24px;
    }
  }
</style>
