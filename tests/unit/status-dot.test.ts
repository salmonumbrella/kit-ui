import { describe, expect, test } from "bun:test";
import { statusDotMode } from "../../src/lib/components/status-dot.js";

describe("status or tone: exactly one", () => {
  test("status only draws a status dot", () => {
    expect(statusDotMode("working", undefined)).toBe("status");
  });

  test("tone only draws a tone dot", () => {
    expect(statusDotMode(undefined, "danger")).toBe("tone");
  });

  test("both throw", () => {
    expect(() => statusDotMode("working", "danger")).toThrow(
      "StatusDot: pass status or tone, not both",
    );
  });

  test("neither throws", () => {
    expect(() => statusDotMode(undefined, undefined)).toThrow("StatusDot: pass status or tone");
  });
});
