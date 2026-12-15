import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as TestHost from "effect/ui/testing/TestHost";
import * as UiSchema from "effect/ui/UiSchema";
import { expect, it } from "vitest";

import { Collapsible } from "../src/collapsible";

const BreakingMessage = UiSchema.TaggedEnum({ Broke: {}, Failed: {} });

/** An open collapsible whose view throws once it is broken, with a fallback and `onFailure`. */
const Breaking = Html.component({
  name: "CollapsibleBreaking",
  model: Schema.Struct({ broken: Schema.Boolean, failures: Schema.Finite }),
  message: BreakingMessage,
}).make({
  init: () => ({ broken: false, failures: 0 }),
  update: {
    Broke: ($) => $.evolve({ broken: true }),
    Failed: ($) => $.evolve({ failures: (failures) => failures + 1 }),
  },
  view: (h, model) =>
    Collapsible(h, {
      props: { open: true },
      fallback: () => h.p.children("Details failed"),
      onFailure: () => BreakingMessage.Failed(),
      view: (collapsible) => {
        if (model.broken) throw new Error("The details view broke");
        return collapsible.root(h.div).children(collapsible.trigger(h.button).children("Show details"));
      },
    }),
});

it("shows the consumer's fallback and sends `onFailure` once when the view throws on an update", () =>
  Effect.gen(function* () {
    const root = yield* TestHost.mount(Breaking, {});
    yield* TestHost.settle;
    expect(root.text()).toBe("Show details");

    root.send(BreakingMessage.Broke());
    yield* TestHost.settle;
    expect(root.text()).toBe("Details failed");
    expect(root.model()?.failures).toBe(1);
  }).pipe(Effect.scoped, Effect.provide(TestHost.layer()), Effect.runPromise));
