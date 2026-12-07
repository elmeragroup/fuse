import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { describe, expect, it } from "vitest";

import { Tabs } from "../src/tabs";

// Expectations come from React Fuse's tabs.test.ts: the server markup carries the root's slot and
// orientation on the root itself and the list's slot and variant before anything hydrates.

const Sections = Html.component({
  name: "TabsServer",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Tabs(h, {
      props: {
        value: "account",
        tabs: [{ value: "account" }, { value: "password" }],
        orientation: "vertical",
      },
      view: (tabs) =>
        tabs
          .root(h.div)
          .children(
            tabs
              .list(h.div)
              .children(
                tabs.tab({ element: h.button, value: "account" }).children("Account"),
                tabs.tab({ element: h.button, value: "password" }).children("Password")
              ),
            tabs.panel({ element: h.div, value: "account" })?.children("Account panel"),
            tabs.panel({ element: h.div, value: "password" })?.children("Password panel")
          ),
    }),
});

describe("Tabs server markup", () => {
  it("stamps data-orientation on the root in server markup before hydration", async () => {
    const rendered = await Effect.runPromise(HtmlServer.renderToHtml(Sections, {}));
    expect(rendered.failures).toEqual([]);
    // The list writes its own `data-orientation`, so only the root's opening tag can show the root's.
    const root = /<[a-z]+\b[^>]*\bdata-slot="tabs"[^>]*>/u.exec(rendered.html)?.[0];
    expect(root).toContain('data-orientation="vertical"');
    expect(rendered.html).toContain('data-slot="tabs-list"');
    expect(rendered.html).toContain('data-variant="default"');
  });
});
