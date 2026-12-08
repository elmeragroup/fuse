/**
 * The landing page states how many locales Fuse ships, from core's `SUPPORTED_LOCALES` tuple
 * that `SupportedLocale` derives from. Every component dictionary, in Fuse's source and in core's,
 * ships one row file per supported locale, so the tuple and the row files are two representations
 * that must agree: the locales the landing states are checked against the files.
 */

import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { landingFacts } from "../scripts/lib/landing-facts.ts";
import { librarySources } from "../scripts/lib/paths.ts";

/** The locale row files beside a dictionary's `index.ts`, such as `nb-NO.ts`. */
function localeRowFiles(intlDir: string): string[] {
  return readdirSync(intlDir)
    .filter((file) => file !== "index.ts" && file.endsWith(".ts") && !file.includes(".test."))
    .map((file) => file.replace(/\.ts$/, ""));
}

/** The component dictionaries under one source root: each `components/<name>/intl` with an `index.ts`. */
function dictionariesUnder(root: string): string[] {
  const components = path.join(root, "components");
  return readdirSync(components)
    .map((name) => path.join(components, name, "intl"))
    .filter((dir) => {
      try {
        return readdirSync(dir).includes("index.ts");
      } catch {
        return false;
      }
    });
}

describe("landingFacts", () => {
  // A source root may hold no dictionary of its own, as Fuse's does once core holds them all, so the
  // count that proves the walk found the dictionaries spans both roots.
  it("lists exactly the locales every component dictionary in Fuse's and core's source ships rows for", () => {
    const dictionaries = Object.values(librarySources).flatMap((root) =>
      dictionariesUnder(root).map((dir) => ({ root, dir }))
    );
    expect(dictionaries.length).toBeGreaterThan(0);
    const locales = [...landingFacts({ density: [] }, []).locales].sort();
    for (const { root, dir } of dictionaries) {
      expect(localeRowFiles(dir).sort(), path.relative(root, dir)).toEqual(locales);
    }
  });
});
