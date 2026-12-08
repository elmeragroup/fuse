import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { Button as KitButton } from "effect/ui/kit";
import type { ButtonElement } from "effect/ui/kit";
import * as View from "effect/ui/View";
import { describe, expect, it } from "vitest";

import { Button } from "../src/button";

// Unit under test: what Fuse's Button hands the kit's Button and writes on the element. Oracles: the
// kit Button's own result for the same props, and the attributes each case writes by hand.

/** Runs `use` with a render's `h`, the way a component's view gets it, and gives back its result. */
const inView = async <A>(use: (h: Html.H<"pressed">) => A): Promise<A> => {
  const results: A[] = [];
  const Fixture = Html.component({
    name: "ButtonFixture",
    model: Schema.Null,
    message: Schema.Literal("pressed"),
  }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => {
      results.push(use(h));
      return h.div;
    },
  });
  await Effect.runPromise(HtmlServer.renderToHtml(Fixture, {}));
  const [result] = results;
  if (result === undefined) throw new Error("the view did not run");
  return result;
};

/** What building `builder` throws, as text, or `undefined`. */
const thrownBuilding = (builder: ButtonElement<"pressed">): string | undefined => {
  try {
    View.build(builder, []);
    return undefined;
  } catch (error) {
    return String(error);
  }
};

describe("Button", () => {
  it("hands an enabled button's focusableWhenDisabled to the kit as given, which refuses a click handler beside it", async () => {
    const props = { focusableWhenDisabled: true };
    const [kit, fuse] = await inView((h) => [
      thrownBuilding(KitButton(h, { props, element: h.button.on("click", "pressed") })),
      thrownBuilding(Button(h, { props, element: h.button.on("click", "pressed") })),
    ]);
    expect(kit).toMatch(/^Error: /u);
    expect(fuse).toBe(kit);
  });

  it("drops a data-pending-indicator the builder holds while no indicator shows", async () => {
    const indicators = await inView((h) => {
      const element = h.button.attr("data-pending-indicator", "true");
      return [
        Button(h, { element }),
        Button(h, { element, pending: true, pendingIndicator: null }),
        Button(h, { element, pending: true }),
      ].map((button) => View.build(button, []).attrs["data-pending-indicator"]);
    });
    expect(indicators).toEqual([undefined, undefined, "true"]);
  });
});
