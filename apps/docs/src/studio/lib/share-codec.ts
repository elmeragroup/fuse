import { DENSITIES, parseThemeSlug, themeSlug } from "@elmeragroup/fuse/theme";
import type { Density } from "@elmeragroup/fuse/theme";
import type { DensityMetricName } from "@elmeragroup/fuse/theme-catalog";

import { MAX_METRIC_PX, isMetricName } from "./density-metrics";
import type { DensityOverrides, MetricOverrides } from "./density-metrics";
import type { StudioDocument, StudioOverrides, TokenOverrides } from "./edits";
import { MAX_SHARE_LENGTH } from "./size-policy";
import {
  aliasTarget,
  documentCycles,
  lengthPx,
  parseDeclarationValue,
  parseTokenValue,
} from "./token-values";
import { TOKEN_TABLE, isLightOnly, isTokenName } from "./tokens";

/**
 * The share format's version. A link or autosave in another version reads as no state, so a
 * format change bumps it rather than misreading old data. It stays a whole number, which
 * {@link isShareFragment} reads as the mark of share text in any version.
 */
const SHARE_VERSION = "1";

/**
 * The compact payload: the theme slug, then each non-empty override group, then the metric edits
 * in px per density. A link from before metric edits has no `m` and reads as having none.
 */
type Payload = {
  t: string;
  l?: TokenOverrides;
  d?: TokenOverrides;
  s?: TokenOverrides;
  m?: DensityOverrides;
};

/** The identity prefixes slugs carried before the rename from `variant` to `identity`. */
const LEGACY_IDENTITY_PREFIXES = [
  ["internal-", "neutral-"],
  ["external-", "branded-"],
] as const;

/**
 * Reads share text written before the identity rename: an `internal-` or `external-` slug names
 * the same theme as its `neutral-` or `branded-` successor, so old links and autosaves keep their
 * edits. The public `parseThemeSlug` stays strict; only this decoder accepts the old prefixes.
 */
function currentThemeSlug(slug: string): string {
  for (const [legacy, current] of LEGACY_IDENTITY_PREFIXES) {
    if (slug.startsWith(legacy)) {
      return `${current}${slug.slice(legacy.length)}`;
    }
  }
  return slug;
}

function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCodePoint(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function base64UrlDecode(text: string): string | undefined {
  if (!/^[A-Za-z0-9_-]*$/u.test(text)) {
    return undefined;
  }
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (character) => character.codePointAt(0) ?? 0);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

function nonEmpty(group: TokenOverrides): TokenOverrides | undefined {
  return Object.keys(group).length === 0 ? undefined : group;
}

function nonEmptyDensity(density: DensityOverrides | undefined): DensityOverrides | undefined {
  const groups = DENSITIES.flatMap((name) => {
    const group = density?.[name];
    return group === undefined || Object.keys(group).length === 0 ? [] : [[name, group] as const];
  });
  return groups.length === 0 ? undefined : Object.fromEntries(groups);
}

/**
 * A document's share text, or why there is none: `too-large` when the text would be longer than
 * the decoder reads, `invalid` when the decoder would refuse a value in it.
 */
export type ShareEncoding =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: "too-large" | "invalid" };

/**
 * The document as share text: the version, a dot, then the compact JSON payload as unpadded
 * base64url, which a URL hash and a storage value both carry unescaped. It never returns text
 * {@link decodeShare} would refuse, so a copied link or an autosave always restores.
 */
export function encodeShare(document: StudioDocument): ShareEncoding {
  const { light, dark, shared, density } = document.overrides;
  const payload: Payload = {
    t: themeSlug(document.theme),
    l: nonEmpty(light),
    d: nonEmpty(dark),
    s: nonEmpty(shared),
    m: nonEmptyDensity(density),
  };
  const text = `${SHARE_VERSION}.${base64UrlEncode(JSON.stringify(payload))}`;
  if (text.length > MAX_SHARE_LENGTH) {
    return { ok: false, reason: "too-large" };
  }
  return decodeShare(text) === undefined ? { ok: false, reason: "invalid" } : { ok: true, text };
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters, anti-slop/no-unsafe-dictionary-type -- share-text I/O boundary: this module is the parser for untrusted link and storage text
function isRecord(value: unknown): value is Record<string, unknown> {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- share-text I/O boundary: this module is the parser for untrusted link and storage text
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// v1 stored these dimensions in the shared group before body type moved to density metrics.
const RETIRED_LENGTHS = new Set(["paragraph-leading-sm", "paragraph-leading-base", "paragraph-leading-lg"]);

/** A former paragraph length or a dimension alias that lost its target with those lengths. */
function retiredEdit(name: string, css: string): boolean {
  if (!parseDeclarationValue(css).ok) return false;
  const target = aliasTarget(css);
  if (RETIRED_LENGTHS.has(name)) {
    if (target === undefined) return (lengthPx(css) ?? -1) >= 0;
    return (
      target !== name &&
      (RETIRED_LENGTHS.has(target) || (isTokenName(target) && TOKEN_TABLE[target].kind === "dimension"))
    );
  }
  return (
    target !== undefined &&
    RETIRED_LENGTHS.has(target) &&
    isTokenName(name) &&
    name !== "radius-step" &&
    TOKEN_TABLE[name].kind === "dimension"
  );
}

/** One override group, or `undefined` when any entry is not a legal edit for the group. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- share-text I/O boundary: this module is the parser for untrusted link and storage text
function readGroup(value: unknown, lightOnly: boolean): TokenOverrides | undefined {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    return undefined;
  }
  const group = new Map<string, string>();
  const dropped: string[] = [];
  for (const [name, css] of Object.entries(value)) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- share-text I/O boundary: this module is the parser for untrusted link and storage text
    if (typeof css !== "string") {
      return undefined;
    }
    if (lightOnly && retiredEdit(name, css)) {
      dropped.push(name);
      continue;
    }
    if (!isTokenName(name) || isLightOnly(name) !== lightOnly) {
      return undefined;
    }
    const parsed = parseTokenValue(name, css);
    if (!parsed.ok) {
      return undefined;
    }
    group.set(name, parsed.css);
  }

  // Follow aliases only after validating the whole group. Restoring a dropped target's
  // default can otherwise create a cycle, as when radius points back to radius-field.
  for (let target = dropped.pop(); target !== undefined; target = dropped.pop()) {
    for (const [name, css] of group) {
      if (aliasTarget(css) === target) {
        group.delete(name);
        dropped.push(name);
      }
    }
  }
  return Object.fromEntries(group);
}

function isDensity(name: string): name is Density {
  return DENSITIES.some((density) => density === name);
}

/** One density's metric edits, or `undefined` when any entry is not a px value in the knob's range. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- share-text I/O boundary: this module is the parser for untrusted link and storage text
function readMetrics(value: unknown): MetricOverrides | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const group: Partial<Record<DensityMetricName, number>> = {};
  for (const [name, px] of Object.entries(value)) {
    if (
      !isMetricName(name) ||
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- share-text I/O boundary: this module is the parser for untrusted link and storage text
      typeof px !== "number" ||
      !Number.isFinite(px) ||
      px < 0 ||
      px > MAX_METRIC_PX
    ) {
      return undefined;
    }
    group[name] = px;
  }
  return group;
}

/** The metric edits, `{}` without any, or `undefined` when any density or entry is not legal. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- share-text I/O boundary: this module is the parser for untrusted link and storage text
function readDensity(value: unknown): DensityOverrides | undefined {
  if (value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    return undefined;
  }
  const density: Partial<Record<Density, MetricOverrides>> = {};
  for (const [name, group] of Object.entries(value)) {
    const metrics = readMetrics(group);
    if (!isDensity(name) || metrics === undefined) {
      return undefined;
    }
    density[name] = metrics;
  }
  return density;
}

/**
 * Whether a URL fragment is share text in any version, damaged or not: a whole number, a dot,
 * then a payload of at least one character. A fragment that fails this, such as the section anchor
 * `overview` or a bare `1.`, is a link to a place on the page and holds no edits.
 */
export function isShareFragment(fragment: string): boolean {
  return /^\d+\../su.test(fragment);
}

/**
 * The document in share text, or `undefined` for anything else: garbage, another version, an
 * illegal theme, an unknown token, a value in the wrong group, a value its token does not
 * accept ({@link parseTokenValue}), edits that close an alias cycle in the theme
 * ({@link documentCycles}), or a metric edit outside a knob's range. It never throws, so a
 * corrupt link or autosave cannot break the page.
 */
export function decodeShare(text: string): StudioDocument | undefined {
  if (text.length > MAX_SHARE_LENGTH) {
    return undefined;
  }
  const dot = text.indexOf(".");
  if (dot === -1 || text.slice(0, dot) !== SHARE_VERSION) {
    return undefined;
  }
  const json = base64UrlDecode(text.slice(dot + 1));
  if (json === undefined) {
    return undefined;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    return undefined;
  }
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- share-text I/O boundary: this module is the parser for untrusted link and storage text
  if (!isRecord(payload) || typeof payload.t !== "string") {
    return undefined;
  }
  const theme = parseThemeSlug(currentThemeSlug(payload.t));
  const light = readGroup(payload.l, false);
  const dark = readGroup(payload.d, false);
  const shared = readGroup(payload.s, true);
  const density = readDensity(payload.m);
  if (
    theme === null ||
    light === undefined ||
    dark === undefined ||
    shared === undefined ||
    density === undefined
  ) {
    return undefined;
  }
  const overrides: StudioOverrides =
    Object.keys(density).length === 0 ? { light, dark, shared } : { light, dark, shared, density };
  const document: StudioDocument = { theme, overrides };
  return documentCycles(document).length === 0 ? document : undefined;
}
