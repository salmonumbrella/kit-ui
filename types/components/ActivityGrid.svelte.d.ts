import type { ActivityGridDay } from "./activity-grid.js";
export type { ActivityGridDay };
import { type WeekStart } from "./date-range.js";
interface Props {
    /** One entry per day, in any order. A day with no entry counts as 0 and is
     * labeled with its date. Entries outside the grid are ignored. */
    days: readonly ActivityGridDay[];
    /** The last day shown, YYYY-MM-DD. */
    end: string;
    /** How many weeks to show, counting the one that holds `end`. */
    weeks?: number;
    weekStart?: WeekStart;
    /** Accessible name of the grid. */
    ariaLabel: string;
}
declare const ActivityGrid: import("svelte").Component<Props, {}, "">;
type ActivityGrid = ReturnType<typeof ActivityGrid>;
export default ActivityGrid;
