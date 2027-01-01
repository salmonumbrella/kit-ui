import type { Component } from "svelte";
export interface BottomNavItem {
    /** Reported by `onselect` and matched against `active`. */
    id: string;
    label: string;
    /** Drawn at 20px above the label; a lucide icon fits. */
    icon: Component<{
        size?: number;
        "aria-hidden"?: "true";
    }>;
}
