# Fuse for Effect UI

`@elmeragroup/fuse-effect` draws the Elmera Group components of [Fuse](https://github.com/elmeragroup/fuse) on the kit of `effect/ui`. The kit owns behavior, accessibility and state. Fuse adds its recipes, themes, densities, strings and part names. The package has no React dependency and is ESM-only.

It peers `effect` within one minor, `~4.2.1`, and supports Chrome 114, Safari 17 and Firefox 128 or newer.

## Install

Until the first stable release, install the `canary` tag:

```sh
pnpm add @elmeragroup/fuse-effect@canary effect@~4.2.1
```

## Temporal

Fuse Effect's calendar takes Effect `DateTime` values. If the app also uses `Temporal`, put this bare import in both the server and browser entries before importing any module that reads `Temporal`. A module-level date runs before rendering or hydration starts.

```ts
import "@elmeragroup/fuse-effect/temporal-polyfill";

import "./app";
```

The root entry leaves the fallback out. The installer keeps native or host-provided `Temporal` in place. Where it installs `Temporal`, it also replaces `Intl.DateTimeFormat` to format Temporal values and adds `Date.prototype.toTemporalInstant`.

For a deferred calendar, await the fallback only where needed, then load the module that creates the dates. A static calendar import would run before the check.

```ts
if (globalThis.Temporal == null) {
  await import("@elmeragroup/fuse-effect/temporal-polyfill");
}
await import("./calendar");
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

## Color scheme

The first-paint script sets `data-theme` before the app loads. Inline its source in the HTML `<head>`:

```ts
import { colorSchemeScriptSource } from "@elmeragroup/fuse-effect/theme";

const head = `<script>${colorSchemeScriptSource()}</script>`;
```

After first paint, the color-scheme layer follows system changes and other tabs' changes, and writes `data-theme` again. Provide it around the mount, or around `HtmlHydrate.hydrate`, in the client entry, with the options the script got:

```ts
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as BrowserHost from "effect/ui/html/BrowserHost";

import * as FuseColorScheme from "@elmeragroup/fuse-effect/color-scheme";

const container = document.getElementById("app");
if (container !== null) {
  Layer.launch(Layer.provide(BrowserHost.mount(App, {}, container), FuseColorScheme.layer())).pipe(
    Effect.runFork
  );
}
```

Provide one layer per document. A second layer keeps its own color-scheme state, so a `set` through one does not reach the other's readers.

A component reads the scheme with the `onChange` subscription and sets it with the `set` command:

```ts
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import * as FuseColorScheme from "@elmeragroup/fuse-effect/color-scheme";

const Message = UiSchema.TaggedEnum({ Changed: { state: FuseColorScheme.State }, PickedDark: {} });

const SchemeToggle = Html.component({
  name: "SchemeToggle",
  model: FuseColorScheme.State,
  message: Message,
}).make({
  init: () => FuseColorScheme.initialState(),
  update: {
    Changed: (_, { state }) => state,
    PickedDark: ($) => $.run(FuseColorScheme.set("dark")),
  },
  view: (h, scheme) =>
    h.button
      .attr("type", "button")
      .on("click", Message.PickedDark())
      .children(`Dark (now ${scheme.resolvedColorScheme ?? scheme.colorScheme})`),
  subscriptions: () => [FuseColorScheme.onChange((state) => Message.Changed({ state }))],
});
```

Import the entry as a namespace, such as `FuseColorScheme`, so it leaves the `ColorScheme` type of `@elmeragroup/fuse-effect/theme` free. Without the layer, `onChange` sends nothing and `set` does nothing, and in development the first of them warns once.

## Right-to-left

A right-to-left app sets `dir="rtl"` on `<html>`. In the browser, a popup places a logical `side` such as `inline-end` by the CSS `direction` of its positioner, and the Left and Right arrow keys of a component such as Tabs, a horizontal Slider or DropdownMenu follow the CSS `direction` of its element. An app that renders only in the browser needs no provider.

A server cannot read the CSS `direction`, so a server-rendered app also wraps its view in the kit's `DirectionProvider` with `direction: "rtl"`. The provider comes with the `effect` peer. Without it the server draws markup that depends on the direction left-to-right, and the browser corrects it after mount. A horizontal Slider at 25 on a 0 to 100 scale has its thumb 25% from the left in the server HTML and moves to 75% after mount. With the provider the server HTML has 75%. The provider writes no `dir`, so the app sets both:

```ts
import type * as Html from "effect/ui/html/Html";
import { DirectionProvider } from "effect/ui/kit";

const page = <Msg>(h: Html.H<Msg>) =>
  DirectionProvider(h, {
    props: { direction: "rtl" },
    view: (directionProvider) => h.div.attr("dir", directionProvider.direction).children("مرحبا"),
  });
```

A component that reads the provider, such as Tabs or a horizontal Slider, takes its direction ahead of the CSS `direction`, so give the provider the direction that `dir` has.

`LocaleProvider` picks the strings and sets no direction.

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

Icons, illustrations, emoji, flags, the DataTable entries, the chart entry and the color-scheme entry are subpath-only.

## Two filter bars over one state

A page can draw one filter bar for phones and one for desktop over the same `DataTableFilter.State`, and show one of them with CSS. Give each `DataTableFilter.view` its own `key`. The key names the view in the state, so an overlay opens only in the bar the user pressed. In this example, `phone-only` and `desktop-only` are the app's own classes, and each hides its bar with `display: none` on the other screen size.

```ts
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { Button } from "@elmeragroup/fuse-effect/button";
import * as DataTableFilter from "@elmeragroup/fuse-effect/data-table-filter";

type Order = { readonly customer: string; readonly amount: number };

const fields = DataTableFilter.fields<Order>()({
  customer: { kind: "text", label: "Customer" },
  amount: { kind: "number", label: "Amount" },
});

const Message = UiSchema.TaggedEnum({ Filter: { intent: DataTableFilter.Intent } });

const OrderFilters = Html.component({
  name: "OrderFilters",
  model: Schema.Struct({ filter: DataTableFilter.State }),
  message: Message,
}).make({
  init: () => ({ filter: DataTableFilter.makeState(fields) }),
  update: {
    Filter: ($, { intent }) =>
      $.evolve({ filter: DataTableFilter.update(fields, $.model.filter, intent).state }),
  },
  view: (h, { filter }) => {
    const bar = (key: "phone" | "desktop") =>
      DataTableFilter.view(
        h,
        { key, fields, state: filter, toMsg: (intent) => Message.Filter({ intent }) },
        (parts) => parts.bar()
      );
    return h.div.children(
      h.div.class("phone-only").children(bar("phone")),
      h.div.class("desktop-only").children(bar("desktop")),
      Button(h, {
        onPress: Message.Filter({ intent: DataTableFilter.Intent.EditRequested({ fieldId: "amount" }) }),
      }).children("Filter by amount")
    );
  },
});
```

`EditRequested` opens the editor in the bar whose overlay is open, else in the first bar that is not hidden with `display: none`. A press on a button, as here, can close the open overlay before the message arrives, and the editor then opens in that first bar. Pass `view: "desktop"` to choose one.

When the bar with the open overlay is hidden or leaves the page, the overlay moves to the bar that shows and keeps what the user typed.

A state saved with an open overlay before this key existed decodes with `view: null`. The overlay then opens in the first bar that shows.

## License

MIT. The package also ships the third-party notices for the Phosphor icon paths and the Twemoji artwork.

## Server tables

Set `sorting: { manual: true }` to keep rows in server order. Sort buttons still update the requested sort. Set `pagination: { manual: true }` independently to supply one page and its total. With client paging, sorting and applying filters reset the page. With manual paging, reset the requested index and cursor in the host when the sort or applied filters change.

For server filtering, omit `Source.filter` and pass only `serverFacets` to the filter view. Filter and sort the whole result before paging, break ties with a stable row ID and agree on a time zone for calendar dates. Compute each facet with all filters except its own. Omit unknown facets. Keep cursors in the host and ignore stale responses. When a smaller total sets `snapshot.refetch`, move the requested page index there and fetch that page.

### Share the query and page schemas

Import `@elmeragroup/fuse-effect/data-table-contract` on either side of the request. It loads without Effect UI or TanStack Table. Keep the row schema and field policy in a shared module. A computed filter ID such as `large` can name a server predicate even when the row has no such property.

```ts
import * as Schema from "effect/Schema";

import { makePage, makeQuery } from "@elmeragroup/fuse-effect/data-table-contract";

export const Status = Schema.Literals(["open", "paid"]);
export const Order = Schema.Struct({
  id: Schema.String,
  status: Status,
  amount: Schema.FiniteFromString,
});
export const policy = {
  status: { kind: "option", options: Status.literals.map((value) => ({ value })) },
  amount: { kind: "number" },
  large: { kind: "boolean", toggle: true },
} as const;

export const Query = makeQuery({ sortIds: ["amount"], fields: policy, maxPageSize: 100 });
export const Page = makePage({ row: Order, fields: policy });
```

Decode the request with `Schema.decodeUnknownEffect(Query)`. A bad entry rejects the entire query. Reserve `DataTableFilter.parseColumnFilters` for restoring saved filters or URL parameters where dropping stale entries is useful. Map `large` to the same rule the label describes, here an amount above 10,000 kroner. Encode the response with `Schema.encodeEffect(Page)`. Return `{ kind: "known", pageCount: 0 }` for zero pages or `{ kind: "unknown", hasMore }` for cursor paging.

In the client, choose the column order and localized labels explicitly. Send the requested page from the model, even when the snapshot shows a different page. Send only applied filters.

```ts
import * as Schema from "effect/Schema";

import * as DataTable from "@elmeragroup/fuse-effect/data-table";
import * as DataTableFilter from "@elmeragroup/fuse-effect/data-table-filter";

import { Order, Page, Query, Status, policy } from "./orders";

const labels = { open: "Åpen", paid: "Betalt" } satisfies Record<typeof Status.Type, string>;
const orders = DataTable.define<typeof Order.Type>()({
  getRowId: (order) => order.id,
  columns: [
    { id: "id", name: "Ordre", sortable: false },
    { id: "status", name: "Status", sortable: false, accessor: (order) => labels[order.status] },
    { id: "amount", name: "Beløp", header: DataTable.sortHeader, cell: DataTable.number() },
  ],
  sorting: { manual: true },
  pagination: { manual: true },
});
const fields = DataTableFilter.fields<typeof Order.Type>()({
  status: {
    ...policy.status,
    label: "Status",
    options: policy.status.options.map(({ value }) => ({ value, label: labels[value] })),
  },
  amount: { ...policy.amount, label: "Beløp" },
  large: { ...policy.large, label: "Over 10 000 kr" },
});

const request = (table: DataTable.State, filter: DataTableFilter.State) =>
  Schema.encodeEffect(Query)({
    pagination: table.pagination,
    sorting: table.sorting,
    filters: filter.filters,
  });

const show = (table: DataTable.State, page: typeof Page.Type) => ({
  snapshot: DataTable.derive(orders, { data: page.data, total: page.total }, table),
  filterProps: { fields, serverFacets: page.facets },
});
```

Decode the response with `Schema.decodeUnknownEffect(Page)` before calling `show`. The row codec reads the wire amount as a string and supplies a number to the table. Pass `filterProps` to `DataTableFilter.view` alongside its state and message callback.
