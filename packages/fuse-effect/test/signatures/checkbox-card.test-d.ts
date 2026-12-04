import type * as Html from "effect/ui/html/Html";

import { CheckboxCard } from "../../src/checkbox-card";

declare const h: Html.H<"pressed">;

// The card takes the kit checkbox's props and React Fuse's content.
CheckboxCard(h, {
  props: { value: "basic", disabled: true },
  variant: "muted",
  title: "Basic",
  tags: ["Popular"],
  description: "For one home",
  rightContent: h.a.attr("href", "#basic").children("Terms"),
});

// @ts-expect-error -- the card needs a title.
CheckboxCard(h, { props: {}, description: "For one home" });

CheckboxCard(h, {
  props: {},
  // @ts-expect-error -- the card's fills are `default` and `muted`.
  variant: "outline",
  title: "Basic",
  description: "For one home",
});
