/**
 * Filter summaries, their list order, the cap and the dictionary, checked against handwritten
 * expectations in the unit project.
 */
import { describe, expect, it } from "vitest";

import { OPERATORS } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { summarize } from "@elmeragroup/fuse-core/components/data-table-filter/filter-summary";
import { enUS } from "@elmeragroup/fuse-core/components/data-table-filter/intl/en-US";
import { fiFI } from "@elmeragroup/fuse-core/components/data-table-filter/intl/fi-FI";
import { nbNO } from "@elmeragroup/fuse-core/components/data-table-filter/intl/nb-NO";
import { svSE } from "@elmeragroup/fuse-core/components/data-table-filter/intl/sv-SE";
import { operatorKey } from "@elmeragroup/fuse-core/components/data-table-filter/operator-keys";
import {
  matchOptions,
  OPTION_LIMIT,
  snapshotOrder,
} from "@elmeragroup/fuse-core/components/data-table-filter/option-list";

import type { OptionFilterField } from "./filter-fields";

const STATUS: OptionFilterField = {
  kind: "option",
  label: "Status",
  options: [
    { value: "draft", label: "Draft" },
    { value: "paid", label: "Paid" },
    { value: "pending", label: "Pending" },
    { value: "overdue", label: "Overdue" },
    { value: "canceled", label: "Canceled" },
  ],
};

const plain = {
  moreValues: (count: string) => `+${count}`,
  quoted: (text: string) => `“${text}”`,
  yes: "Yes",
  no: "No",
};

describe("summarize", () => {
  it("lists up to two option labels, and the bare count of the rest apart from them", () => {
    expect(summarize({ kind: "option", operator: "is", values: ["paid"] }, STATUS, "en-US", plain)).toEqual({
      text: "Paid",
      full: "Paid",
    });
    expect(
      summarize(
        { kind: "option", operator: "isAnyOf", values: ["paid", "pending", "overdue"] },
        STATUS,
        "en-US",
        plain
      )
    ).toEqual({ text: "Paid, Pending", more: "+1", full: "Paid, Pending, Overdue" });
  });

  it("names a repeated option value by its first label", () => {
    const repeated: OptionFilterField = {
      kind: "option",
      label: "Status",
      options: [
        { value: "paid", label: "Paid" },
        { value: "paid", label: "Settled" },
      ],
    };
    expect(
      summarize({ kind: "option", operator: "is", values: ["paid"] }, repeated, "en-US", plain).text
    ).toBe("Paid");
  });

  it("quotes text and formats a number range and a date in the locale", () => {
    expect(
      summarize({ kind: "text", operator: "contains", values: ["nord"] }, STATUS, "en-US", plain).text
    ).toBe("“nord”");
    const amount = {
      kind: "number",
      label: "Amount",
      format: { style: "currency", currency: "NOK", maximumFractionDigits: 0 },
    } as const;
    expect(
      summarize({ kind: "number", operator: "isBetween", values: [100, 500] }, amount, "en-US", plain).text
    ).toBe("NOK\u00a0100–500");
    const created = { kind: "date", label: "Created" } as const;
    expect(
      summarize({ kind: "date", operator: "is", values: ["2026-10-02"] }, created, "en-US", plain).text
    ).toBe("Oct 2, 2026");
  });

  it("names a boolean by the dictionary's yes and no, or by the field's own labels", () => {
    expect(
      summarize(
        { kind: "boolean", operator: "is", values: [true] },
        { kind: "boolean", label: "Rush" },
        "en-US",
        plain
      ).text
    ).toBe("Yes");
    expect(
      summarize(
        { kind: "boolean", operator: "is", values: [false] },
        { kind: "boolean", label: "Rush", falseLabel: "Standard" },
        "en-US",
        plain
      ).text
    ).toBe("Standard");
  });

  it("formats the more count and the list in the locale", () => {
    const norwegian: OptionFilterField = {
      ...STATUS,
      options: [
        { value: "paid", label: "Betalt" },
        { value: "pending", label: "Venter" },
        { value: "overdue", label: "Forfalt" },
      ],
    };
    const quoted = { ...plain, quoted: (text: string) => `«${text}»` };
    expect(
      summarize(
        { kind: "option", operator: "isAnyOf", values: ["paid", "pending", "overdue"] },
        norwegian,
        "nb-NO",
        quoted
      )
    ).toEqual({ text: "Betalt, Venter", more: "+1", full: "Betalt, Venter, Forfalt" });
  });
});

describe("snapshotOrder", () => {
  const counts = new Map([
    ["draft", 2],
    ["paid", 9],
    ["pending", 4],
    ["overdue", 4],
    ["canceled", 0],
  ]);

  it("puts picked values first in config order, then the rest in config order", () => {
    const order = snapshotOrder(STATUS, ["pending", "draft"], counts);
    expect(order.pinned.map((option) => option.value)).toEqual(["draft", "pending"]);
    expect(order.rest.map((option) => option.value)).toEqual(["paid", "overdue", "canceled"]);
  });

  it("orders the rest by count with config order between equal counts", () => {
    const order = snapshotOrder({ ...STATUS, order: "count" }, [], counts);
    expect(order.rest.map((option) => option.value)).toEqual([
      "paid",
      "pending",
      "overdue",
      "draft",
      "canceled",
    ]);
  });
});

describe("matchOptions", () => {
  const contains = (text: string, query: string) => text.toLowerCase().includes(query.toLowerCase());
  const order = snapshotOrder(STATUS, [], undefined);

  it("caps the rows and says more match", () => {
    const capped = matchOptions(order, "", contains, 3);
    expect(capped.rest.map((option) => option.value)).toEqual(["draft", "paid", "pending"]);
    expect(capped.more).toBe(true);
  });

  it("says nothing more when the matches fill the cap exactly", () => {
    const exact = matchOptions(order, "e", contains, 3);
    // Draft has no "e"; Pending, Overdue and Canceled do.
    expect(exact.rest.map((option) => option.value)).toEqual(["pending", "overdue", "canceled"]);
    expect(exact.more).toBe(false);
  });

  it("matches every option for an empty query, and caps lists at 50 rows", () => {
    expect(matchOptions(order, "  ", contains, 10).rest).toHaveLength(5);
    expect(OPTION_LIMIT).toBe(50);
  });
});

describe("dictionary", () => {
  // Cross-check: the operator table and the four dictionaries must agree on every row.
  const operatorRows = Object.entries(OPERATORS).flatMap(([kind, table]) =>
    Object.keys(table).map((operator) => `${kind}.${operator}`)
  );

  it.each([
    ["en-US", enUS],
    ["fi-FI", fiFI],
    ["nb-NO", nbNO],
    ["sv-SE", svSE],
  ] as const)("%s has a row for every operator", (_locale, rows) => {
    const missing = operatorRows.filter((key) => !Object.hasOwn(rows, key));
    expect(missing).toEqual([]);
  });

  it("names an operator by its own kind's row, and not by another kind's", () => {
    expect(operatorKey("number", "isBetween")).toBe("number.isBetween");
    expect(operatorKey("boolean", "isNot")).toBe("boolean.isNot");
    expect(operatorKey("text", "isBetween")).toBeUndefined();
    expect(operatorKey("option", "includes")).toBeUndefined();
  });

  it("names a value list's search in each locale", () => {
    expect(nbNO.searchValues({ field: "Status" })).toBe("Søk i Status");
    expect(svSE.quoted({ text: "nord" })).toBe("”nord”");
    expect(nbNO.quoted({ text: "nord" })).toBe("«nord»");
  });
});
