// Alerts in each status, one with a description and an action. Parity and looks mount this fixture
// from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Alert } from "@elmeragroup/fuse-effect/alert";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const AlertMessage = UiSchema.TaggedEnum({ Retried: {} });

/**
 * A warning "Sync delayed" with a description and a "Retry" action, then a title-only Alert in
 * each other status, the default one a `status` with an `h2` title.
 */
const AlertFixture = Html.component({
  name: "AlertFixture",
  model: Schema.Struct({ retries: Schema.Finite }),
  message: AlertMessage,
}).make({
  init: () => ({ retries: 0 }),
  update: { Retried: ($) => $.evolve({ retries: (count) => count + 1 }) },
  view: (h) =>
    h.div.attr("style", "display: grid; gap: 12px; width: 360px").children(
      Alert.Root(h, {
        variant: "warning",
        action: { label: "Retry", onAction: AlertMessage.Retried() },
        children: [
          Alert.Title(h.h3).children("Sync delayed"),
          Alert.Description(h.div).children("Facility data is more than an hour old."),
        ],
      }),
      Alert.Root(h, { role: "status", children: Alert.Title(h.h2).children("Report ready") }),
      Alert.Root(h, { variant: "destructive", children: Alert.Title(h.h3).children("Payment failed") }),
      Alert.Root(h, { variant: "success", children: Alert.Title(h.h3).children("Saved") }),
      Alert.Root(h, { variant: "info", children: Alert.Title(h.h3).children("New invoice") })
    ),
});

/**
 * Mounts the alerts.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountAlerts = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(AlertFixture, {}, container, { key }), parent);
