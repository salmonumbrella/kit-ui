<script lang="ts">
  import UploadIcon from "@lucide/svelte/icons/upload";
  import { fileMatchesAccept } from "./file-drop-zone.js";

  interface Props {
    /** Extensions the app takes, such as `.vcf` or `.vcf,.csv`. */
    accept: string;
    /** What the app accepts, in words ("vCard (.vcf) files only"). */
    hint: string;
    disabled?: boolean;
    /** A picked or dropped file whose name matches `accept`. */
    onfile: (file: File) => void;
    /** A picked or dropped file whose name does not match `accept`. */
    onreject?: (file: File) => void;
    /** Several files were dropped at once, and none was taken. */
    onmultiple?: () => void;
    label?: string;
    /** Follows `label` on devices with a precise pointer. */
    dropLabel?: string;
  }

  let {
    accept,
    hint,
    disabled = false,
    onfile,
    onreject = undefined,
    onmultiple = undefined,
    label = "Choose a file",
    dropLabel = "or drop it here",
  }: Props = $props();

  const id = $props.id();
  let input: HTMLInputElement;
  let dragging = $state(false);

  function take(file: File | undefined) {
    if (!file || input.matches(":disabled")) return;
    if (fileMatchesAccept(file.name, accept)) onfile(file);
    else onreject?.(file);
  }

  // Cancelling dragover and drop keeps the browser from opening the file, so
  // a disabled zone cancels them too. Drags of text or links pass through.
  function handleDrag(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    // `:disabled` also covers a disabled fieldset around the zone.
    const off = input.matches(":disabled");
    event.dataTransfer.dropEffect = off ? "none" : "copy";
    dragging = !off;
  }

  function handleDrop(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragging = false;
    const { files } = event.dataTransfer;
    if (files.length <= 1) take(files[0]);
    else if (!input.matches(":disabled")) onmultiple?.();
  }

  function handleChange() {
    const file = input.files?.[0];
    // Empty the input, so that choosing the same file again is a change.
    input.value = "";
    take(file);
  }
</script>

<button
  type="button"
  class={[
    "kit-file-drop-zone",
    "kit-control-states",
    dragging && !disabled && "kit-file-drop-zone--dragging",
  ]}
  {disabled}
  aria-labelledby="{id}-label"
  aria-describedby="{id}-hint"
  onclick={() => input.click()}
  ondragenter={handleDrag}
  ondragover={handleDrag}
  ondragleave={() => (dragging = false)}
  ondrop={handleDrop}
>
  <span class="kit-file-drop-zone__icon">
    <UploadIcon size="20" aria-hidden="true" />
  </span>
  <span class="kit-file-drop-zone__title">
    <span id="{id}-label">{label}</span>
    <span class="kit-file-drop-zone__drop">{dropLabel}</span>
  </span>
  <span class="kit-file-drop-zone__hint" id="{id}-hint">{hint}</span>
</button>
<input bind:this={input} type="file" {accept} {disabled} hidden onchange={handleChange} />

<style>
  .kit-file-drop-zone {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-7) var(--space-6);
    font-family: inherit;
    text-align: center;
    line-height: 1.45;
    cursor: pointer;
    color: var(--text-primary);
    background: var(--bg-raised, var(--bg-inset));
    /* Dashes draw half the line, so the edge takes some ink to stay visible. */
    border: var(--border-width) dashed
      var(--edge-control, color-mix(in srgb, var(--text-muted) 45%, var(--border-default)));
    border-radius: var(--radius-md);
    transition:
      background-color var(--transition-fast) var(--transition-ease, ease),
      border-color var(--transition-fast) var(--transition-ease, ease),
      transform var(--transition-fast) var(--transition-ease, ease);
  }

  /* The edge shows hover where a theme's raised and hover fills match. */
  .kit-file-drop-zone:hover:not(:disabled) {
    background: var(--bg-surface-hover);
    border-color: var(--text-muted);
  }

  /* The solid edge marks the drag without relying on color. */
  .kit-file-drop-zone.kit-file-drop-zone--dragging {
    background: color-mix(in srgb, var(--accent-blue) 9%, var(--bg-surface));
    border-color: var(--accent-blue);
    border-style: solid;
  }

  /* The button is the only drag target, so crossing its text or icon never
   * fires dragleave and the highlight cannot flicker. */
  .kit-file-drop-zone > * {
    pointer-events: none;
  }

  .kit-file-drop-zone__icon {
    display: flex;
    margin-bottom: var(--space-2);
    color: var(--text-muted);
  }

  .kit-file-drop-zone__title,
  .kit-file-drop-zone__hint {
    max-width: 100%;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  .kit-file-drop-zone__title {
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-medium, 500);
  }

  .kit-file-drop-zone__hint {
    font-size: var(--font-size-sm);
    color: var(--text-muted);
  }

  /* Touch screens have no files to drag. */
  @media (hover: none), (pointer: coarse) {
    .kit-file-drop-zone__drop {
      display: none;
    }
  }
</style>
