import type * as React from "react";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { createRequire } from "node:module";
import type * as ReactServer from "react-dom/server";

const theme = { identity: "neutral", brand: "fkas", segment: "private" };
const series = { label: "Value", color: "chart-1" };
const cartesian = { data: [{ month: "Jan", amount: 1 }], xKey: "month", config: { amount: series } };
const categories = {
  data: [{ month: "Jan", amount: 1 }],
  nameKey: "month",
  valueKey: "amount",
  config: { Jan: series },
};
const time = Date.UTC(2025, 0, 1);
const itemProps = {
  // Base UI increments a process-global option counter when the consumer omits the ID.
  "Autocomplete.Item": { id: "option" },
  "Combobox.Item": { id: "option" },
  "Command.Item": { id: "option" },
};
const standaloneProps = {
  ThemeProvider: { theme },
  ThemeScope: { theme },
  LocaleProvider: { locale: "en-US" },
  PhoneNumberField: { defaultCountryCode: "NO", value: "+4741234567" },
  Code: { code: "const a = 1" },
  BrandLogo: { brand: theme.brand },
  "Alert.Icon": { variant: "info" },
  "Timeline.Time": { date: "2025-01-01" },
  "DataTable.Date": { value: new Date(time) },
  "DataTable.DateTime": { value: new Date(time) },
  "DataTable.Currency": { value: 1, currency: "NOK" },
  Sparkline: { "aria-label": "Value", locale: "en-US", data: [1, 2] },
  "ClockChart.Root": {
    "aria-label": "Value",
    data: [{ time, amount: 1 }],
    config: cartesian.config,
    xKey: "time",
    cycle: "day",
    interval: "hour",
    now: time,
  },
  "ScatterChart.Root": {
    "aria-label": "Value",
    data: [{ x: 1, y: 2, series: "amount" }],
    config: cartesian.config,
    xKey: "x",
    yKey: "y",
    seriesKey: "series",
  },
  "LiveLineChart.Root": { "aria-label": "Value", data: [{ time, value: 1 }] },
  Meter: { value: 50 },
  Slider: { defaultValue: 50 },
  "Pagination.Root": { count: 3 },
  "Chart.Root": cartesian,
  "LineChart.Root": cartesian,
  "AreaChart.Root": cartesian,
  "BarChart.Root": cartesian,
  "PieChart.Root": categories,
  "RadialChart.Root": categories,
  "GaugeChart.Root": { max: 5, value: 1 },
  "RadarChart.Root": { data: cartesian.data, nameKey: "month", config: cartesian.config },
};

/** ESM namespaces contain arbitrary exports. Narrow each candidate at the rendering boundary. */
export const PackedModule = Schema.Record(Schema.String, Schema.Unknown);
type Candidate = React.ComponentType<React.Attributes & { locale?: string; timeZone?: string }>;
const isComponent = Schema.is(
  Schema.declare(
    (value): value is Candidate =>
      Predicate.isFunction(value) || (Predicate.isObject(value) && "$$typeof" in value)
  )
);
const isNamespace = Schema.is(PackedModule);

const fixtures = new Map(Object.entries({ ...standaloneProps, ...itemProps }));

/** Use the renderer's own React instance, including when the two lockfiles disagree. */
export function serverRenderer(directory: string, entry: typeof PackedModule.Type) {
  const provider = entry.LocaleProvider;
  if (!isComponent(provider)) throw new Error("React root has no LocaleProvider");
  const locale = provider;
  const require = createRequire(directory + "/package.json");
  // SAFETY: both modules are resolved from this revision's frozen React install.
  const { createElement } = require("react") as typeof React;
  // SAFETY: react-dom/server is the React peer paired with that install.
  const { renderToStaticMarkup } = require("react-dom/server") as typeof ReactServer;
  return (exports: typeof PackedModule.Type) => {
    const result: Record<string, string> = {};
    function visit(namespace: typeof PackedModule.Type, prefix: string) {
      for (const [part, value] of Object.entries(namespace)) {
        if (!/^[A-Z]/u.test(part)) continue;
        const name = prefix + part;
        if (!isComponent(value)) {
          if (isNamespace(value)) visit(value, name + ".");
          continue;
        }
        // CheckboxItem and RadioItem are callable namespaces with their own styled parts.
        if (Predicate.isFunction(value)) visit({ ...value }, name + ".");
        const render = (wrapper?: Candidate) => {
          const child = createElement(value, { key: name, ...fixtures.get(name) });
          const children = wrapper
            ? createElement(wrapper, { key: prefix, ...fixtures.get(prefix + "Root") }, child)
            : child;
          return renderToStaticMarkup(createElement(locale, { locale: "en-US", timeZone: "UTC" }, children));
        };
        try {
          result[name] = render();
        } catch (cause) {
          // A matching exception in both revisions would hide a broken fixture.
          const root = part !== "Root" && isComponent(namespace.Root) ? namespace.Root : undefined;
          if (Object.hasOwn(standaloneProps, name) || (!root && fixtures.has(name)))
            throw new Error("Failed to render " + name + ": " + String(cause), { cause });
          // Preserve errors for parts which also need a table model, Item or other application context.
          result[name] = "error: " + String(cause);
          if (root) {
            try {
              result[name + " in Root"] = render(root);
            } catch (nested) {
              if (Object.hasOwn(itemProps, name))
                throw new Error("Failed to render " + name + " in Root: " + String(nested), {
                  cause: nested,
                });
              result[name + " in Root"] = "error: " + String(nested);
            }
          }
        }
      }
    }
    visit(exports, "");
    return result;
  };
}
