import type { MeterSegment } from "./segmented-meter.js";
export type { MeterSegment };
interface Props {
    /** The parts, in bar and legend order. A part at 0 shows only in the
     * legend. */
    segments: readonly MeterSegment[];
    /** Accessible name of the bar and legend together. */
    ariaLabel: string;
    /** Makes each legend item a button that reports its part's `key`. */
    onselect?: ((key: string) => void) | undefined;
}
declare const SegmentedMeter: import("svelte").Component<Props, {}, "">;
type SegmentedMeter = ReturnType<typeof SegmentedMeter>;
export default SegmentedMeter;
