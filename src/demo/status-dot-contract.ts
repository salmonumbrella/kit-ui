// Type-level contract for StatusDot, checked by `bun run check`: a dot takes
// exactly one of `status` or `tone`; `shape` belongs to tone mode only.
import type { ComponentProps } from "svelte";
import type { StatusDot } from "../lib/index.js";

type Props = ComponentProps<typeof StatusDot>;

export const statusOnly = { status: "working" } satisfies Props;
export const statusAnimated = {
  status: "waiting",
  animated: true,
  label: "Your turn",
} satisfies Props;
export const toneOnly = { tone: "success" } satisfies Props;
export const toneRing = { tone: "muted", shape: "ring", size: 8, label: "Paused" } satisfies Props;

// @ts-expect-error status and tone are exclusive
export const both: Props = { status: "working", tone: "danger" };
// @ts-expect-error one of status or tone is required
export const neither: Props = {};
// @ts-expect-error shape belongs to tone mode
export const statusRing: Props = { status: "working", shape: "ring" };
// @ts-expect-error animated belongs to status mode
export const toneAnimated: Props = { tone: "info", animated: true };
// @ts-expect-error orange is not a StatusDot tone
export const orange: Props = { tone: "orange" };
// @ts-expect-error merged is not a StatusDot tone
export const merged: Props = { tone: "merged" };
