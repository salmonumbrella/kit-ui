# StatusDot

Tiny presence/status indicator for session lists and tables. Extracted from
agentsview and decoupled from its session store — you pass the computed status.

- `working` — solid green dot
- `waiting` — Waiting Gold speech bubble ("your turn")
- `idle` — smaller muted-green dot (recently active)
- `stale` — amber
- `unclean` — orange (`--accent-orange`): a warning, not a failure
- `quiet` — invisible placeholder (keeps row alignment)

```svelte
<script lang="ts">
  import { StatusDot, type StatusDotStatus } from "@kenn-io/kit-ui";
</script>

<StatusDot status="working" label="Agent is writing" />
<StatusDot status="waiting" label="Waiting for your input" />
<StatusDot status="working" label="Agent is writing" animated />
<StatusDot status="stale" size={8} />
```

## Tone

Pass `tone` instead of `status` for a bare dot in one of the theme's tones,
with no label pill around it: a health column in a table, or a lane rail.
`shape="ring"` draws a hollow ring on the same footprint as the filled dot.

| `tone`    | Colour           |
| --------- | ---------------- |
| `success` | `--accent-green` |
| `warning` | `--accent-amber` |
| `danger`  | `--accent-red`   |
| `info`    | `--accent-blue`  |
| `muted`   | `--text-muted`   |

```svelte
<StatusDot tone="success" label="Healthy" />
<StatusDot tone="danger" shape="ring" label="Paused" />
```

A dot takes exactly one of `status` or `tone`. TypeScript rejects both and
neither. For callers the types can't reach (plain JS, spread props), the
component throws when both or neither is set; `null` and `undefined` count as
unset. That is the only runtime check: values aren't validated, and an
unsupported `tone` or `shape` has no defined appearance. Use only the values
listed above. `shape` on a status dot and `animated` on a tone dot are ignored.
Tone dots are static; `animated` is status-only. When the state needs a visible
word beside it, use `Chip dot` instead.

The ring's edge is a fixed 1.5px border inside the dot's `size`, so the hollow
centre shrinks as `size` gets smaller and a very small ring can read as a
filled dot. `size` isn't clamped in either mode.

## Props

| Prop       | Type                                                                  | Default     | Notes                                                    |
| ---------- | --------------------------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `status`   | `"working" \| "waiting" \| "idle" \| "stale" \| "unclean" \| "quiet"` | —           | Required unless `tone` is set; exclusive with `tone`     |
| `tone`     | `"success" \| "warning" \| "danger" \| "info" \| "muted"`             | —           | Required unless `status` is set; exclusive with `status` |
| `shape`    | `"filled" \| "ring"`                                                  | `"filled"`  | Tone mode only                                           |
| `label`    | `string`                                                              | status/tone | Tooltip + aria-label                                     |
| `size`     | `number`                                                              | `6`         | Dot diameter in px (the waiting bubble is fixed 10px)    |
| `animated` | `boolean`                                                             | `false`     | Status mode only: motion for `working` and `waiting`     |

The waiting bubble color comes from `--status-waiting`. Optional motion respects
the user's reduced-motion preference.
