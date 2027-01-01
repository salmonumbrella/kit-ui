import type { PaletteAvatar, PaletteCommand, PaletteHint, PaletteLeaf, PaletteToken } from "./command-palette.js";
export type { PaletteAvatar, PaletteCommand, PaletteHint, PaletteLeaf, PaletteToken };
import { type Snippet } from "svelte";
interface Props {
    /** Whether the palette is showing (bindable). */
    open?: boolean;
    commands: PaletteCommand[];
    /** Run a leaf command (the palette closes first, unless it has `keepOpen`). */
    onrun: (command: PaletteCommand, query: string) => void;
    /** Search text used on each open. */
    initialQuery?: string;
    /** The live search text (bindable). An actions list filters on its own text,
     * so this stays as it was while actions are listed. */
    query?: string;
    /** Rows the app has already ranked. They come before Recent and commands
     * whatever the query, unfiltered and in this order. */
    results?: PaletteCommand[];
    /** The app is still searching. */
    loading?: boolean;
    /** Shown instead of `emptyLabel` while loading. */
    searchingLabel?: string;
    /** Footer word after →. */
    actionsLabel?: string;
    /** Accessible name of a row's actions button. */
    actionsButtonLabel?: (label: string) => string;
    /** Filters shown as pills before the search text. */
    tokens?: PaletteToken[];
    /** Takes a pill off. Without it the pills cannot be removed. */
    ontokenremove?: (id: string) => void;
    /** Accessible name of a pill's remove button. */
    removeTokenLabel?: (label: string) => string;
    /** Rendered between the search field and the list. */
    toolbar?: Snippet;
    /** Replaces the list while set; the search field is read-only. */
    view?: Snippet;
    /** Called by Escape while `view` is set. Without it Escape goes on to the
     * next layer. */
    onviewclose?: () => void;
    /** Replaces the default footer hints. Called with the highlighted row, your
     * own object (in an actions list, the action), or with none. */
    hints?: (row?: PaletteCommand) => PaletteHint[];
    /** Shown beside the palette while Shift is held, for the highlighted row. */
    peek?: Snippet<[PaletteCommand]>;
    /** Asked before Escape clears typed text; return false to keep it. */
    onbeforeclear?: (query: string) => boolean;
    /** Extra commands following all matches for a non-empty query. */
    fallbacks?: (query: string) => PaletteLeaf[];
    /** Ids shown under `recentLabel` while the query is empty. */
    recentIds?: string[];
    placeholder?: string;
    emptyLabel?: string;
    recentLabel?: string;
    navigateLabel?: string;
    runLabel?: string;
    closeLabel?: string;
    ariaLabel?: string;
    class?: string;
}
declare const CommandPalette: import("svelte").Component<Props, {}, "open" | "query">;
type CommandPalette = ReturnType<typeof CommandPalette>;
export default CommandPalette;
