// Fuse's Loader, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Loader } from "@elmeragroup/fuse-effect/loader";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** A Loader named by its aria-label, a medium one with a label, and one with the default label under an en-US LocaleProvider, which React Fuse's requires. */
const LoaderFixture = Html.component({
  name: "LoaderFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.children(
      Loader(h).attr("aria-label", "Laster"),
      Loader(h, { size: "medium", label: "Henter ordrer" }),
      LocaleProvider(h, { props: { locale: "en-US" }, view: () => Loader(h, { size: "large" }) })
    ),
});

/**
 * Mounts the fixture.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`.
 */
export const mountLoader = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(LoaderFixture, {}, container, { key }), parent);
