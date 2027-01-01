<script module lang="ts">
  import type { AvatarRing, AvatarShape, AvatarTone } from "./avatar.js";

  export type { AvatarRing, AvatarShape, AvatarTone };
</script>

<script lang="ts">
  import { hashColor } from "../utils/color-hash.js";
  import { formatInitials } from "../utils/format.js";

  interface Props {
    /** Name of the person or account: the accessible name and the source of the initials. */
    name: string;
    /** Picture URL. Without one, or when it fails to load, the initials show. */
    src?: string | null | undefined;
    /** Stable key the initials' color derives from, such as a user ID or an
     * email address. Defaults to `name`. */
    colorKey?: string | undefined;
    /** Replaces the initials derived from `name`, such as one letter for a domain. */
    initials?: string | undefined;
    /** `hashed` gives each key its own accent; `neutral` is a plain grey tile. */
    tone?: AvatarTone;
    /** Width and height in pixels. */
    size?: number;
    /** `circle` for people; `rounded` and `square` tell organizations or domains apart. */
    shape?: AvatarShape;
    /** Hides the avatar from assistive technology when the name is already
     * written beside it. */
    decorative?: boolean;
    /** A progress arc around the picture, clockwise from the top. `label` joins
     * the accessible name and is the tooltip. A ringed avatar is always a
     * circle, whatever its `shape`, so the picture never covers the ring. */
    ring?: AvatarRing | undefined;
    class?: string;
  }

  let {
    name,
    src = undefined,
    colorKey = undefined,
    initials = undefined,
    tone = "hashed",
    size = 24,
    shape = "circle",
    decorative = false,
    ring = undefined,
    class: className = "",
  }: Props = $props();

  // The URL that failed, not a flag, so a new src gets a fresh attempt.
  let failedSrc = $state<string | null>(null);

  const showImage = $derived(src != null && src !== "" && src !== failedSrc);
  const glyph = $derived(initials ?? formatInitials(name));
  const color = $derived(tone === "hashed" ? hashColor(colorKey ?? name) : undefined);
  const ringStroke = $derived(Math.max(2, Math.round(size / 28)));
  // Negatives and NaN, as from 0 / 0, give an empty arc; 1 and above, a full ring.
  const ringShare = $derived(ring && ring.value > 0 ? ring.value : 0);
</script>

<span
  class={[
    "kit-avatar",
    `kit-avatar--${shape}`,
    `kit-avatar--${tone}`,
    ring && "kit-avatar--ring",
    className,
  ]}
  style:--kit-avatar-size="{size}px"
  style:--kit-avatar-color={color}
  style:--kit-avatar-inset={ring ? `${Math.min(ringStroke + 2, size / 2)}px` : undefined}
  role={decorative ? undefined : "img"}
  aria-label={decorative ? undefined : ring ? `${name}, ${ring.label}` : name}
  aria-hidden={decorative ? "true" : undefined}
  title={decorative ? undefined : ring?.label}
>
  {#if showImage}
    <img
      class="kit-avatar__image"
      src={src!}
      alt=""
      loading="lazy"
      decoding="async"
      onerror={() => (failedSrc = src ?? null)}
    />
  {:else}
    <span class="kit-avatar__initials" aria-hidden="true">{glyph}</span>
  {/if}
  {#if ring}
    <svg
      class={["kit-avatar__ring", `kit-avatar__ring--${ring.tone ?? "neutral"}`]}
      viewBox="0 0 {size} {size}"
      fill="none"
      stroke-width={ringStroke}
      aria-hidden="true"
    >
      <circle
        class="kit-avatar__ring-track"
        cx={size / 2}
        cy={size / 2}
        r={(size - ringStroke) / 2}
      />
      <!-- A circle's path starts at 3 o'clock; the turn moves that to 12. A
           full ring drops the dash, whose two ends would leave a seam. -->
      <circle
        class="kit-avatar__ring-arc"
        cx={size / 2}
        cy={size / 2}
        r={(size - ringStroke) / 2}
        transform="rotate(-90 {size / 2} {size / 2})"
        pathLength="1"
        stroke-dasharray={ringShare < 1 ? `${ringShare} 1` : "none"}
      />
    </svg>
  {/if}
</span>

<style>
  .kit-avatar {
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--kit-avatar-size);
    height: var(--kit-avatar-size);
    overflow: hidden;
    border-radius: 50%;
    background: var(--bg-inset);
    color: var(--text-secondary);
    font-family: inherit;
    /* The initials scale with the box, which is sized in pixels. */
    font-size: calc(var(--kit-avatar-size) * 0.4);
    font-weight: var(--font-weight-semibold, 600);
    line-height: 1;
    letter-spacing: 0.02em;
    vertical-align: middle;
    user-select: none;
  }

  /* A light tint of the key's accent with the initials in a deeper shade of
   * it. Mixing toward the page surface and the primary ink keeps both legible
   * in light and dark without a per-theme rule. */
  .kit-avatar--hashed {
    background: color-mix(in srgb, var(--kit-avatar-color) 18%, var(--bg-surface));
    color: color-mix(in srgb, var(--kit-avatar-color) 55%, var(--text-primary));
  }

  .kit-avatar--rounded {
    border-radius: 27%;
  }

  .kit-avatar--square {
    border-radius: 12%;
  }

  .kit-avatar__image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .kit-avatar__initials {
    white-space: nowrap;
  }

  /* The padding holds the ring and its gap. Clipping the background to the
   * content box leaves the picture's tile as a smaller centered circle. */
  .kit-avatar--ring {
    position: relative;
    padding: var(--kit-avatar-inset);
    border-radius: 50%;
    background-clip: content-box;
    font-size: calc((var(--kit-avatar-size) - 2 * var(--kit-avatar-inset)) * 0.4);
  }

  .kit-avatar--ring .kit-avatar__image {
    border-radius: 50%;
  }

  /* A container's icon styles, such as Chip's, must not move the ring. */
  .kit-avatar > .kit-avatar__ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    transform: none;
  }

  .kit-avatar__ring-track {
    stroke: currentColor;
    opacity: 0.2;
  }

  /* The arc takes each Chip tone's ink. */
  .kit-avatar__ring--neutral {
    color: var(--text-secondary);
  }

  .kit-avatar__ring--success {
    color: color-mix(in srgb, var(--accent-green) 65%, var(--text-primary));
  }

  .kit-avatar__ring--danger {
    color: color-mix(in srgb, var(--accent-red) 65%, var(--text-primary));
  }

  .kit-avatar__ring--warning {
    color: color-mix(in srgb, var(--accent-amber) 65%, var(--text-primary));
  }

  .kit-avatar__ring--merged {
    color: color-mix(in srgb, var(--accent-purple) 65%, var(--text-primary));
  }

  .kit-avatar__ring--info {
    color: color-mix(in srgb, var(--accent-blue) 65%, var(--text-primary));
  }

  .kit-avatar__ring--muted {
    color: color-mix(in srgb, var(--text-muted) 75%, var(--bg-inset));
  }

  .kit-avatar__ring--canceled {
    color: var(--text-muted);
  }

  .kit-avatar__ring--workspace {
    color: color-mix(in srgb, var(--accent-teal, var(--accent-green)) 65%, var(--text-primary));
  }

  .kit-avatar__ring-arc {
    stroke: currentColor;
  }
</style>
