/** Which StatusDot to draw. A dot takes exactly one of `status` or `tone`;
 * TypeScript rejects both and neither, and this throws for callers it can't
 * reach (plain JS, spread props). */
export function statusDotMode(status: unknown, tone: unknown): "status" | "tone" {
  if (status != null && tone != null) {
    throw new Error("StatusDot: pass status or tone, not both");
  }
  if (status != null) return "status";
  if (tone != null) return "tone";
  throw new Error("StatusDot: pass status or tone");
}
