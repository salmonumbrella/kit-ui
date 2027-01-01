import type { PaletteAvatar, PaletteCommand, PaletteLeaf } from "./command-palette.js";
export type { PaletteAvatar, PaletteCommand, PaletteLeaf };
interface Props {
    /** Whether the palette is showing (bindable). */
    open?: boolean;
    commands: PaletteCommand[];
    /** Run a leaf command (the palette closes first, unless it has `keepOpen`). */
    onrun: (command: PaletteCommand, query: string) => void;
    /** Search text used on each open. */
    initialQuery?: string;
    /** The live search text (bindable). */
    query?: string;
    /** Rows the app has already ranked. They come before command matches for
     * a non-empty query, unfiltered and in this order. */
    results?: PaletteCommand[];
    /** The app is still searching. */
    loading?: boolean;
    /** Shown instead of `emptyLabel` while loading. */
    searchingLabel?: string;
    /** Footer word after →. */
    actionsLabel?: string;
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
