// The packed consumer's page: Fuse's Effect UI components from the installed tarball, with no React
// in the tree. `scripts/packed-consumer.ts` copies this folder into a fresh consumer, builds it with
// Vite once per CSS path, and drives it in Chromium and WebKit. Each part of the page is a module in
// `families/`, which this page gathers by its `family` export.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { documentAttributes } from "@elmeragroup/fuse-effect";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";
import { parseThemeSlug } from "@elmeragroup/fuse-effect/theme";

import type { PageFamily } from "./family";

/**
 * The page's parts, by `order` and then by file name. `sort` sorts the fresh array `entries` makes:
 * the consumer compiles against ES2022, which has no `toSorted`.
 */
const families = Object.entries(
  import.meta.glob<{ readonly family: PageFamily }>("./families/*.ts", { eager: true })
)
  .sort(
    ([leftPath, left], [rightPath, right]) =>
      left.family.order - right.family.order || leftPath.localeCompare(rightPath)
  )
  .map(([path, { family }]) => ({ name: path.replace(/^\.\/families\/|\.ts$/gu, ""), family }));

const Page = Html.component({
  name: "PackedConsumerPage",
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => ({}),
  update: {},
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () =>
        // A gutter, as a host page has, so that no part reaches past the viewport. An inline-end
        // InputGroup addon beside a button reaches 3px past its group, and a full-width group at the
        // viewport's edge would make the page scroll sideways. WebKit then shows a horizontal overlay
        // scrollbar along the bottom edge after each scroll, and takes a press there as a press on
        // that scrollbar, which ends in no click. The theme check asserts the page does not scroll.
        h.main.attr("style", "padding-inline: 1rem").children(
          // Each part sits in an element named after its module, which its check finds its own
          // elements in. `display: contents` gives that element no box, so the layout is the parts'.
          ...families.map(({ name, family }) =>
            h.div.attrs({ "data-family": name, style: "display: contents" }).children(family.view(h))
          ),
          // Room below the last control, so the select's trigger can scroll to the viewport's middle,
          // where the kit opens the popup over it.
          h.div.attr("style", "height: 100vh")
        ),
    }),
});

// The document's theme comes from the theme entry, as a host stamps it: the HTML names none, so
// the theme sheet's tokens apply only when these attributes land.
const theme = parseThemeSlug("neutral-fkas-private");
if (theme !== null) {
  for (const [name, value] of Object.entries(documentAttributes({ theme, density: "dense" }))) {
    document.documentElement.setAttribute(name, value);
  }
}

const container = document.getElementById("app");
if (container !== null) {
  Layer.launch(BrowserHost.mount(Page, {}, container)).pipe(Effect.runFork);
}
