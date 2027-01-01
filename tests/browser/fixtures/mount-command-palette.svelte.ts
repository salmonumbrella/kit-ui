import type { ComponentProps } from "svelte";
import CommandPalette from "../../../src/lib/components/CommandPalette.svelte";
import CommandPaletteSnippets from "./mount-command-palette-snippets.svelte";
import { mountReactive } from "./mount-reactive.svelte.js";

type Props = ComponentProps<typeof CommandPalette>;

function paletteHost(): HTMLElement {
  const host = document.createElement("div");
  host.dataset["testid"] = "mounted-palette";
  document.body.append(host);
  return host;
}

export function mountCommandPalette(initial: Props) {
  return mountReactive(CommandPalette, paletteHost(), initial);
}

// Type-aware lint cannot read the fixture's own props from its .svelte file.
type SnippetsProps = Props & { showView?: boolean };

export function mountCommandPaletteSnippets(initial: SnippetsProps) {
  return mountReactive<SnippetsProps>(CommandPaletteSnippets, paletteHost(), initial);
}
