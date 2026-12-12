import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { markdownOutDir } from "../scripts/lib/paths.ts";
import { DocsCodeBlock } from "../src/components/docs-code-block";
import { readComponentApi } from "../src/lib/api-source";
import type { ApiPartView } from "../src/lib/api-view";
import { toPartView } from "../src/lib/api-view";
import type { ApiPart } from "../src/lib/docs-model";
import { API_REGEN_COMMAND } from "../src/lib/docs-model";

function partView(slug: string, name: string): ApiPartView {
  const api = readComponentApi(slug);
  const part = api.parts.find((candidate) => candidate.name === name);
  if (part === undefined) {
    throw new Error(`${slug} has no part named ${name}`);
  }
  return toPartView(part);
}

describe("committed api.json read at render time", () => {
  it("fails the build naming the file and the command when the artifact is missing", () => {
    expect(() => readComponentApi("no-such-component")).toThrow(
      "apps/docs/src/app/(docs)/components/no-such-component/api.json does not exist"
    );
    expect(() => readComponentApi("no-such-component")).toThrow(API_REGEN_COMMAND);
  });

  // Unit under test: the generated API rows. Oracle: the outer prop declarations on
  // CommandPageTriggerProps and SidebarTriggerProps, the latter extending a union.
  it.each([
    [
      "command",
      "Command.PageTrigger",
      "children",
      "The row's content, which the chevron follows at its end.",
    ],
    [
      "sidebar",
      "Sidebar.Trigger",
      "aria-label",
      "The trigger's accessible name. Unset, it is the locale dictionary's `sidebar.toggle`.",
    ],
  ])("uses only the outer declaration in %s for %s.%s", (slug, name, prop, description) => {
    const part = readComponentApi(slug).parts.find((candidate) => candidate.name === name);
    expect(part?.props.find((candidate) => candidate.name === prop)?.description).toBe(description);
  });

  it("includes selected Base UI primitive props without exposing React or DOM props", () => {
    const api = readComponentApi("button");
    const button = api.parts.find((part) => part.name === "Button");
    if (button === undefined) throw new Error("button has no Button API part");

    expect(button.props).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "focusableWhenDisabled",
          origin: { packageName: "@base-ui/react" },
          defaultValue: "false",
          description: "Whether the button should be focusable when disabled.",
        }),
        expect.objectContaining({
          name: "nativeButton",
          origin: { packageName: "@base-ui/react" },
          defaultValue: "true",
        }),
        expect.objectContaining({ name: "render", origin: { packageName: "@base-ui/react" } }),
        expect.objectContaining({ name: "style", origin: { packageName: "@base-ui/react" } }),
      ])
    );
    expect(button.props.map((prop) => prop.name)).not.toEqual(
      expect.arrayContaining(["children", "onClick", "ref"])
    );
  });
});

describe("reference row presentation", () => {
  it("keeps library and dependency rows in distinct groups", () => {
    const view = partView("button", "Button");
    expect(view.propGroups.map(({ key, label }) => ({ key, label }))).toEqual([
      { key: "library", label: null },
      { key: "@base-ui/react", label: "Base UI primitive props" },
    ]);
    expect(view.propGroups[0]?.props.map((prop) => prop.name)).toContain("onIntent");
    expect(view.propGroups[0]?.props.map((prop) => prop.name)).not.toContain("nativeButton");
    expect(view.propGroups[1]?.props.map((prop) => prop.name)).toContain("nativeButton");
    expect(view.propGroups[1]?.props.map((prop) => prop.name)).not.toContain("onIntent");
  });

  it("persists a country union beyond the compiler's diagnostic truncation limit", () => {
    const api = readComponentApi("phone-number-field");
    const phone = api.parts.find((part) => part.name === "PhoneNumberField");
    const country = phone?.props.find((prop) => prop.name === "defaultCountryCode");
    expect(country).toBeDefined();
    expect(country?.type.length).toBeGreaterThan(1000);
    expect(country?.type).not.toMatch(/\.\.\. \d+ more \.\.\./);
    expect(country?.type).toContain('"NO"');
    expect(country?.type).toContain('"SE"');
    expect(country?.type).toContain('"ZW"');
    const view = partView("phone-number-field", "PhoneNumberField");
    const row = view.propGroups
      .flatMap((group) => group.props)
      .find((prop) => prop.name === "defaultCountryCode");
    expect(row?.closedType).toBe("Union");
    expect(row?.signature).toMatchObject({ props: { source: country?.type } });
    const markdown = readFileSync(join(markdownOutDir, "phone-number-field.md"), "utf8");
    expect(markdown).not.toMatch(/\.\.\. \d+ more \.\.\./);
    expect(markdown).toContain('"NO"');
    expect(markdown).toContain('"SE"');
    expect(markdown).toContain('"ZW"');
  });

  it("closes a row on its printed type when short, on a collapsed kind when long, and expands to the full signature", () => {
    const part = partView("button", "Button");
    const props = part.propGroups.flatMap((group) => group.props);
    expect(props.find((prop) => prop.name === "isPending")?.closedType).toBe("boolean | undefined");
    const onIntent = props.find((prop) => prop.name === "onIntent");
    expect(onIntent?.closedType).toBe("function");
    // The panel gets a finished element: the server highlighted the printed signature
    // through DocsCodeBlock, so the client module never reaches the highlighter.
    expect(onIntent?.signature.type).toBe(DocsCodeBlock);
    expect(onIntent?.signature.props).toMatchObject({
      variant: "signature",
      source: "(() => void) | undefined",
    });
  });

  it("reports RSC status per part, in the words a reader acts on", () => {
    expect(partView("button", "Button").rscLabel).toBe('"use client"');
    expect(partView("card", "Card.Root").rscLabel).toBe("server-safe");
  });

  it("anchors a compound part's prop and describes a recipe axis that has no JSDoc", () => {
    const part: ApiPart = {
      name: "Dialog.Root",
      rsc: "client",
      sourcePath: "packages/fuse/src/components/dialog/dialog.tsx",
      forwardedFrom: [],
      forwardedCount: 0,
      props: [
        {
          name: "open",
          origin: "declared",
          type: "boolean",
          shortType: null,
          defaultValue: null,
          description: "Whether the dialog is open.",
          required: true,
        },
        {
          name: "size",
          origin: "recipe-axis",
          type: '"sm" | "md" | "lg" | undefined',
          shortType: "Union",
          defaultValue: '"md"',
          description: "",
          required: false,
        },
      ],
    };

    const view = toPartView(part);
    const props = view.propGroups.flatMap((group) => group.props);
    const prop = (name: string) => props.find((candidate) => candidate.name === name);
    // A compound part's prop anchor carries the part's name, so two parts' `open` rows get
    // different ids.
    expect(prop("open")?.id).toBe("api-dialog-root-open");
    // A recipe axis has no JSDoc to show; its printed union is the documentation.
    expect(prop("size")?.description).toBe("Recipe axis.");
  });
});
