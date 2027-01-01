# SegmentedMeter

A total split into named parts: one bar divided in proportion to their values,
and a legend that gives each part's count and name.

```svelte
<script lang="ts">
  import { SegmentedMeter, type MeterSegment } from "@kenn-io/kit-ui";

  const segments: MeterSegment[] = [
    { key: "within", label: "Within cadence", value: 31, tone: "success" },
    { key: "overdue", label: "Overdue", value: 11, tone: "danger" },
  ];
</script>

<SegmentedMeter {segments} ariaLabel="Keeping up" />
```

## Bar and legend

Both keep the order of `segments`. A part at 0 is left out of the bar but stays
in the legend; a negative or non-finite value counts as 0. When every part is 0,
or there are none, the bar is an empty outlined track. A part too small to see
is drawn 2px wide.

`tone` sets a part's color: `success` is green, `warning` amber, `danger` red,
and `muted` a neutral grey, as for "No contact yet".

The legend is plain text. Pass `onselect` to make each item a button that
reports its part's `key`:

```svelte
<SegmentedMeter {segments} ariaLabel="Keeping up" onselect={(key) => filterBy(key)} />
```

## Accessibility

The bar and legend are a group named `ariaLabel`. Screen readers read the bar as
one image named by the parts it draws, such as "31 Within cadence, 11 Overdue".
An empty bar is named `ariaLabel`.

## Props

| Prop        | Type                      | Default  | Notes                           |
| ----------- | ------------------------- | -------- | ------------------------------- |
| `segments`  | `readonly MeterSegment[]` | required | `{ key, label, value, tone }`   |
| `ariaLabel` | `string`                  | required | Accessible name of the group    |
| `onselect`  | `(key: string) => void`   | —        | Makes each legend item a button |
