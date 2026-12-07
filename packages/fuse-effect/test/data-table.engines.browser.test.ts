// The DataTable's date cells in Chromium and WebKit. Unit under test: the `date` and `dateTime`
// cell renderers drawn through `DataTable.view`. Oracle: React Fuse's
// `data-table.engines.browser.test.tsx`, whose CLDR 48 table gives the medium date and the short
// time each locale writes, and React Fuse's `DataTable.Date` and `DataTable.DateTime`, whose style
// defaults hold for a style passed as `undefined`. Every space is U+00A0.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import "../dist/styles.css";
import * as DataTable from "../src/data-table";
import { SupportedLocaleSchema } from "../src/locale-provider";
import { mountEffect } from "./mount";

type Placed = { readonly id: string; readonly at: Date };

const PLACED: ReadonlyArray<Placed> = [{ id: "1", at: new Date(Date.UTC(2026, 8, 30, 14, 5)) }];

const Dates = DataTable.define<Placed>()({
  getRowId: (row) => row.id,
  columns: [
    { id: "at", name: "Date", cell: DataTable.date({ dateStyle: undefined, timeZone: "UTC" }) },
    {
      id: "time",
      name: "Date and time",
      accessor: (row) => row.at,
      cell: DataTable.dateTime({ dateStyle: undefined, timeStyle: undefined, timeZone: "UTC" }),
    },
  ],
});

const DateCells = Html.component({
  name: "DataTableDateCells",
  props: Schema.Struct({ locale: SupportedLocaleSchema }),
  model: Schema.Struct({ table: DataTable.State }),
  message: Schema.Never,
}).make({
  init: () => ({ table: DataTable.makeState() }),
  update: ($) => $.model,
  view: (h, model) =>
    DataTable.view(
      h,
      {
        definition: Dates,
        snapshot: DataTable.derive(Dates, { data: PLACED }, model.table),
        toMsg: () => {
          throw new Error("the date cells send nothing");
        },
        locale: h.props.locale,
      },
      (parts) => parts.content({ label: "Placed" })
    ),
});

describe("DataTable date cells in this engine", () => {
  it.each([
    ["en-US", "Sep\u00a030,\u00a02026", "Sep\u00a030,\u00a02026,\u00a02:05\u00a0PM"],
    ["nb-NO", "30.\u00a0sep.\u00a02026", "30.\u00a0sep.\u00a02026,\u00a014:05"],
  ] as const)(
    "writes %s's medium date and short time for styles passed as undefined",
    async (locale, date, dateTime) => {
      mountEffect((container, key) => BrowserHost.mount(DateCells, { locale }, container, { key }));
      await expect.element(page.getByRole("cell").first()).toBeInTheDocument();
      expect(
        page
          .getByRole("cell")
          .elements()
          .map((cell) => cell.textContent)
      ).toEqual([date, dateTime]);
    }
  );
});
