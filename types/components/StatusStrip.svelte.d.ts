import type { Snippet } from "svelte";
import { type StatusStripCell } from "./status-strip.js";
interface Props {
    /** Cells oldest first. Keys must be unique. */
    cells: readonly StatusStripCell[];
    /** `bars`: thin full-height bars that fill to `value` (one per day).
     * `slots`: small uniform squares (one per expected occurrence). */
    variant?: "bars" | "slots";
    /** Index of the cell the "now" line marks. */
    nowIndex?: number | undefined;
    /** Widest a cell gets in px; cells shrink to fit a narrower container. */
    cellWidth?: number | undefined;
    /** Strip height in px. */
    height?: number | undefined;
    /** Muted caption under the left end, such as "90 days ago". */
    startLabel?: string | undefined;
    /** Muted caption under the right end, such as "Today". */
    endLabel?: string | undefined;
    /** Centered caption, also appended to the accessible name. */
    summary?: string | undefined;
    /** Rich tooltip per cell; without it the tooltip shows `cell.label`. */
    tooltip?: Snippet<[StatusStripCell, number]> | undefined;
    /** Makes the cells buttons the keyboard can reach. The app shows its
     * own selection. */
    onselect?: ((key: string, index: number) => void) | undefined;
    /** Accessible name of the strip, such as "Last 20 runs". */
    ariaLabel: string;
    class?: string;
}
declare const StatusStrip: import("svelte").Component<Props, {}, "">;
type StatusStrip = ReturnType<typeof StatusStrip>;
export default StatusStrip;
