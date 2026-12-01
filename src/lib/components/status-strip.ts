// Pure helpers for StatusStrip: bar fill, the now cell, and arrow-key focus
// moves. No DOM and no time: the app decides every cell's tone, label and
// position, oldest first.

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

export const STATUS_STRIP_DEFAULTS = {
  bars: { cellWidth: 6, height: 28 },
  slots: { cellWidth: 10, height: 12 },
} as const;

/** Bar height in px for `value` in a strip `height` px tall. A missing or
 * non-finite value draws a full bar; any value above zero keeps 1px. */
export function stripFill(value: number | undefined, height: number): number {
  if (value === undefined || !Number.isFinite(value)) return height;
  const share = Math.min(Math.max(value, 0), 1);
  if (share === 0) return 0;
  return Math.max(1, share * height);
}

/** The cell index the now line marks, or null unless `nowIndex` is a whole
 * number inside the strip. */
export function nowCell(nowIndex: number | undefined, count: number): number | null {
  if (nowIndex === undefined || !Number.isInteger(nowIndex)) return null;
  return nowIndex >= 0 && nowIndex < count ? nowIndex : null;
}

/** Where focus moves from cell `index` on `key`: one cell left or right,
 * or to either end, stopping at the ends. Null for any other key. */
export function statusStripKeyTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  const last = count - 1;
  switch (key) {
    case "ArrowLeft":
      return Math.max(0, index - 1);
    case "ArrowRight":
      return Math.min(last, index + 1);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}
