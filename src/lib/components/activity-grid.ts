/* Types and the date layout for ActivityGrid. */

import { addDays, periodBounds, type WeekStart } from "./date-range.js";

/** One day in an ActivityGrid. */
export interface ActivityGridDay {
  /** YYYY-MM-DD. */
  date: string;
  count: number;
  /** Shown in the tooltip and read by screen readers, so include the date:
   * "Wed, Sep 16: 2 emails, 1 meeting". */
  label: string;
}

/**
 * The dates an ActivityGrid draws: one array of seven per week, oldest first,
 * each starting on `weekStart`. The last week holds `end`, and days after `end`
 * are null.
 */
export function activityGridColumns(
  end: string,
  weeks: number,
  weekStart: WeekStart = "monday",
): (string | null)[][] {
  const start = addDays(periodBounds("week", end, weekStart).from, -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(start, week * 7 + day);
      return date > end ? null : date;
    }),
  );
}
