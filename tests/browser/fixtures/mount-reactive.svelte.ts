import { mount, type Component } from "svelte";

export function mountReactive<Props extends object>(
  component: Component<Props>,
  host: HTMLElement,
  initial: Props,
) {
  const props = $state({ ...initial });
  mount(component, { target: host, props });
  return {
    host,
    /** The live props, for changing a value in place. */
    props,
    update: (next: Partial<Props>) => Object.assign(props, next),
  };
}
