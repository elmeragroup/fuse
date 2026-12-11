# Fuse for Effect UI

`@elmeragroup/fuse-effect` draws the Elmera Group components of [Fuse](https://github.com/elmeragroup/fuse) on the kit of `effect/ui`. The kit owns behavior, accessibility and state. Fuse adds its recipes, themes, densities, strings and part names. The package has no React dependency and is ESM-only.

It peers `effect` within one minor, `~4.2.0`, and supports Chrome 114, Safari 17 and Firefox 128 or newer.

## Install

Until the first stable release, install the `canary` tag:

```sh
pnpm add @elmeragroup/fuse-effect@canary effect@~4.2.0
```

## CSS

With Tailwind CSS 4.1 or newer, import the source CSS and the themes, and point `@source` at the installed package root:

```css
@import "tailwindcss";
@import "@elmeragroup/fuse-effect/css";
@import "@elmeragroup/fuse-effect/themes.css";
@source "../node_modules/@elmeragroup/fuse-effect";
```

Without Tailwind, import the prebuilt stylesheet instead. It needs no preflight:

```css
@import "@elmeragroup/fuse-effect/styles.css";
@import "@elmeragroup/fuse-effect/themes.css";
```

Charts take one more sheet, `@elmeragroup/fuse-effect/chart.css`.

## Theme and density

The theme sheet applies its tokens once the document carries a theme's attributes. Set them before the first paint:

```ts
import { documentAttributes } from "@elmeragroup/fuse-effect";
import { parseThemeSlug } from "@elmeragroup/fuse-effect/theme";

const theme = parseThemeSlug("neutral-fkas-private");
if (theme !== null) {
  for (const [name, value] of Object.entries(documentAttributes({ theme, density: "dense" }))) {
    document.documentElement.setAttribute(name, value);
  }
}
```

## Use

Each component is a function of the `h` builder that a kit view receives. Import it from its own subpath or from the root:

```ts
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Button } from "@elmeragroup/fuse-effect/button";
import { LocaleProvider } from "@elmeragroup/fuse-effect/locale-provider";

const App = Html.component({
  name: "App",
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => ({}),
  update: {},
  view: (h) =>
    LocaleProvider(h, {
      props: { locale: "nb-NO" },
      view: () => Button(h, { variant: "outline" }).children("Save"),
    }),
});

const container = document.getElementById("app");
if (container !== null) {
  Layer.launch(BrowserHost.mount(App, {}, container)).pipe(Effect.runFork);
}
```

Icons, illustrations, emoji, flags, the DataTable entries and the chart entry are subpath-only.

## License

MIT. The package also ships the third-party notices for the Phosphor icon paths and the Twemoji artwork.
