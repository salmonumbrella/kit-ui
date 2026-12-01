import { describe, expect, test } from "bun:test";
import {
  STATUS_STRIP_DEFAULTS,
  nowCell,
  statusStripKeyTarget,
  stripFill,
} from "../../src/lib/components/status-strip.js";

describe("STATUS_STRIP_DEFAULTS", () => {
  test("bars are thin and tall, slots are small squares", () => {
    expect(STATUS_STRIP_DEFAULTS.bars).toEqual({ cellWidth: 6, height: 28 });
    expect(STATUS_STRIP_DEFAULTS.slots).toEqual({ cellWidth: 10, height: 12 });
  });
});

describe("stripFill", () => {
  test("scales the value to the strip height", () => {
    expect(stripFill(0.5, 28)).toBe(14);
    expect(stripFill(1, 28)).toBe(28);
  });

  test("zero draws nothing", () => {
    expect(stripFill(0, 28)).toBe(0);
  });

  test("any value above zero keeps at least one pixel", () => {
    expect(stripFill(0.004, 28)).toBe(1);
  });

  test("clamps values outside 0..1", () => {
    expect(stripFill(1.5, 28)).toBe(28);
    expect(stripFill(-0.2, 28)).toBe(0);
  });

  test("a missing or non-finite value counts as full", () => {
    expect(stripFill(undefined, 28)).toBe(28);
    expect(stripFill(Number.NaN, 28)).toBe(28);
    expect(stripFill(Number.POSITIVE_INFINITY, 28)).toBe(28);
  });
});

describe("nowCell", () => {
  test("returns an index inside the strip", () => {
    expect(nowCell(0, 5)).toBe(0);
    expect(nowCell(2, 5)).toBe(2);
    expect(nowCell(4, 5)).toBe(4);
  });

  test("ignores indexes outside the strip or not whole", () => {
    expect(nowCell(-1, 5)).toBeNull();
    expect(nowCell(5, 5)).toBeNull();
    expect(nowCell(2.5, 5)).toBeNull();
    expect(nowCell(Number.NaN, 5)).toBeNull();
    expect(nowCell(undefined, 5)).toBeNull();
    expect(nowCell(0, 0)).toBeNull();
  });
});

describe("statusStripKeyTarget", () => {
  test("arrows move one cell and stop at the ends", () => {
    expect(statusStripKeyTarget("ArrowLeft", 2, 5)).toBe(1);
    expect(statusStripKeyTarget("ArrowRight", 2, 5)).toBe(3);
    expect(statusStripKeyTarget("ArrowLeft", 0, 5)).toBe(0);
    expect(statusStripKeyTarget("ArrowRight", 4, 5)).toBe(4);
  });

  test("Home and End jump to the oldest and newest cell", () => {
    expect(statusStripKeyTarget("Home", 2, 5)).toBe(0);
    expect(statusStripKeyTarget("End", 2, 5)).toBe(4);
    expect(statusStripKeyTarget("Home", 0, 5)).toBe(0);
    expect(statusStripKeyTarget("End", 4, 5)).toBe(4);
  });

  test("other keys and empty strips are ignored", () => {
    expect(statusStripKeyTarget("ArrowUp", 2, 5)).toBeNull();
    expect(statusStripKeyTarget("Enter", 2, 5)).toBeNull();
    expect(statusStripKeyTarget("a", 2, 5)).toBeNull();
    expect(statusStripKeyTarget("Home", 0, 0)).toBeNull();
  });
});
