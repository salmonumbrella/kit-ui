# ActivityGrid

Activity per day as a grid of small squares: one column per week, one row per
weekday, ending on a day you choose. Busier days stand out more.

```svelte
<script lang="ts">
  import { ActivityGrid, type ActivityGridDay } from "@kenn-io/kit-ui";

  const days: ActivityGridDay[] = [
    { date: "2026-09-16", count: 3, label: "Wed, Sep 16: 2 emails, 1 meeting" },
  ];
</script>

<ActivityGrid {days} end="2026-12-03" ariaLabel="Emails and meetings, last 12 weeks" />
```

## Days and shades

Dates are `YYYY-MM-DD` strings. The last column is the week that holds `end`;
its days after `end` are blank. `days` can be in any order, and entries outside
the grid are ignored. A day with no entry counts as 0, and its full date stands
in for the label. A count that is `NaN` or infinite also counts as 0, and the day
keeps its label.

Shades are relative to the busiest day shown: an empty outline for 0, then four
steps, each a quarter of that day's count. Calendar's activity shading has the
same steps in fainter tints. Both use `--accent-green`; to change it, set
`--kit-calendar-activity-color` on an ancestor.

Squares are 14px, or 24px on touch screens, and shrink in a narrow container.
The gaps do not shrink, so choose a number of weeks that fits.

## Labels and keys

Pointing at a day, tapping it or focusing it shows its `label` in a tooltip.
Screen readers read the same label. Enter and Space leave it showing.

Tab enters the grid once, at the day last focused, or at `end` if there is none
or it is no longer shown. Left and Right move to the same weekday a week earlier
or later, and Up and Down to the day before or after. An arrow that would leave
the grid does nothing. The oldest week is on the left, on right-to-left pages
too.

## Column layout

`activityGridColumns(end, weeks, weekStart)` returns the dates the grid draws,
for lining up something of your own such as month names: one array of seven per
week, oldest first, with `null` for days after `end`.

## Props

| Prop        | Type                         | Default    | Notes                        |
| ----------- | ---------------------------- | ---------- | ---------------------------- |
| `days`      | `readonly ActivityGridDay[]` | required   | `{ date, count, label }`     |
| `end`       | `string`                     | required   | Last day shown, `YYYY-MM-DD` |
| `weeks`     | `number`                     | `12`       | Number of columns            |
| `weekStart` | `"monday" \| "sunday"`       | `"monday"` | The weekday in the top row   |
| `ariaLabel` | `string`                     | required   | Accessible name of the grid  |
