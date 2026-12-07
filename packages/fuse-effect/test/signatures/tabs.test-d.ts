import * as Schema from "effect/Schema";
import type * as Html from "effect/ui/html/Html";
import { makeTabs as makeKitTabs } from "effect/ui/kit";

import { makeTabs } from "../../src/tabs";

declare const h: Html.H<"pressed">;

// The kit's `makeTabs` types `value`, the parts' values and `Selected` by its schema; so does
// Fuse's, and the call returns the kit call's own result. Oracle: the kit's own signature.
const Section = Schema.Literals(["general", "billing"]);
const KitSectionTabs = makeKitTabs({ value: Section });
const SectionTabs = makeTabs({ value: Section });
const tabs = [{ value: "general" }, { value: "billing" }] as const;
const onEmit = {
  Selected: ({ value }: { readonly value: "general" | "billing" }) =>
    value === "general" ? ("pressed" as const) : undefined,
};
KitSectionTabs(h, {
  props: { value: "general", tabs },
  onEmit,
  view: (parts) => parts.root(h.div).children(parts.tab({ element: h.button, value: "billing" })),
});
SectionTabs(h, {
  props: { value: "general", tabs },
  onEmit,
  variant: "line",
  view: (parts) =>
    parts
      .root(h.div)
      .children(
        parts.list(h.div).children(parts.tab({ element: h.button, value: "billing" })),
        parts.panel({ element: h.div, value: "general" })
      ),
}) satisfies ReturnType<typeof KitSectionTabs<"pressed", never, never>>;
SectionTabs(h, {
  // @ts-expect-error -- "account" is not a Section.
  props: { value: "account", tabs },
  onEmit,
  view: () => h.div,
});
SectionTabs(h, {
  props: { value: "general", tabs },
  onEmit,
  // @ts-expect-error -- "account" is not a Section.
  view: (parts) => parts.tab({ element: h.button, value: "account" }),
});
SectionTabs(h, {
  props: { value: "general", tabs },
  onEmit,
  // @ts-expect-error -- the list has no "pill" variant.
  variant: "pill",
  view: () => h.div,
});
