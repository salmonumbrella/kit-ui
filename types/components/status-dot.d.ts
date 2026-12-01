/** Which StatusDot to draw. A dot takes exactly one of `status` or `tone`;
 * TypeScript rejects both and neither, and this throws for callers it can't
 * reach (plain JS, spread props). */
export declare function statusDotMode(status: unknown, tone: unknown): "status" | "tone";
