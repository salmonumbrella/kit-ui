import type { ChipTone } from "./chip.js";
export type AvatarShape = "circle" | "rounded" | "square";
export type AvatarTone = "hashed" | "neutral";
export interface AvatarRing {
    /** Share of the circle the arc fills, clamped to 0–1. */
    value: number;
    /** The arc takes this Chip tone's color. Defaults to `neutral`. */
    tone?: ChipTone;
    /** What the ring says in words, such as "Due in 5 days". */
    label: string;
}
