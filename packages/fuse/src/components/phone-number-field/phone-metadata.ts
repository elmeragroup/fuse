import type { MetadataJson } from "libphonenumber-js/core";
import upstreamMetadata from "libphonenumber-js/metadata.min.json";

/**
 * Norway's two format rules as libphonenumber-js 1.13.17 ships them, by pattern and leading
 * digits, with the leading digits § 16 gives each. § 16 of the numbering regulation,
 * nummerforskriften (FOR-2004-02-16-426), as FOR-2019-12-13-1767 wrote it, writes 800 00 000 to
 * 899 99 999 in groups of 3, 2 and 3, and every other 8-digit number, mobiles included, in pairs.
 * Google's libphonenumber metadata 8.13.13 adopted this grouping, and 9.0.44, shipped in
 * libphonenumber-js 1.13.17, moved numbers starting with 4 or 9 to the 3, 2 and 3 rule. The
 * override changes only these two selectors and keeps every other rule and field upstream ships.
 * Drop it once upstream follows § 16 again (#1254).
 */
const SECTION_16_SELECTORS = [
  { pattern: "(\\d{3})(\\d{2})(\\d{3})", upstream: "[489]", section16: "8" },
  { pattern: "(\\d{2})(\\d{2})(\\d{2})(\\d{2})", upstream: "[235-7]", section16: "[2-79]" },
] as const;

/**
 * The metadata layout the override reads: version 4, with a country's formats at index 4, and each
 * format's pattern at index 0 and its leading digits at index 2.
 */
const METADATA_VERSION = 4;
const FORMATS_INDEX = 4;
const PATTERN_INDEX = 0;
const LEADING_DIGITS_INDEX = 2;

/** Whether `rule` is the format rule with `pattern` and the single leading-digits selector `leadingDigits`. */
function isRule(rule: readonly unknown[], pattern: string, leadingDigits: string): boolean {
  if (rule[PATTERN_INDEX] !== pattern) {
    return false;
  }
  const selectors: unknown = rule[LEADING_DIGITS_INDEX];
  return Array.isArray(selectors) && selectors.length === 1 && selectors[0] === leadingDigits;
}

/**
 * `metadata` with Norway's two rules selecting the leading digits § 16 gives them; see
 * `SECTION_16_SELECTORS`. It copies what it changes, so the given document stays as it is.
 * Svalbard shares Norway's calling code and has no formats of its own, so it takes them too. When
 * it cannot find both rules as 1.13.17 ships them, such as after a libphonenumber-js release that a
 * consumer's caret range resolves, it returns `metadata` unchanged.
 */
function withNorwegianFormats(metadata: MetadataJson): MetadataJson {
  const norway: unknown = metadata.version === METADATA_VERSION ? metadata.countries.NO : undefined;
  if (!Array.isArray(norway)) {
    return metadata;
  }
  const fields: readonly unknown[] = norway;
  const upstreamFormats: unknown = fields[FORMATS_INDEX];
  if (!Array.isArray(upstreamFormats) || !upstreamFormats.every(Array.isArray)) {
    return metadata;
  }
  const formats: readonly (readonly unknown[])[] = upstreamFormats;
  const found = SECTION_16_SELECTORS.every(({ pattern, upstream }) =>
    formats.some((rule) => isRule(rule, pattern, upstream))
  );
  if (!found) {
    return metadata;
  }
  const rewritten = formats.map((rule) => {
    const selector = SECTION_16_SELECTORS.find(({ pattern, upstream }) => isRule(rule, pattern, upstream));
    return selector === undefined ? rule : rule.with(LEADING_DIGITS_INDEX, [selector.section16]);
  });
  return {
    ...metadata,
    countries: { ...metadata.countries, NO: fields.with(FORMATS_INDEX, rewritten) },
  };
}

/** The field's default metadata: libphonenumber-js's min metadata with Norway written by § 16. */
export const defaultMetadata: MetadataJson = withNorwegianFormats(upstreamMetadata);
