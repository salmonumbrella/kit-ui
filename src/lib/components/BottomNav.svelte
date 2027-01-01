<script module lang="ts">
  import type { BottomNavItem } from "./bottom-nav.js";

  export type { BottomNavItem };
</script>

<script lang="ts">
  import type { Component } from "svelte";

  interface Props {
    items: BottomNavItem[];
    /** Id of the current tab, or null when none is current. */
    active: string | null;
    /** Accessible name of the navigation landmark. */
    ariaLabel: string;
    /** Called for every tap, including one on the current tab. */
    onselect: (id: string) => void;
    class?: string;
  }

  let { items, active, ariaLabel, onselect, class: className = "" }: Props = $props();

  type SizedIcon = Component<{ size?: number; "aria-hidden"?: "true" }>;

  // The public type is a plain Component; lucide icons take a size.
  function iconOf(item: BottomNavItem): SizedIcon {
    return item.icon;
  }
</script>

<nav class={["kit-bottom-nav", className]} aria-label={ariaLabel}>
  {#each items as item (item.id)}
    {@const Icon = iconOf(item)}
    <button
      type="button"
      class="kit-bottom-nav__tab kit-control-states"
      aria-current={item.id === active ? "page" : undefined}
      onclick={() => onselect(item.id)}
    >
      <Icon size={20} aria-hidden="true" />
      <span class="kit-bottom-nav__label">{item.label}</span>
    </button>
  {/each}
</nav>

<style>
  /* The last row of the app's full-height column. Its padding clears the home
   * indicator and side cutouts, which needs viewport-fit=cover in the app. */
  .kit-bottom-nav {
    box-sizing: border-box;
    display: flex;
    flex: none;
    width: 100%;
    padding: var(--space-2) max(var(--space-2), env(safe-area-inset-right))
      max(var(--space-2), env(safe-area-inset-bottom))
      max(var(--space-2), env(safe-area-inset-left));
    background: var(--bg-surface);
    border-top: var(--border-width) solid var(--border-default);
  }

  /* No hover style: it sticks after a tap and reads as a second current tab. */
  .kit-bottom-nav__tab {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-width: 0;
    min-height: 48px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-secondary);
    font-family: inherit;
    font-size: var(--font-size-2xs);
    font-weight: var(--font-weight-medium, 500);
    cursor: pointer;
  }

  .kit-bottom-nav__tab[aria-current] {
    background: var(--selected-list-bg, var(--bg-surface-hover));
    color: var(--accent-blue);
  }

  .kit-bottom-nav__tab:focus-visible {
    outline-offset: -2px;
  }

  .kit-bottom-nav__label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Steps aside while a field that opens the on-screen keyboard has focus.
   * The return waits, so a tap that blurs the field still lands where it was
   * aimed, on a Save button just above the bar for one. */
  @media (hover: none), (pointer: coarse) {
    .kit-bottom-nav {
      transition:
        position 0s var(--transition-fast) allow-discrete,
        visibility 0s var(--transition-fast);
    }

    :global(:root:has(:read-write:focus)) .kit-bottom-nav {
      position: fixed;
      visibility: hidden;
      transition: none;
    }
  }

  /* Forced colors drop the wash, so the current tab takes the system's
   * selection colors. */
  @media (forced-colors: active) {
    .kit-bottom-nav__tab[aria-current] {
      forced-color-adjust: none;
      background: SelectedItem;
      color: SelectedItemText;
    }
  }
</style>
