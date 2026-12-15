import { brandAllowsSegment, BRANDS, parseThemeAxes } from "./theme-input";
import type {
  BrandCode,
  ThemeAxes,
  ThemeAxisName,
  ThemeInput,
  ThemeSegment,
  UntypedAxisValue,
} from "./theme-input";

type LooseThemeAxes = { readonly [N in ThemeAxisName]?: UntypedAxisValue };

export function isThemeDevelopment(): boolean {
  return process.env.NODE_ENV !== "production";
}

function pinnedSegmentError(brand: BrandCode, segment: ThemeSegment): Error {
  return new Error(`Invalid theme: ${brand} is pinned to ${segment}.`);
}

function pinnedSegmentWarning(brand: BrandCode, segment: ThemeSegment): string {
  return `Invalid theme: ${brand} is pinned to ${segment}. Coercing segment to "${segment}".`;
}

type ParsedThemeAxes = ({ ok: true } & ThemeAxes) | { ok: false; reason: "not-object" | "unknown-axes" };

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- untyped CMS or environment input is parsed here, before the pin check and diagnostics
function parseThemeObject(input: unknown): ParsedThemeAxes {
  if (input === null || Array.isArray(input) || Object(input) !== input) {
    return { ok: false, reason: "not-object" };
  }

  // SAFETY: input is a non-null object; missing or non-literal axes are rejected below.
  const axes = input as LooseThemeAxes;
  const parsed = parseThemeAxes((axis) => axes[axis.name]);
  return parsed === null ? { ok: false, reason: "unknown-axes" } : { ok: true, ...parsed };
}

function resolvePinnedSegment(brand: BrandCode, segment: ThemeSegment): ThemeSegment {
  // The entries of `BRANDS[brand].segments` are unique, so the result differs from `segment` exactly
  // when the brand pins another segment.
  return brandAllowsSegment(brand, segment) ? segment : BRANDS[brand].segments[0];
}

/**
 * Parses a theme from untrusted input, such as a CMS field or parsed JSON, without throwing or
 * warning. A segment that a pinned brand does not span becomes the brand's pinned segment, so
 * `"fkab"` with `"private"` comes back with `"company"`.
 *
 * @param input - The untrusted value.
 * @returns A new object with the theme's `identity`, `brand` and `segment`, or `null` when `input`
 *   is not an object or one of the three is unknown or missing.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parses unknown input against the pin table, without the environment checks
export function coerceTheme(input: unknown): ThemeInput | null {
  const parsed = parseThemeObject(input);
  if (!parsed.ok) {
    return null;
  }
  // SAFETY: resolvePinnedSegment returns a member of BRANDS[brand].segments, the pin
  // table ThemeInput encodes.
  return {
    identity: parsed.identity,
    brand: parsed.brand,
    segment: resolvePinnedSegment(parsed.brand, parsed.segment),
  } as ThemeInput;
}

/**
 * Validates a theme at runtime and returns it as a new object with its `identity`, `brand` and
 * `segment`.
 *
 * Malformed input throws in every environment. A segment that a pinned brand does not span, such
 * as `"fkab"` with `"private"`, depends on `process.env.NODE_ENV`. When it is not `"production"`,
 * `validateTheme` throws. In production, it calls `console.warn` and returns the theme with the
 * brand's pinned segment. Use `coerceTheme` to get that correction without a throw or a warning.
 *
 * @param input - The theme to validate.
 * @returns The validated theme.
 * @throws When `input` is not an object, or its `identity`, `brand` or `segment` is unknown or
 *   missing. Outside production, also when a pinned brand does not span the segment.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- the theme prop is typed, and this function still validates it at its runtime boundary
export function validateTheme(input: unknown): ThemeInput {
  const parsed = parseThemeObject(input);
  if (!parsed.ok) {
    if (parsed.reason === "not-object") {
      throw new Error("Invalid theme: expected an object with identity, brand, and segment.");
    }
    throw new Error("Invalid theme: unknown or missing identity, brand, or segment.");
  }

  const segment = resolvePinnedSegment(parsed.brand, parsed.segment);
  if (segment !== parsed.segment) {
    if (isThemeDevelopment()) {
      throw pinnedSegmentError(parsed.brand, segment);
    }
    console.warn(pinnedSegmentWarning(parsed.brand, segment));
  }

  // SAFETY: segment came from resolvePinnedSegment over the BRANDS pin table.
  return { identity: parsed.identity, brand: parsed.brand, segment } as ThemeInput;
}
