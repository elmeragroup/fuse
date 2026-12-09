import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as View from "effect/ui/View";
import { describe, expect, it } from "vitest";

import {
  attributed,
  builderKey,
  builderTag,
  styled,
  withFinished,
  withForward,
} from "../src/internal/styled";

// Unit under test: the builder bridge every Fuse part decorates through. Oracles: the attributes
// and children of the element Effect UI builds, read through `View.build`, against the values each
// case writes by hand.

/** Runs `use` with a render's `h`, the way a component's view gets it, and gives back its result. */
const withH = async <A>(use: (h: Html.H<never>) => A): Promise<A> => {
  const results: A[] = [];
  const Fixture = Html.component({ name: "StyledFixture", model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => {
      results.push(use(h));
      return h.div;
    },
  });
  const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Fixture, {}));
  expect(rendered.failures).toEqual([]);
  const [result] = results;
  if (result === undefined) throw new Error("the view did not run");
  return result;
};

/** A builder `View.build` takes. */
type Buildable = Parameters<typeof View.build>[0];

/** The element `builder` builds. */
const built = (builder: Buildable) => View.build(builder, []);

/** The attributes of the element `builder` builds. */
const attrsOf = (builder: Buildable) => built(builder).attrs;

describe("styled", () => {
  it("writes the attributes and merges the recipe with the class chained after it", async () => {
    const attrs = await withH((h) =>
      attrsOf(styled(h.div, "p-2 text-sm", { "data-slot": "card" }).class("p-4"))
    );
    expect(attrs).toEqual({ "data-slot": "card", class: "text-sm p-4" });
  });

  it("gives the outermost decoration's data-slot when the slot is an attribute", async () => {
    const attrs = await withH((h) =>
      attrsOf(styled(styled(h.button, "", { "data-slot": "dialog-trigger" }), "", { "data-slot": "button" }))
    );
    expect(attrs["data-slot"]).toBe("button");
  });

  it("keeps the innermost data-slot when the slot is a default", async () => {
    const attrs = await withH((h) =>
      attrsOf(
        styled(styled(h.button, "", {}, { defaultSlot: "dialog-trigger" }), "", {}, { defaultSlot: "button" })
      )
    );
    expect(attrs["data-slot"]).toBe("dialog-trigger");
  });

  it("keeps the consumer's own data-slot over a default", async () => {
    const attrs = await withH((h) =>
      attrsOf(styled(h.button.attr("data-slot", "mine"), "", {}, { defaultSlot: "button" }))
    );
    expect(attrs["data-slot"]).toBe("mine");
  });

  it("writes a default data-slot on a builder without one", async () => {
    const attrs = await withH((h) => attrsOf(styled(h.button, "", {}, { defaultSlot: "button" })));
    expect(attrs["data-slot"]).toBe("button");
  });
});

describe("attributed", () => {
  it("removes each attribute given as undefined and keeps the rest", async () => {
    const attrs = await withH((h) =>
      attrsOf(
        attributed(attributed(h.div, { role: "group", "aria-orientation": "vertical", id: "x" }), {
          role: undefined,
          "aria-orientation": undefined,
        })
      )
    );
    expect(attrs).toEqual({ id: "x" });
  });
});

describe("withForward", () => {
  it("reads the attributes written after it and appends nodes after the children", async () => {
    const element = await withH((h) =>
      built(
        withForward(h.output, (node) => ({
          attrs: { "data-label": node.elementAttrs["aria-label"] ?? "none", title: undefined },
          append: [" units"],
        }))
          .attr("aria-label", "Volume")
          .attr("title", "gone")
          .children("50")
      )
    );
    expect(element.attrs).toEqual({ "aria-label": "Volume", "data-label": "Volume" });
    // Effect UI joins adjacent text children into one text node.
    expect(element.children).toMatchObject([{ _tag: "Text", text: "50 units" }]);
  });

  it("runs before a hook set on the builder before it, whose writes win", async () => {
    const attrs = await withH((h) =>
      attrsOf(
        withForward(
          h.button.forward((node) => node.attr("data-owner", "consumer")),
          () => ({ attrs: { "data-owner": "part" } })
        )
      )
    );
    expect(attrs["data-owner"]).toBe("consumer");
  });

  it("appends to a bare element builder and to a void builder of a tag that takes children", () => {
    const bare = built(withForward(new View.ElementBuilder<never>("span"), () => ({ append: ["mark"] })));
    const voidButton = built(withForward(new Html.VoidElement<never>("button"), () => ({ append: ["Go"] })));
    expect([bare.tag, bare.children]).toMatchObject(["span", [{ _tag: "Text", text: "mark" }]]);
    expect([voidButton.tag, voidButton.children]).toMatchObject(["button", [{ _tag: "Text", text: "Go" }]]);
  });

  it("refuses to append to a tag that takes no children", async () => {
    const build = await withH((h) => () => built(withForward(h.input, () => ({ append: ["x"] }))));
    expect(build).toThrow("A <input> takes no children");
  });
});

describe("withFinished", () => {
  it("reads and overrides what a hook set before it wrote", async () => {
    const element = await withH((h) =>
      built(
        withFinished(
          h.button.forward((node) => node.disabled(false).children("Custom")),
          (node) => ({ attrs: { disabled: "" }, append: node.hasChildren ? [] : ["glyph"] })
        )
      )
    );
    expect(element.attrs).toEqual({ disabled: "" });
    expect(element.children).toMatchObject([{ _tag: "Text", text: "Custom" }]);
  });

  it("appends to an element no hook gave children", async () => {
    const element = await withH((h) =>
      built(withFinished(h.button, (node) => ({ append: node.hasChildren ? [] : ["glyph"] })))
    );
    expect(element.children).toMatchObject([{ _tag: "Text", text: "glyph" }]);
  });

  it("changes the element inside the frame a hook set before it draws, and runs that hook once", async () => {
    let runs = 0;
    const frame = await withH((h) =>
      built(
        withFinished(
          h.button.forward((node) => {
            runs++;
            return h.div.class("frame").children(node.disabled(false).children("Custom"));
          }),
          (node) => ({ attrs: { disabled: "" }, append: node.hasChildren ? [] : ["glyph"] })
        )
      )
    );
    expect(runs).toBe(1);
    expect(frame.attrs).toEqual({ class: "frame" });
    expect(frame.children).toMatchObject([
      {
        _tag: "Element",
        tag: "button",
        attrs: { disabled: "" },
        children: [{ _tag: "Text", text: "Custom" }],
      },
    ]);
    expect(frame.children).toHaveLength(1);
  });

  it("changes the element, not a frame of the same tag around it", async () => {
    const frame = await withH((h) =>
      built(
        withFinished(
          h.div.forward((node) => h.div.class("frame").children(node)),
          () => ({ attrs: { "data-patched": "" } })
        )
      )
    );
    expect(frame.attrs).toEqual({ class: "frame" });
    expect(frame.children).toMatchObject([{ _tag: "Element", tag: "div", attrs: { "data-patched": "" } }]);
  });
});

describe("builderTag and builderKey", () => {
  it("read the tag and the key of a builder", async () => {
    const read = await withH((h) => [
      builderTag(h.a.class("x")),
      builderKey(h.li.key("row-1")),
      builderKey(h.li),
    ]);
    expect(read).toEqual(["a", "row-1", undefined]);
  });
});
