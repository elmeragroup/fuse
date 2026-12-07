// The ConfirmButton. Parity and looks mount this fixture from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ConfirmButton } from "@elmeragroup/fuse-effect/confirm-button";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ConfirmMessage = UiSchema.TaggedEnum({ Armed: {}, Disarmed: {} });

/** A destructive Fuse ConfirmButton, "Delete" at rest and "Confirm delete" while armed. */
const ConfirmButtonFixture = Html.component({
  name: "ConfirmButtonFixture",
  model: Schema.Struct({ armed: Schema.Boolean }),
  message: ConfirmMessage,
}).make({
  init: () => ({ armed: false }),
  update: {
    Armed: ($) => $.evolve({ armed: () => true }),
    Disarmed: ($) => $.evolve({ armed: () => false }),
  },
  view: (h, model) =>
    h.div.children(
      ConfirmButton(h, {
        armed: model.armed,
        onArm: ConfirmMessage.Armed(),
        onConfirm: ConfirmMessage.Disarmed(),
        onDisarm: ConfirmMessage.Disarmed(),
        variant: "destructive",
        children: "Delete",
        armedChildren: "Confirm delete",
      })
    ),
});

/**
 * Mounts a destructive Fuse ConfirmButton at rest, named "Delete". A press arms it.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountConfirmButton = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ConfirmButtonFixture, {}, container, { key }), parent);
