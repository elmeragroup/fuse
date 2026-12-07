// CheckboxCards in a CheckboxGroup. Parity, looks and the other parity suites mount these fixtures
// from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { CheckboxGroup } from "@elmeragroup/fuse-effect/checkbox";
import { CheckboxCard } from "@elmeragroup/fuse-effect/checkbox-card";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const UpdateMessage = UiSchema.TaggedEnum({ Updated: { value: Schema.Array(Schema.String) } });

/** The plans the card group starts with: Insurance. */
export const PLANS_VALUE: ReadonlyArray<string> = ["insurance"];

/**
 * A Fuse checkbox group of three CheckboxCards, under the name `plans` in a form named "Plans":
 * Insurance, tagged and with a "Details" link outside its label, Roadside on the muted fill, and
 * Glass, disabled. The selection lives in the model.
 */
const CheckboxCardFixture = Html.component({
  name: "CheckboxCardFixture",
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: UpdateMessage,
}).make({
  init: () => ({ value: PLANS_VALUE }),
  update: { Updated: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.form.attr("aria-label", "Plans").children(
      CheckboxGroup(h, {
        props: { value: model.value, name: "plans" },
        onEmit: { Updated: ({ value }) => UpdateMessage.Updated({ value }) },
        view: (group) =>
          group.root(h.div).children(
            CheckboxCard(h, {
              key: "insurance",
              props: { value: "insurance" },
              title: "Insurance",
              tags: ["Popular"],
              description: "Covers everything.",
              rightContent: h.a.attr("href", "#details").children("Details"),
            }),
            CheckboxCard(h, {
              key: "roadside",
              props: { value: "roadside" },
              variant: "muted",
              title: "Roadside",
              description: "Towing included.",
            }),
            CheckboxCard(h, {
              key: "glass",
              props: { value: "glass", disabled: true },
              title: "Glass",
              description: "Windscreen repairs.",
            })
          ),
      })
    ),
});

/**
 * Mounts the Fuse CheckboxCard group of plans.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountCheckboxCards = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(CheckboxCardFixture, {}, container, { key }), parent);
