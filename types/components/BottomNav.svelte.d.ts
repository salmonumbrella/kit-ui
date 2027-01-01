import type { BottomNavItem } from "./bottom-nav.js";
export type { BottomNavItem };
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
declare const BottomNav: Component<Props, {}, "">;
type BottomNav = ReturnType<typeof BottomNav>;
export default BottomNav;
