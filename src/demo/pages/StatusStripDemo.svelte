<script lang="ts">
  import { StatusStrip, type StatusStripCell } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  // Synthetic data only: fixed patterns, no clock, so the gallery and its
  // screenshots look the same on every run.
  const days: StatusStripCell[] = Array.from({ length: 90 }, (_, i) => {
    const day = 90 - i;
    const label = `${day} days ago`;
    if (i < 4) return { key: `day-${i}`, tone: "empty", label: `${label} · no data` };
    if (i === 23) return { key: `day-${i}`, tone: "danger", value: 0, label: `${label} · down` };
    if (i === 41 || i === 77) {
      return { key: `day-${i}`, tone: "warning", value: 0.6, label: `${label} · 60% up` };
    }
    if (i === 58) return { key: `day-${i}`, tone: "info", label: `${label} · maintenance` };
    if (i === 66) return { key: `day-${i}`, tone: "muted", label: `${label} · paused` };
    if (i % 17 === 9) {
      return { key: `day-${i}`, tone: "danger", value: 0.35, label: `${label} · 35% up` };
    }
    return { key: `day-${i}`, tone: "success", label: `${label} · 100% up` };
  });

  const runTones = ["success", "success", "danger", "success", "warning"] as const;
  const runs: StatusStripCell[] = Array.from({ length: 20 }, (_, i) => {
    const tone = i === 7 || i === 15 ? "danger" : i === 11 ? "muted" : "success";
    const word = tone === "danger" ? "failed" : tone === "muted" ? "skipped" : "passed";
    return { key: `run-${i}`, tone, label: `Run ${i + 1} · ${word}` };
  });

  const beats: StatusStripCell[] = Array.from({ length: 30 }, (_, i) => {
    const slot = `21:${String(i * 2).padStart(2, "0")}`;
    if (i >= 26)
      return { key: `slot-${i}`, tone: "muted", pending: true, label: `${slot} · not yet due` };
    const tone = runTones[i % runTones.length] ?? "success";
    const word = tone === "danger" ? "missed" : tone === "warning" ? "late +38s" : "received";
    return { key: `slot-${i}`, tone, label: `${slot} · ${word}` };
  });

  let lastSelect = $state("none");
</script>

<DemoSection
  title="Daily bars"
  description="One bar per day, oldest on the left. A bar below full height is a partial day; an inset bar has no data. The app picks every tone."
  code={`<StatusStrip
  cells={days}
  variant="bars"
  ariaLabel="Uptime, last 90 days"
  startLabel="90 days ago"
  endLabel="Today"
  summary="97.4% uptime"
/>`}
>
  <div class="wide" data-testid="status-strip-bars">
    <StatusStrip
      cells={days}
      variant="bars"
      ariaLabel="Uptime, last 90 days"
      startLabel="90 days ago"
      endLabel="Today"
      summary="97.4% uptime"
    />
  </div>
</DemoSection>

<DemoSection
  title="Last 20 runs"
  description="Slots are uniform squares, one per run. Without onselect the strip is one labelled picture and adds no Tab stop."
  code={`<StatusStrip cells={runs} variant="slots" ariaLabel="Last 20 runs" summary="17 passed, 2 failed, 1 skipped" />`}
>
  <div class="wide" data-testid="status-strip-runs">
    <StatusStrip
      cells={runs}
      variant="slots"
      ariaLabel="Last 20 runs"
      summary="17 passed, 2 failed, 1 skipped"
    />
  </div>
</DemoSection>

<DemoSection
  title="Expected slots"
  description="Pending slots are hollow and dashed. The now line marks the slot that is due."
  code={`<StatusStrip cells={beats} variant="slots" nowIndex={26} ariaLabel="Last 30 check-ins" />`}
>
  <div class="wide" data-testid="status-strip-pending">
    <StatusStrip
      cells={beats}
      variant="slots"
      nowIndex={26}
      ariaLabel="Last 30 check-ins"
      startLabel="21:00"
      endLabel="21:58"
    />
  </div>
</DemoSection>

<DemoSection
  title="Interactive"
  description="With onselect each cell is a button. The strip is one Tab stop: arrows, Home and End move between cells, and Enter, Space or a click selects. The app shows its own selection."
  code={`<StatusStrip cells={runs} variant="slots" nowIndex={19} ariaLabel="Last 20 runs"
  onselect={(key, index) => open(key)}>
  {#snippet tooltip(cell, index)}<strong>{cell.label}</strong> …{/snippet}
</StatusStrip>`}
>
  <div class="interactive" data-testid="status-strip-interactive">
    <StatusStrip
      cells={runs}
      variant="slots"
      nowIndex={19}
      ariaLabel="Last 20 runs"
      onselect={(key, index) => (lastSelect = `${key} (index ${index})`)}
    >
      {#snippet tooltip(cell, index)}
        <strong>{cell.label}</strong>
        <span class="tip-meta">#{index + 1} of {runs.length} · {cell.tone}</span>
      {/snippet}
    </StatusStrip>
    <p class="readout">last select: <code data-testid="status-strip-event">{lastSelect}</code></p>
  </div>
</DemoSection>

<DemoSection
  title="Narrow container"
  description="In a 150px box the cells shrink to 1px and the gaps close up, so all 90 days stay visible and inside it."
>
  <div class="narrow" data-testid="status-strip-narrow">
    <StatusStrip
      cells={days}
      variant="bars"
      ariaLabel="Uptime, last 90 days"
      startLabel="90d"
      endLabel="Today"
    />
  </div>
</DemoSection>

<style>
  /* The canvas is a flex row; the strips take its full width. */
  .wide {
    width: 100%;
    min-width: 0;
  }

  .interactive {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .readout {
    margin: 0;
    color: var(--text-secondary);
  }

  .tip-meta {
    display: block;
    color: var(--text-muted);
  }

  .narrow {
    width: 150px;
    max-width: 100%;
  }
</style>
