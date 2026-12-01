<script lang="ts">
  import { StatusDot, type StatusDotStatus, type StatusDotTone } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  const statuses: { status: StatusDotStatus; label: string }[] = [
    { status: "working", label: "Working — actively writing" },
    { status: "waiting", label: "Waiting for your input" },
    { status: "idle", label: "Recently active" },
    { status: "stale", label: "Stale" },
    { status: "unclean", label: "Unclean shutdown" },
    { status: "quiet", label: "" },
  ];

  const tones: StatusDotTone[] = ["success", "warning", "danger", "info", "muted"];
</script>

<DemoSection
  title="Session states"
  description="Tiny presence indicator: solid green while working, a speech bubble when the agent is waiting on the user, amber for stale, orange for an unclean ending."
  code={`<StatusDot status="working" label="Working" />
<StatusDot status="waiting" label="Your turn" />
<StatusDot status="stale" />`}
>
  {#each statuses as { status, label } (status)}
    <span class="row">
      <StatusDot {status} {label} />
      <span>{status}</span>
    </span>
  {/each}
</DemoSection>

<DemoSection
  title="Tones"
  description="A bare dot in a theme tone, filled or as a ring, for table cells and lane rails where a Chip's label pill would crowd the row. Tone dots are static."
  code={`<StatusDot tone="success" label="Healthy" />
<StatusDot tone="danger" shape="ring" label="Paused" />
<StatusDot tone="info" />`}
>
  {#each tones as tone (tone)}
    <span class="row">
      <StatusDot {tone} label="{tone} filled" />
      <StatusDot {tone} shape="ring" label="{tone} ring" />
      <span>{tone}</span>
    </span>
  {/each}
  <span class="row" data-testid="status-dot-default-labels">
    {#each tones as tone (tone)}
      <StatusDot {tone} />
    {/each}
    <span>default labels</span>
  </span>
</DemoSection>

<DemoSection title="Sizes" code={`<StatusDot status="working" size={10} />`}>
  <StatusDot status="working" size={6} />
  <StatusDot status="working" size={10} />
  <StatusDot status="working" size={14} />
</DemoSection>

<DemoSection
  title="Optional motion"
  description="Status indicators are static by default. Opt in when motion adds useful emphasis; reduced-motion preferences still disable it."
  code={`<StatusDot status="working" animated />
<StatusDot status="waiting" animated />`}
>
  <span class="row">
    <StatusDot status="working" label="Working with motion" animated />
    <span>working</span>
  </span>
  <span class="row">
    <StatusDot status="waiting" label="Waiting with motion" animated />
    <span>waiting</span>
  </span>
</DemoSection>

<style>
  .row {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-right: 12px;
    color: var(--text-secondary);
  }
</style>
