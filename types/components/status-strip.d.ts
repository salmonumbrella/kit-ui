/** Cell color. The four semantic tones use the theme's `data-kit-tone` map;
 * `muted` is the quiet text color and `empty` is the inset surface (no data). */
export type StatusStripTone = "success" | "warning" | "danger" | "info" | "muted" | "empty";
/** One cell of a StatusStrip, oldest first. */
export interface StatusStripCell {
    /** Unique within the strip. */
    key: string;
    tone: StatusStripTone;
    /** Accessible name of the cell and its default tooltip. */
    label: string;
    /** `bars` only: how full the bar is, 0..1. Missing counts as full. */
    value?: number | undefined;
    /** Expected but not yet due: drawn as a hollow dashed cell. Meant for `slots`. */
    pending?: boolean | undefined;
}
export declare const STATUS_STRIP_DEFAULTS: {
    readonly bars: {
        readonly cellWidth: 6;
        readonly height: 28;
    };
    readonly slots: {
        readonly cellWidth: 10;
        readonly height: 12;
    };
};
/** Bar height in px for `value` in a strip `height` px tall. A missing or
 * non-finite value draws a full bar; any value above zero keeps 1px. */
export declare function stripFill(value: number | undefined, height: number): number;
/** The cell index the now line marks, or null unless `nowIndex` is a whole
 * number inside the strip. */
export declare function nowCell(nowIndex: number | undefined, count: number): number | null;
/** Where focus moves from cell `index` on `key`: one cell left or right,
 * or to either end, stopping at the ends. Null for any other key. */
export declare function statusStripKeyTarget(key: string, index: number, count: number): number | null;
