# StatusStrip

A row of small status cells, oldest on the left: one bar per day, or one
square per run or expected check-in. The app passes the cells and picks every
tone; the strip draws, labels and wires them.

Not to be confused with [`StatusBar`](status-bar.md), the fixed bottom bar of
an app window.

- `bars` — thin full-height bars (6×28 px by default). A bar fills from the
  bottom to its `value` (0..1); a missing value is a full bar, and any value
  above zero keeps at least 1px. A `value` of 0 draws no fill but a 1px ring
  in the cell's tone, so a day fully down differs from an `empty` day (no
  data).
- `slots` — small uniform squares (10×12 px by default); `value` is ignored.
- `pending` — expected but not yet due: a hollow cell with a dashed outline.
  Meant for `slots`. The outline is drawn inside the cell, so it never makes
  the cell wider.
- `nowIndex` — draws a vertical line through that cell.

```svelte
<script lang="ts">
  import { StatusStrip, type StatusStripCell } from "@kenn-io/kit-ui";

  const runs: StatusStripCell[] = [
    { key: "r1", tone: "success", label: "Run 1 · passed" },
    { key: "r2", tone: "danger", label: "Run 2 · failed" },
    { key: "r3", tone: "muted", pending: true, label: "Run 3 · not yet due" },
  ];
</script>

<!-- A picture: one labelled image, no Tab stop. -->
<StatusStrip cells={runs} variant="slots" ariaLabel="Last 3 runs" summary="1 passed, 1 failed" />

<!-- Interactive: each cell is a button. -->
<StatusStrip
  cells={runs}
  variant="slots"
  nowIndex={2}
  ariaLabel="Last 3 runs"
  onselect={(key) => open(key)}
>
  {#snippet tooltip(cell, index)}
    <strong>{cell.label}</strong> · #{index + 1}
  {/snippet}
</StatusStrip>
```

## Props

| Prop         | Type                                   | Default      | Notes                                                                 |
| ------------ | -------------------------------------- | ------------ | --------------------------------------------------------------------- |
| `cells`      | `StatusStripCell[]`                    | required     | Oldest first. Keys must be unique                                     |
| `variant`    | `"bars" \| "slots"`                    | `"bars"`     |                                                                       |
| `nowIndex`   | `number`                               | —            | Cell with the now line; ignored unless a whole index inside the strip |
| `cellWidth`  | `number`                               | 6 / 10       | Widest a cell gets in px; cells shrink to fit the container           |
| `height`     | `number`                               | 28 / 12      | Strip height in px                                                    |
| `startLabel` | `string`                               | —            | Muted caption under the left end                                      |
| `endLabel`   | `string`                               | —            | Muted caption under the right end                                     |
| `summary`    | `string`                               | —            | Centered caption, appended to the accessible name                     |
| `tooltip`    | `Snippet<[StatusStripCell, number]>`   | `cell.label` | Rich tooltip per cell                                                 |
| `onselect`   | `(key: string, index: number) => void` | —            | Makes the cells keyboard-reachable buttons                            |
| `ariaLabel`  | `string`                               | required     | Name of the strip, such as "Last 20 runs"                             |
| `class`      | `string`                               | —            |                                                                       |

`StatusStripCell` is `{ key, tone, label, value?, pending? }`, and
`StatusStripTone` is `success | warning | danger | info | muted | empty`. The
first four use the theme's `data-kit-tone` colors, `muted` is the muted text
color, and `empty` (no data) is the inset surface.

## Keyboard and screen readers

- Only strips with `onselect` take keyboard focus. Such a strip is a list of
  buttons, each named by its `label` (a plain tooltip repeats the label on
  screen only, so it is not read twice), and adds one Tab stop: the last focused
  cell, else the `nowIndex` cell, else the newest. Left and Right move one
  cell, Home and End jump to the ends; none of them select. Enter, Space or a
  click calls `onselect(key, index)` once. The tooltip shows on hover and
  focus.
- A strip without `onselect` is one image named `ariaLabel` plus `summary`
  ("Last 20 runs: 18 passed, 2 failed") and adds no Tab stop. Its per-cell
  tooltips show on hover only. Pass `onselect` when keyboard users need to
  reach single cells.
- The strip does not mark a selected cell; the app shows its own selection,
  for example in a drawer or a highlighted row.
- Nothing animates, so reduced motion needs no special case.

## Fitting the container

The strip takes the width of its container, up to its full size (every cell
at `cellWidth` plus 2px gaps). In a narrower container the cells shrink
first, down to 1px; then the gaps shrink, down to none. So a strip of `n`
cells is meant to stay inside any box at least `n` px wide, with every cell
visible and clickable. The browser tests measure this for 90 bars in 240px
and 150px boxes and 90 pending slots in a 280px box. Below `n` px the cells
keep 1px and the strip overflows. The now line is never wider than its cell.

A box that takes its width from its content, such as an auto-width flex item
or an auto-layout table cell, gets the strip's full size when there is room
(20 slots: 238px) and needs no width of its own. In a row too narrow for that,
such a box can still shrink to 1px per cell, and the strip shrinks with it.
Choose a count and `cellWidth` that suit the space: 90 bars keep their gaps
down to 268px, and 20 slots keep full size in 238px.
