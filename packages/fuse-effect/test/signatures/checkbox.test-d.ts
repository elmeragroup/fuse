import type * as Html from "effect/ui/html/Html";
import { Checkbox as KitCheckbox, CheckboxGroup as KitCheckboxGroup } from "effect/ui/kit";

import { Checkbox, CheckboxGroup, CheckboxItem, CheckboxItemGroup } from "../../src/checkbox";
import type { CheckboxGroupParts, CheckboxParts } from "../../src/checkbox";
import { SelectionItem } from "../../src/selection-item";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit checkbox's parts take a button and a span, and the group's root any element; so do Fuse's.
KitCheckboxGroup(h, {
  props: { value: [] },
  view: (group) =>
    group.root(h.fieldset).children(
      KitCheckbox(h, {
        props: { value: "a" },
        view: (checkbox) => checkbox.root(h.button.class("x")).children(checkbox.indicator(h.span)),
      })
    ),
});
CheckboxGroup(h, {
  props: { value: [] },
  view: (group) =>
    group.root(h.fieldset).children(
      Checkbox(h, {
        props: { value: "a" },
        view: (checkbox) => checkbox.root(h.button.class("x")).children(checkbox.indicator(h.span)),
      })
    ),
});

// The kit's root takes only a button; so does Fuse's.
KitCheckbox(h, {
  // @ts-expect-error -- the root is a native button.
  view: (checkbox) => h.span.children(checkbox.root(h.div)),
});
Checkbox(h, {
  // @ts-expect-error -- the root is a native button.
  view: (checkbox) => h.span.children(checkbox.root(h.div)),
});

CheckboxGroup(h, {
  props: { value: [] },
  // @ts-expect-error -- `responsive` is a Field orientation, not a group's.
  orientation: "responsive",
  view: (group) => group.root(h.div),
});

// An item group's `list` takes any element and returns it, and a row's parts keep the builder's
// own chain.
CheckboxItemGroup(h, {
  props: { value: [] },
  view: (group) =>
    group.root(h.div).children(
      group.list(h.el("x-list")).children(
        CheckboxItem(h, {
          key: "a",
          props: { value: "a" },
          children: SelectionItem.Content(h.div).children(SelectionItem.Title(h.div).children("A")),
          subSections: [SelectionItem.SubSection(h, { mode: "hidden", children: "More" })],
        })
      )
    ),
});

// A group's `member` takes the box's button, and a row takes it as its `control`, which a member
// `<input>` cannot be.
CheckboxItemGroup(h, {
  props: { value: [] },
  view: (group) => {
    const input = group.member(h.input);
    return group.root(h.div).children(
      CheckboxItem(h, { key: "a", props: { value: "a" }, control: group.member(h.button), children: "A" }),
      CheckboxItem(h, {
        key: "b",
        props: { value: "b" },
        // @ts-expect-error -- a row's control is a native button.
        control: input,
        children: "B",
      })
    );
  },
});

CheckboxItem(h, {
  props: {},
  // @ts-expect-error -- a SubSection's mode is `default`, `hidden` or `visible`.
  subSections: [SelectionItem.SubSection(h, { mode: "open", children: "More" })],
  children: "A",
});

// Checkbox and CheckboxGroup keep the kit's parts under their names and with their signatures,
// decorated in place. Oracle: the kit's parts.
export const checkboxPartsKeepTheKitsSignatures: [
  Same<CheckboxParts, KitParts<typeof KitCheckbox>, "root">,
  Same<CheckboxParts, KitParts<typeof KitCheckbox>, "indicator">,
  Same<CheckboxGroupParts, KitParts<typeof KitCheckboxGroup>, "root">,
] = [true, true, true];
