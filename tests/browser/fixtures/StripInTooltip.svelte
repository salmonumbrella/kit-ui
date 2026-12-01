<script lang="ts">
  import StatusStrip from "../../../src/lib/components/StatusStrip.svelte";
  import Tooltip from "../../../src/lib/components/Tooltip.svelte";
  import type { StatusStripCell } from "../../../src/lib/components/status-strip.js";

  let { cells }: { cells: StatusStripCell[] } = $props();
</script>

<!-- A row control with its own tooltip, showing a passive strip. -->
<Tooltip text="Open the service">
  <button type="button" data-testid="row" style="padding: 12px">
    <StatusStrip {cells} variant="slots" ariaLabel="Runs" />
  </button>
</Tooltip>
