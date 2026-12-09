import * as Schema from "effect/Schema";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

import { Catalog } from "@elmeragroup/docs-catalog";

import { pageRoutes } from "../../docs/src/lib/page-routes.ts";
import { buildLibrary, CALL_BUDGET, HREFS_PER_CALL, readDocs } from "../src/read-doc.ts";

// Unit under test: the room `read_doc` holds back for each href, on the catalog that
// `docs#generate` writes. Oracle: the call budget. A call may repeat an href, and each position
// holds its own reserve, so the worst call is the largest reserve at every position. When that
// fits, every href of any call gets its text or its over-budget answer whole, and `readDocs` never
// cuts a block short.

const catalogFile = join(import.meta.dirname, "..", "..", "docs", "src", "generated", "catalog.json");
const catalog = Schema.decodeSync(Schema.fromJsonString(Catalog))(readFileSync(catalogFile, "utf8"));

it("fits a full call of the largest reserve in the call budget", () => {
  const library = buildLibrary(catalog.documents, catalog.index, new URL("https://fuse.invalid"));
  const reserves = [
    library.llms.reserve,
    ...[...library.documents.values()].flatMap((entry) => [
      entry.whole.reserve,
      ...[...entry.sections.values()].map((selection) => selection.reserve),
    ]),
  ];

  expect(HREFS_PER_CALL * Math.max(...reserves)).toBeLessThanOrEqual(CALL_BUDGET);
});

/** The docs app's `(docs)` route group, where every guidance page's route file sits. */
const docsRoutes = join(import.meta.dirname, "..", "..", "docs", "src", "app", "(docs)");

/**
 * Every guidance page the docs route folders hold, by the docs app's route inventory, which skips
 * a private `_folder` and a slot's page and looks through a `(group)` at any depth.
 */
const GUIDANCE_ROUTES = pageRoutes(
  docsRoutes,
  readdirSync(docsRoutes, { recursive: true, withFileTypes: true })
).flatMap(({ href, guidance }) => (guidance === null ? [] : [href]));

/** The guidance pages of the generated catalog. */
const GUIDANCE_HREFS = catalog.documents
  .filter((document) => document.kind === "guidance")
  .map(({ href }) => href);

// Unit under test: `read_doc` on the guidance pages of the generated catalog. Oracle: the docs
// route inventory over the route files on disk, and the markdown shape every docs page has, a
// title and its sections.
it("lists every guidance route as guidance, and nothing else", () => {
  expect(GUIDANCE_ROUTES.length).toBeGreaterThan(0);
  expect(GUIDANCE_HREFS.toSorted()).toEqual(GUIDANCE_ROUTES.toSorted());
});

const guidanceLibrary = buildLibrary(catalog.documents, catalog.index, new URL("https://fuse.invalid"));

it.each(GUIDANCE_HREFS)("reads %s as markdown with sections", (href) => {
  const [block] = readDocs(guidanceLibrary, [href]);
  expect(block?.outcome).toBe("resolved");
  expect(block?.text).toMatch(/^# \S/mu);
  expect(block?.text).toMatch(/^## \S/mu);
  expect(block?.text).not.toContain("has no markdown");
});
