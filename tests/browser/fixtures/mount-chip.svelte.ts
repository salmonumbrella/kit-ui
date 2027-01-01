import { createRawSnippet, type ComponentProps } from "svelte";
import Chip from "../../../src/lib/components/Chip.svelte";
import { mountReactive } from "./mount-reactive.svelte.js";

type Props = ComponentProps<typeof Chip>;

export function mountChip(
  { label, ...initial }: Omit<Props, "children"> & { label: string },
  host: HTMLElement = document.body.appendChild(document.createElement("div")),
) {
  const children = createRawSnippet(() => ({
    render: () => "<span></span>",
    setup: (element) => {
      element.textContent = label;
    },
  }));
  return mountReactive<Props>(Chip, host, { ...initial, children });
}
