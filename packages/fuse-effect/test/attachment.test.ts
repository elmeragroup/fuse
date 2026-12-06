import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import * as View from "effect/ui/View";
import { describe, expect, it } from "vitest";

import { Attachment, AttachmentGroup } from "../src/attachment";

// Expectations come from React Fuse's attachment.browser.test.tsx: attachments render as plain
// siblings that need no key, and each attachment in a group is one list item. The server markup
// shows both before anything hydrates.

/** How a case hands the attachment's root back from its `view`. */
type RootForm = "builder" | "finished" | "finished-keyed";

const file = (h: Html.H<never>, name: string, form: RootForm) =>
  Attachment(h, {
    view: (part) => {
      const root = part.root(h.div).children(name);
      if (form === "finished") return View.build(root, []);
      if (form === "finished-keyed") return View.build(root.key(name), []);
      return root;
    },
  });

/** An app component that draws one attachment, as a row a consumer's list holds. */
const row = (name: string, text: string) =>
  Html.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => Attachment(h, { view: (part) => part.root(h.div).children(text) }),
  });

const Invoice = row("InvoiceRow", "invoice.pdf");
const Photo = row("PhotoRow", "photo.jpg");

/** Server-renders `view` and counts the attachments and list items in its HTML. */
const render = async (view: (h: Html.H<never>) => View.Content<never>) => {
  const Fixture = Html.component({
    name: "AttachmentServer",
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: ($) => $.model,
    view,
  });
  const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Fixture, {}));
  return {
    failures: rendered.failures.length,
    attachments: rendered.html.match(/data-slot="attachment"/gu)?.length ?? 0,
    items: rendered.html.match(/role="listitem"/gu)?.length ?? 0,
  };
};

describe("Attachment server markup", () => {
  it.each(["builder", "finished", "finished-keyed"] as const)(
    "renders sibling attachments with %s roots and no list items outside a group",
    async (form) => {
      const counts = await render((h) =>
        h.div.children(file(h, "contract.pdf", form), file(h, "photo.jpg", form))
      );
      expect(counts).toEqual({ failures: 0, attachments: 2, items: 0 });
    }
  );

  it.each(["builder", "finished", "finished-keyed"] as const)(
    "makes each sibling attachment with a %s root in a group one list item",
    async (form) => {
      const counts = await render((h) =>
        AttachmentGroup(h, {
          "aria-label": "Files",
          children: [file(h, "contract.pdf", form), file(h, "photo.jpg", form)],
        })
      );
      expect(counts).toEqual({ failures: 0, attachments: 2, items: 2 });
    }
  );

  it.each(["finished", "finished-keyed"] as const)(
    "makes a lone attachment with a %s root in a group a list item",
    async (form) => {
      const counts = await render((h) =>
        AttachmentGroup(h, { "aria-label": "Files", children: [file(h, "contract.pdf", form)] })
      );
      expect(counts).toEqual({ failures: 0, attachments: 1, items: 1 });
    }
  );

  // The kit tells two children apart by component and key, so rows from two collections may share
  // an id, and a direct root may carry a key one of them has.
  it.each([
    [
      "two app components that share a key",
      (h: Html.H<never>) => [Invoice(h, { key: "1" }), Photo(h, { key: "1" })],
    ],
    [
      "a direct root and an app component with the same key",
      (h: Html.H<never>) => [file(h, "1", "finished-keyed"), Invoice(h, { key: "1" })],
    ],
  ] as const)("makes each of %s one list item", async (_case, children) => {
    const counts = await render((h) => AttachmentGroup(h, { "aria-label": "Files", children: children(h) }));
    expect(counts).toEqual({ failures: 0, attachments: 2, items: 2 });
  });
});
