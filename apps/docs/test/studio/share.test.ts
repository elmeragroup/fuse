import * as Schema from "effect/Schema";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { Catalog } from "@elmeragroup/docs-catalog";

import type { StudioDocument } from "../../src/studio/lib/edits";
import { decodeShare, encodeShare, isShareFragment } from "../../src/studio/lib/share-codec";
import { MAX_SHARE_LENGTH, MAX_VALUE_LENGTH } from "../../src/studio/lib/size-policy";
import { STUDIO_TOKEN_NAMES, TOKEN_TABLE, isLightOnly } from "../../src/studio/lib/tokens";

const EDITED: StudioDocument = {
  theme: { identity: "branded", brand: "elma", segment: "private" },
  overrides: { light: { primary: "#ff0000" }, dark: {}, shared: { radius: "1rem" } },
};

/** base64url, unpadded, of a compact JSON payload written out by hand. */
function payload(json: string): string {
  return Buffer.from(json, "utf8").toString("base64url");
}

/** The share text of a document the encoder accepts. */
function shareText(document: StudioDocument): string {
  const encoded = encodeShare(document);
  if (!encoded.ok) {
    throw new Error(`the encoder refused the document: ${encoded.reason}`);
  }
  return encoded.text;
}

/** A light payload holding one edit, for the decoder's per-kind checks. */
function lightEdit(name: string, css: string): string {
  return `1.${payload(JSON.stringify({ t: "branded-elma-private", l: { [name]: css } }))}`;
}

/** A shared payload holding one edit of a light-only token. */
function sharedEdit(name: string, css: string): string {
  return `1.${payload(JSON.stringify({ t: "branded-elma-private", s: { [name]: css } }))}`;
}

/**
 * Every scheme-dependent color token edited in both schemes to a long oklch() literal: a session
 * a visitor can build with the knobs, whose share text is longer than the limit.
 */
const TOO_LARGE: StudioDocument = (() => {
  const long = "oklch(0.1234567 0.1234567 123.4567891)";
  const colors = STUDIO_TOKEN_NAMES.filter(
    (name) => TOKEN_TABLE[name].kind === "color" && !isLightOnly(name)
  );
  const group = Object.fromEntries(colors.map((name) => [name, long]));
  return { theme: EDITED.theme, overrides: { light: group, dark: group, shared: {} } };
})();

describe("encodeShare", () => {
  it("writes the version, then the compact payload as unpadded base64url", () => {
    // The base64url of {"t":"branded-elma-private","l":{"primary":"#ff0000"},"s":{"radius":"1rem"}},
    // produced with `base64 | tr '+/' '-_' | tr -d '='`. Empty override groups are left out.
    expect(shareText(EDITED)).toBe(
      "1.eyJ0IjoiYnJhbmRlZC1lbG1hLXByaXZhdGUiLCJsIjp7InByaW1hcnkiOiIjZmYwMDAwIn0sInMiOnsicmFkaXVzIjoiMXJlbSJ9fQ"
    );
  });

  it("carries non-ASCII text in a value as UTF-8", () => {
    const document: StudioDocument = {
      theme: { identity: "neutral", brand: "fkas", segment: "private" },
      overrides: { light: {}, dark: { "font-sans": '"Søk", serif' }, shared: {} },
    };
    // {"t":"neutral-fkas-private","d":{"font-sans":"\"Søk\", serif"}}, ø as the bytes C3 B8.
    expect(shareText(document)).toBe(
      "1.eyJ0IjoibmV1dHJhbC1ma2FzLXByaXZhdGUiLCJkIjp7ImZvbnQtc2FucyI6IlwiU8O4a1wiLCBzZXJpZiJ9fQ"
    );
    expect(decodeShare(shareText(document))).toEqual(document);
  });

  it("refuses a session whose share text would be longer than the decoder reads", () => {
    expect(encodeShare(TOO_LARGE)).toEqual({ ok: false, reason: "too-large" });
  });

  it("refuses a value the decoder would reject, rather than writing it", () => {
    const long: StudioDocument = {
      ...EDITED,
      overrides: { light: {}, dark: {}, shared: { "font-heading": `a${", b".repeat(MAX_VALUE_LENGTH)}` } },
    };
    expect(encodeShare(long)).toEqual({ ok: false, reason: "invalid" });
    const garbage: StudioDocument = {
      ...EDITED,
      overrides: { light: { primary: "garbage" }, dark: {}, shared: {} },
    };
    expect(encodeShare(garbage)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("decodeShare", () => {
  it("round-trips a document", () => {
    expect(decodeShare(shareText(EDITED))).toEqual(EDITED);
  });

  it.each([
    [
      "external-",
      // {"t":"external-fkas-private","l":{"primary":"#ff0000"}}, written by hand before the rename.
      "1.eyJ0IjoiZXh0ZXJuYWwtZmthcy1wcml2YXRlIiwibCI6eyJwcmltYXJ5IjoiI2ZmMDAwMCJ9fQ",
      { identity: "branded", brand: "fkas", segment: "private" },
    ],
    [
      "internal-",
      `1.${payload('{"t":"internal-fkas-private","l":{"primary":"#ff0000"}}')}`,
      { identity: "neutral", brand: "fkas", segment: "private" },
    ],
  ] as const)("reads an %s slug from before the identity rename with its edits", (_prefix, text, theme) => {
    expect(decodeShare(text)).toEqual({
      theme,
      overrides: { light: { primary: "#ff0000" }, dark: {}, shared: {} },
    });
  });

  it.each([
    { "paragraph-leading-sm": "1rem", "paragraph-leading-base": "1.5rem", "paragraph-leading-lg": "28px" },
    { "heading-1-leading": "var(--paragraph-leading-base)" },
    // Restoring radius-field's default var(--radius) alone would create a cycle.
    { "radius-field": "var(--paragraph-leading-base)", radius: "var(--radius-field)" },
    { radius: "var(--radius-field)", "radius-field": "var(--paragraph-leading-base)" },
  ])("keeps unrelated v1 edits when dropping retired paragraph lengths or aliases %o", (legacy) => {
    const json = JSON.stringify({
      t: "branded-elma-private",
      l: { primary: "#ff0000" },
      s: { "heading-1-size": "3rem", ...legacy },
    });
    expect(decodeShare(`1.${payload(json)}`)).toEqual({
      theme: EDITED.theme,
      overrides: { light: { primary: "#ff0000" }, dark: {}, shared: { "heading-1-size": "3rem" } },
    });
  });

  it("reads a document with no edits", () => {
    const empty: StudioDocument = { ...EDITED, overrides: { light: {}, dark: {}, shared: {} } };
    expect(decodeShare(shareText(empty))).toEqual(empty);
  });

  it.each([
    ["an empty string", ""],
    ["garbage", "not a share link"],
    ["a payload that is not base64url", "1.%%%"],
    ["a payload that is not JSON", `1.${payload("not json")}`],
    ["a JSON array", `1.${payload("[1,2]")}`],
    ["an old version", `0.${payload('{"t":"branded-elma-private"}')}`],
    ["a future version", `2.${payload('{"t":"branded-elma-private"}')}`],
    ["an illegal theme", `1.${payload('{"t":"branded-elma-company2"}')}`],
    ["a missing theme", `1.${payload('{"l":{"primary":"#ff0000"}}')}`],
    ["a retired length in a scheme group", lightEdit("paragraph-leading-base", "1rem")],
    ["an unknown paragraph length", sharedEdit("paragraph-leading-xl", "1rem")],
    ["a non-dimension alias to a retired length", sharedEdit("font-heading", "var(--paragraph-leading-sm)")],
    ["a control character in a retired alias", sharedEdit("radius", "var(\n--paragraph-leading-sm)")],
    [
      "an independent cycle alongside a retired alias",
      `1.${payload('{"t":"neutral-elma-private","s":{"radius-button":"var(--paragraph-leading-sm)","radius":"var(--radius-field)"}}')}`,
    ],
    ["an unknown token", `1.${payload('{"t":"branded-elma-private","l":{"brand-new":"#ff0000"}}')}`],
    [
      "a light-only token in a scheme group",
      `1.${payload('{"t":"branded-elma-private","d":{"radius":"1rem"}}')}`,
    ],
    [
      "a scheme token in the shared group",
      `1.${payload('{"t":"branded-elma-private","s":{"primary":"#f00"}}')}`,
    ],
    ["a value that is not a string", `1.${payload('{"t":"branded-elma-private","l":{"primary":1}}')}`],
    [
      "a value that ends the declaration",
      `1.${payload('{"t":"branded-elma-private","l":{"primary":"red;color:blue"}}')}`,
    ],
    ["a value that opens a block", `1.${payload('{"t":"branded-elma-private","l":{"primary":"red}a{"}}')}`],
    ["an empty value", `1.${payload('{"t":"branded-elma-private","l":{"primary":""}}')}`],
  ])("reads %s as no state", (_label, text) => {
    expect(decodeShare(text)).toBeUndefined();
  });

  // The decoder's per-value check is `parseTokenValue`'s, whose own suite holds each refusal and
  // each accepted form. These rows prove the wiring: a refused value in a scheme group and in the
  // shared group, and the cycle check against the base theme, for an alias and for a formula.
  it.each([
    ["a color that is not a CSS color", lightEdit("primary", "garbage")],
    // Every theme declares destructive: var(--error), so this edit closes a cycle.
    ["an alias that closes a cycle through the base theme", lightEdit("error", "var(--destructive)")],
    ["a radius step other than 0px or 2px", sharedEdit("radius-step", "1px")],
    // Every theme declares secondary-hover from --secondary, so this formula closes a cycle.
    [
      "a color formula that closes a cycle",
      lightEdit("secondary", "color-mix(in oklch, var(--secondary-hover), #ffffff)"),
    ],
  ])("reads %s as no state", (_label, text) => {
    expect(decodeShare(text)).toBeUndefined();
  });

  it.each([
    ["a hex color", lightEdit("primary", "#ff0000")],
    ["a lab() color, the studio's canonical form", lightEdit("primary", "lab(54.29 80.8198 69.8997)")],
    ["an alias to a font family token", sharedEdit("font-heading", "var(--font-sans)")],
  ])("reads %s", (_label, text) => {
    expect(decodeShare(text)).toBeDefined();
  });

  it("reads a hash longer than the limit as no state, before decoding it", () => {
    const padded = `1.${payload(`{"t":"branded-elma-private","l":{"primary":"#ff0000"},"x":"${"a".repeat(MAX_SHARE_LENGTH)}"}`)}`;
    expect(padded.length).toBeGreaterThan(MAX_SHARE_LENGTH);
    expect(decodeShare(padded)).toBeUndefined();
  });
});

// Unit under test: how the studio tells its share text from a section anchor in the URL fragment.
// Oracles: the encoder's own output, share text the decoder refuses, and every section id in the
// generated catalog, which is every fragment a docs search hit can carry.
describe("isShareFragment", () => {
  it.each([
    ["share text the encoder wrote", shareText(EDITED)],
    ["a damaged payload", "1.%%%"],
    ["a future version", `2.${payload('{"t":"branded-elma-private"}')}`],
  ])("reads %s as share text, so the studio warns when it cannot restore it", (_label, text) => {
    expect(isShareFragment(text)).toBe(true);
  });

  it.each([
    ["a section anchor", "overview"],
    ["a version and a dot with no payload", "1."],
    ["a dotted word", "v1.abc"],
  ])("reads %s as no share text, so the studio opens without a warning", (_label, text) => {
    expect(isShareFragment(text)).toBe(false);
  });

  it("reads no section id of a studio page in the docs catalog as share text", () => {
    const catalog = Schema.decodeSync(Schema.fromJsonString(Catalog))(
      readFileSync(join(import.meta.dirname, "..", "..", "src", "generated", "catalog.json"), "utf8")
    );
    // Only a studio page reads its fragment as edits, so a dotted heading id elsewhere is fine.
    const ids = catalog.documents
      .filter((document) => document.href === "/studio" || document.href.startsWith("/studio/"))
      .flatMap((document) => document.sections.map((section) => section.id));
    expect(ids).toContain("overview");
    expect(ids.filter(isShareFragment)).toEqual([]);
  });
});
