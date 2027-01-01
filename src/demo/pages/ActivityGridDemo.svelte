<script lang="ts">
  import { addDays, parseDate } from "../../lib/components/date-range.js";
  import { ActivityGrid, type ActivityGridDay } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  // Made-up days, the same on every load.
  const end = "2026-12-03";
  const words = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

  function day(date: string, emails: number, meetings: number): ActivityGridDay {
    const parts = [
      emails > 0 ? plural(emails, "email") : "",
      meetings > 0 ? plural(meetings, "meeting") : "",
    ].filter(Boolean);
    return {
      date,
      count: emails + meetings,
      label: `${words.format(parseDate(date))}: ${parts.join(", ")}`,
    };
  }

  const days: ActivityGridDay[] = [];
  for (let i = 0; i <= 185; i += 1) {
    const date = addDays("2026-06-01", i);
    const weekday = parseDate(date).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    // Weekends have no entry, so the grid names them by date.
    if (!weekend) days.push(day(date, (i * 5 + 3) % 7, i % 3));
  }
</script>

<DemoSection
  title="Twelve weeks"
  description="One square per day, one column per week. Busier days stand out more. Point at a day, tap it, or Tab into the grid and use the arrow keys to read its label."
  code={`<ActivityGrid {days} end="2026-12-03" ariaLabel="Emails and meetings, last 12 weeks" />`}
>
  <div data-testid="activity-grid-default">
    <ActivityGrid {days} {end} ariaLabel="Emails and meetings, last 12 weeks" />
  </div>
</DemoSection>

<DemoSection
  title="Half a year, weeks from Sunday"
  description="Set weeks for the number of columns and weekStart for the top row. The squares shrink in a narrow container."
  code={`<ActivityGrid {days} end="2026-12-03" weeks={26} weekStart="sunday" ariaLabel="…" />`}
>
  <div data-testid="activity-grid-sunday">
    <ActivityGrid
      {days}
      {end}
      weeks={26}
      weekStart="sunday"
      ariaLabel="Emails and meetings, last 26 weeks"
    />
  </div>
</DemoSection>
