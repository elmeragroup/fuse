/**
 * Unit under test: the anchored and nested capture manifests' placement props. Oracle: the docs'
 * generated API reference of each popup part, whose declared `sideOffset` and `alignOffset`
 * defaults the manifest must name.
 *
 * These checks read the `api.json` files under `apps/docs`, so they live outside `src/capture`. A
 * local `pnpm ci:checks` runs `test:capture:facts`, which runs `src/capture`, beside
 * `docs#generate`, and Turbo can restore that task's cached `api.json` files while a test reads
 * them. The unit `test` task waits for `docs#generate`.
 */
import { describe, expect, it } from "@effect/vitest";
import * as Schema from "effect/Schema";
import { readFileSync } from "node:fs";

import { KIT } from "../src/components/kit-registry.ts";

const MANIFESTS = KIT.map(({ manifest }) => manifest);

/**
 * The docs' API reference of each anchored composite's popup part: the component's page and the
 * part whose `sideOffset` and `alignOffset` defaults the manifest names.
 * Each anchored manifest must have a row, so a new one decides where its placement props come from.
 */
const PLACEMENT_SOURCES: ReadonlyMap<string, { readonly page: string; readonly part: string }> = new Map([
  ["select-open", { page: "select", part: "Select.Content" }],
  ["popover-open", { page: "popover", part: "Popover.Content" }],
  ["dropdown-menu-open", { page: "dropdown-menu", part: "DropdownMenu.Content" }],
  ["dropdown-menu-submenu-open", { page: "dropdown-menu", part: "DropdownMenu.SubContent" }],
  ["combobox-open", { page: "combobox", part: "Combobox.Content" }],
  ["tooltip-open", { page: "tooltip", part: "Tooltip.Content" }],
]);

const ApiReference = Schema.Struct({
  parts: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      props: Schema.Array(
        Schema.Struct({ name: Schema.String, defaultValue: Schema.optionalKey(Schema.NullOr(Schema.String)) })
      ),
    })
  ),
});

/** A prop's declared default in a component's generated API reference, as its JSON text. */
function apiDefault(page: string, part: string, prop: string): string | null | undefined {
  const path = new URL(`../../../apps/docs/src/app/(docs)/components/${page}/api.json`, import.meta.url);
  const reference = Schema.decodeUnknownSync(ApiReference)(JSON.parse(readFileSync(path, "utf8")));
  return reference.parts.find((each) => each.name === part)?.props.find((each) => each.name === prop)
    ?.defaultValue;
}

describe.each(
  MANIFESTS.flatMap((manifest) =>
    manifest.sideOffset === undefined ? [] : [[manifest.key, manifest] as const]
  )
)("the anchored manifest %s", (key, manifest) => {
  it("names its popup's sideOffset as the component's API reference declares it", () => {
    const source = PLACEMENT_SOURCES.get(key);
    expect(source).toBeDefined();
    if (source !== undefined) {
      expect(String(manifest.sideOffset)).toBe(apiDefault(source.page, source.part, "sideOffset"));
    }
  });
});

describe.each(
  MANIFESTS.flatMap((manifest) =>
    manifest.anchor === undefined ? [] : [[manifest.key, manifest.anchor] as const]
  )
)("the nested manifest %s", (key, anchor) => {
  it("names its popup's alignOffset as the component's API reference declares it", () => {
    const source = PLACEMENT_SOURCES.get(key);
    expect(source).toBeDefined();
    if (source !== undefined) {
      expect(String(anchor.alignOffset)).toBe(apiDefault(source.page, source.part, "alignOffset"));
    }
  });
});
