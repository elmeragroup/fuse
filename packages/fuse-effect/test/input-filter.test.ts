import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";

import { Input } from "../src/input";
import type { InputFilter } from "../src/input";
import { InputGroup } from "../src/input-group";

// Unit under test: how Fuse's Input and InputGroup's Input read `filter`. Oracle: the server markup,
// where the numeric filter writes `inputmode="numeric"` and no filter writes none.

/** Options whose `filter` is a getter on their class's prototype, not a field of their own. */
class InheritingFilter {
  readonly props = { value: "" };
  readonly #filter: InputFilter;
  constructor(filter: InputFilter) {
    this.#filter = filter;
  }
  get filter(): InputFilter {
    return this.#filter;
  }
}

const DRAWS = {
  Input: (h: Html.H<never>, filter: InputFilter) => Input<never>(h, new InheritingFilter(filter)),
  "InputGroup.Input": (h: Html.H<never>, filter: InputFilter) =>
    InputGroup.Input<never>(h, new InheritingFilter(filter)),
};

const render = async (draw: (h: Html.H<never>) => ReturnType<typeof Input<never>>) => {
  const Fixture = Html.component({
    name: "InputFilterFixture",
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => h.div.children(draw(h)),
  });
  const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Fixture, {}));
  expect(rendered.failures).toEqual([]);
  return rendered.html;
};

describe.each(Object.entries(DRAWS))("%s", (_, draw) => {
  it("filters by a `filter` the options inherit", async () => {
    expect(await render((h) => draw(h, "numeric"))).toContain('inputmode="numeric"');
    expect(await render((h) => draw(h, "off"))).not.toContain("inputmode");
  });
});
