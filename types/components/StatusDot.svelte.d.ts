import type { ChipTone } from "./Chip.svelte";
export type StatusDotStatus = "working" | "waiting" | "idle" | "stale" | "unclean" | "quiet";
/** Theme tones a bare dot can take: the Chip tones that map to a status
 * colour, without a label pill around them. */
export type StatusDotTone = Extract<ChipTone, "success" | "warning" | "danger" | "info" | "muted">;
export type StatusDotShape = "filled" | "ring";
interface BaseProps {
    /** Accessible label / tooltip; defaults to the status or tone name. */
    label?: string;
    size?: number;
}
type Props = BaseProps & ({
    status: StatusDotStatus;
    tone?: never;
    shape?: never;
    /** Opt into compositor-friendly motion for working and waiting states. */
    animated?: boolean;
} | {
    /** Theme tone for a static dot with no label pill. */
    tone: StatusDotTone;
    /** A filled dot, or a hollow ring with the same footprint. */
    shape?: StatusDotShape;
    status?: never;
    animated?: never;
});
declare const StatusDot: import("svelte").Component<Props, {}, "">;
type StatusDot = ReturnType<typeof StatusDot>;
export default StatusDot;
