# StatusStrip

A row of small status cells, oldest on the left in any page direction: one
bar per day, or one square per run or expected check-in. The app passes the
cells and picks every tone; the strip draws, labels and wires them.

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
  cell that way on screen, Home and End jump to the ends; none of them
  select. Enter, Space or a click calls `onselect(key, index)` once. The
  tooltip shows on hover and focus. With no cells it is the image below.
- When new `cells` move the focused cell, it keeps focus; when they remove
  it, focus moves to the cell now at its place (or the newest), so keyboard
  users keep their place through a refresh. Focus the app has moved
  elsewhere is left alone.
- A strip without `onselect` is one image named `ariaLabel` plus `summary`
  ("Last 20 runs: 18 passed, 2 failed") and adds no Tab stop. Its per-cell
  tooltips show on hover and, on a touch screen, on a tap; tapping elsewhere
  hides them. Inside a link, button, or interactive widget row (tab, menu item,
  option, switch, checkbox, radio, or tree item), a
  press belongs to that control: it hides the tooltip, and a tap shows
  none. A focusable box such as a scroll region or tab panel is not a
  control. Pass `onselect` when keyboard users need to reach single cells.
  The tap relies on the browser's emulated hover after a tap, as Chromium
  sends it; iOS Safari may keep a bubble open until the next tap (not
  verified on a device).
- The strip does not mark a selected cell; the app shows its own selection,
  for example in a drawer or a highlighted row.
- Nothing animates, so reduced motion needs no special case.

## Right-to-left pages

Time runs left to right in every page, so the cells, the now line and the
start and end captions keep their places, and Left and Right move the way
they point. The captions and tooltips keep the page's text direction, which
the strip reads from the `dir` attribute: a page that sets only the CSS
`direction` gets the right layout but left-to-right caption text.

## Fitting the container

The strip takes the width of its container, up to its full size (every cell
at `cellWidth` plus 2px gaps between cells, none after the last). In a
narrower container cells and gaps give up width evenly: the gaps keep 2px
until the cells are almost that narrow, then both shrink together, down to
1px cells and no gaps. So a strip of `n` cells stays inside any box at least
`n` px wide, adds no scrolling to it, and keeps every cell visible and
clickable. The browser tests measure this for 90 bars in 360, 240, 150 and
90px boxes, 90 pending slots in 280px, 20 slots in exactly their 238px and a
strip flush to the page edge. Below `n` px the cells keep 1px and the strip
overflows. The now line is never wider than its cell.

A box that takes its width from its content, such as an auto-width flex item
or an auto-layout table cell, gets the strip's full size when there is room
(20 slots: 238px) and needs no width of its own. In a row too narrow for that,
such a box can still shrink to 1px per cell, and the strip shrinks with it.
Choose a count and `cellWidth` that suit the space: 90 bars keep 2px gaps
down to 448px, and 20 slots keep full size in 238px.
