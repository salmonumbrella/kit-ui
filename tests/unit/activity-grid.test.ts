import { expect, test } from "bun:test";
import { activityGridColumns } from "../../src/lib/components/activity-grid.js";

test("ends on the given day and pads the last week", () => {
  const columns = activityGridColumns("2026-12-03", 12, "monday"); // a Thursday
  expect(columns).toHaveLength(12);
  expect(columns[11]).toEqual([
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    null,
    null,
    null,
  ]);
  expect(columns[0]![0]).toBe("2026-09-14");
});

test("honours a Sunday week start", () => {
  expect(activityGridColumns("2026-12-03", 1, "sunday")[0]).toEqual([
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    null,
    null,
  ]);
});
