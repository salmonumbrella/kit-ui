/** One part of a SegmentedMeter. */
export interface MeterSegment {
    /** Unique among the parts; passed to `onselect`. */
    key: string;
    label: string;
    /** The part's count. A negative or non-finite value counts as 0. */
    value: number;
    tone: "success" | "warning" | "danger" | "muted";
}
