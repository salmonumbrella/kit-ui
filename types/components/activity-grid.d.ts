import { type WeekStart } from "./date-range.js";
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
export declare function activityGridColumns(end: string, weeks: number, weekStart?: WeekStart): (string | null)[][];
