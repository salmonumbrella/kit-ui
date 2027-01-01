<script lang="ts">
  import { FileDropZone } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  let received = $state<string[]>([]);
</script>

<DemoSection
  title="Choose or drop a file"
  description="Click, press Enter or Space, or drop a file. A file with another extension goes to onreject. Several at once go to onmultiple."
  code={`<FileDropZone
  accept=".vcf"
  hint="vCard (.vcf) files only"
  onfile={importContacts}
  onreject={(file) => (error = \`\${file.name} is not a vCard file\`)}
  onmultiple={() => (error = "Drop one file at a time")}
/>`}
>
  <div class="zone-host" data-testid="file-drop-zone-basic">
    <FileDropZone
      accept=".vcf"
      hint="vCard (.vcf) files only"
      onfile={(file) => received.push(`Accepted ${file.name}`)}
      onreject={(file) => received.push(`Rejected ${file.name}`)}
      onmultiple={() => received.push("Drop one file at a time")}
    />
    <ul class="received" aria-live="polite">
      {#each received as line, index (index)}
        <li>{line}</li>
      {/each}
    </ul>
  </div>
</DemoSection>

<DemoSection
  title="Disabled"
  description="It opens no picker and takes no file."
  code={`<FileDropZone accept=".csv" hint="CSV (.csv) files only" disabled onfile={importRows} />`}
>
  <div class="zone-host" data-testid="file-drop-zone-disabled">
    <FileDropZone
      accept=".csv"
      hint="CSV (.csv) files only"
      disabled
      onfile={(file) => received.push(`Accepted ${file.name}`)}
    />
  </div>
</DemoSection>

<style>
  .zone-host {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    max-width: 420px;
  }

  .received {
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-wrap: anywhere;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }

  .received:empty {
    display: none;
  }
</style>
