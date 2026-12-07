import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { iconMarkupCases } from "../../test/icon-markup-cases";

// Unit under test: every published icon, logo, emoji and illustration as React Fuse renders it
// from core's data. Oracle: `test/fixtures/icon-markup-oracle/`, the `renderToStaticMarkup` of the
// same cases captured from the exports before the artwork moved into core, frozen since and kept in
// one file per artwork family and Phosphor case group. The one change is the fix that gives a
// drawing's defs ids of their own in each instance: an id the frozen markup defines, and each
// `url(#…)` to it, now ends with the instance's key, which this drops before comparing.

const directory = new URL("../../test/fixtures/icon-markup-oracle/", import.meta.url);
const oracle = new Map<string, string>();
for (const file of readdirSync(directory)) {
  const parsed: unknown = JSON.parse(readFileSync(new URL(file, directory), "utf8"));
  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(
    parsed instanceof Object ? parsed : {}
  );
  for (const [name, markup] of entries) oracle.set(name, String(markup));
}

/**
 * The markup with the instance key removed from each id the frozen markup defines, where it is
 * defined and where a `url(#…)` refers to it. Any other id or reference is left as rendered.
 */
function withoutInstanceKeys(markup: string, frozen: string): string {
  const ids = [...frozen.matchAll(/\bid="([^"]+)"/gu)].flatMap((match) => match[1] ?? []);
  return markup.replaceAll(/(\bid="|url\(#)([^")]+)/gu, (match, prefix: string, id: string) => {
    const owner = ids.find((frozenId) => id.startsWith(`${frozenId}-`));
    return owner === undefined ? match : `${prefix}${owner}`;
  });
}

describe("icon markup", () => {
  const cases = iconMarkupCases();

  it("covers exactly the oracle's cases", () => {
    expect(cases.map(([name]) => name).toSorted()).toEqual([...oracle.keys()].toSorted());
  });

  it.each(cases)("renders %s as before", (name, element) => {
    const frozen = oracle.get(name) ?? "";
    expect(withoutInstanceKeys(renderToStaticMarkup(element), frozen)).toBe(frozen);
  });
});
