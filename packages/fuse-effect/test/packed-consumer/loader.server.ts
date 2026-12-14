import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import assert from "node:assert/strict";

import { Loader } from "@elmeragroup/fuse-effect/loader";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";

const App = Html.component({
  name: "PackedServerLoader",
  props: Schema.Struct({ locale: Schema.NullOr(Schema.Literal("nb-NO")) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: () => null,
  view: (h) =>
    h.props.locale === null
      ? Loader(h)
      : LocaleProvider(h, { props: { locale: h.props.locale }, view: () => Loader(h) }),
});

for (const [locale, label] of [
  [null, "Loading"],
  ["nb-NO", "Laster"],
] as const) {
  const { html, failures } = await Effect.runPromise(HtmlServer.renderToHtml(App, { locale }));
  assert.deepEqual(failures, []);
  assert.ok(html.includes(`>${label}<`), `Expected the server-rendered Loader to announce "${label}"`);
}
