<script lang="ts">
  import { SegmentedMeter, type MeterSegment } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  const keepingUp: MeterSegment[] = [
    { key: "within", label: "Within cadence", value: 31, tone: "success" },
    { key: "overdue", label: "Overdue", value: 11, tone: "danger" },
    { key: "none", label: "No contact yet", value: 0, tone: "muted" },
  ];
  const tones: MeterSegment[] = [
    { key: "within", label: "Within cadence", value: 24, tone: "success" },
    { key: "soon", label: "Due soon", value: 8, tone: "warning" },
    { key: "overdue", label: "Overdue", value: 5, tone: "danger" },
    { key: "none", label: "No contact yet", value: 12, tone: "muted" },
  ];
  const empty = keepingUp.map((segment) => ({ ...segment, value: 0 }));

  let selected = $state("");
</script>

<DemoSection
  title="A total split into named parts"
  description="The bar is divided in proportion to the values, and the legend gives each part's count and name. A part at 0 shows only in the legend. With onselect, each legend item is a button."
  code={`<SegmentedMeter
  segments={[
    { key: "within", label: "Within cadence", value: 31, tone: "success" },
    { key: "overdue", label: "Overdue", value: 11, tone: "danger" },
    { key: "none", label: "No contact yet", value: 0, tone: "muted" },
  ]}
  ariaLabel="Keeping up"
  onselect={(key) => (selected = key)}
/>`}
>
  <div class="frame" data-testid="meter-select">
    <SegmentedMeter
      segments={keepingUp}
      ariaLabel="Keeping up"
      onselect={(key) => (selected = key)}
    />
    <p class="readout">Selected: <code data-testid="meter-selected">{selected}</code></p>
  </div>
</DemoSection>

<DemoSection title="All four tones" description="Without onselect the legend is plain text.">
  <div class="frame" data-testid="meter-tones">
    <SegmentedMeter segments={tones} ariaLabel="Keeping up" />
  </div>
</DemoSection>

<DemoSection
  title="Nothing to split"
  description="When every value is 0 the bar is an empty track."
>
  <div class="frame" data-testid="meter-empty">
    <SegmentedMeter segments={empty} ariaLabel="Keeping up" />
  </div>
</DemoSection>

<style>
  .frame {
    width: 100%;
    max-width: 480px;
  }

  .readout {
    margin: var(--space-4) 0 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }
</style>
