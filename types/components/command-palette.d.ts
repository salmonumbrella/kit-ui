import type { Component } from "svelte";
import type { ShortcutItem } from "./shortcut-sheet.js";
export interface PaletteAvatar {
    name: string;
    /** Stable key the initials' color derives from. Defaults to `name`. */
    colorKey?: string;
    src?: string | null;
}
export interface PaletteCommand {
    id: string;
    label: string;
    /** Group header the command sorts under. */
    section?: string;
    /** Extra match text (synonyms) — searched but not displayed. */
    keywords?: string;
    /** Shortcut combo displayed as a KbdBadge, e.g. "mod+shift+p". */
    combo?: string;
    disabled?: boolean;
    /** Decorative leading icon, rendered at 16px. */
    icon?: Component;
    children?: PaletteLeaf[];
    /** Second line under the label. */
    description?: string;
    /** Leading avatar, rendered at 32px in place of `icon`. */
    avatar?: PaletteAvatar;
    /** Opened with → at the end of the input, or by the row's trailing button.
     * Enter still runs the row itself. A one-character `combo` on an action
     * runs it from the open list. */
    actions?: PaletteLeaf[];
    /** Run without closing the palette. An action goes back from its list to the
     * search first. */
    keepOpen?: boolean;
}
export type PaletteLeaf = Omit<PaletteCommand, "children">;
/** A filter shown as a removable pill before the search text. */
export interface PaletteToken {
    /** Unique among `tokens`. */
    id: string;
    label: string;
}
/** One key hint in the footer. */
export type PaletteHint = Pick<ShortcutItem, "keys" | "label">;
