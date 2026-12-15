import { expect, it } from "vitest";

import { filterChips, ghostAfterWrite, refillGhost } from "./filter-chips";
import type { FilterFieldMap } from "./filter-fields";

const fields: FilterFieldMap<unknown> = {
  customer: { kind: "text", label: "Customer" },
  amount: { kind: "number", label: "Amount" },
  status: {
    kind: "option",
    label: "Status",
    options: [
      { value: "paid", label: "Paid" },
      { value: "pending", label: "Pending" },
    ],
  },
};

const customer = { id: "customer", value: { kind: "text", operator: "contains", values: ["nord"] } } as const;
const amount = { id: "amount", value: { kind: "number", operator: "is", values: [40] } } as const;
const paid = { id: "status", value: { kind: "option", operator: "is", values: ["paid"] } } as const;
const pending = { id: "status", value: { kind: "option", operator: "is", values: ["pending"] } } as const;

it("keeps the emptied chip's index across another write and restores the new value there", () => {
  const ghost = ghostAfterWrite([customer, paid, amount], [customer, amount], "status", null);
  expect(ghost).toEqual({ value: paid.value, index: 1 });
  const kept = ghostAfterWrite([customer, amount], [amount, customer], "status", ghost);
  // React skips its ghost update when the same object comes back.
  expect(kept).toBe(ghost);
  const refill = [amount, customer, pending];
  expect(refillGhost([amount, customer], refill, "status", kept)).toEqual([amount, pending, customer]);
  expect(ghostAfterWrite([amount, customer], refill, "status", kept)).toBeNull();
});

it("keeps a chip where the table already restored it while the editor still shows a ghost", () => {
  const ghost = { value: paid.value, index: 0 };
  expect(refillGhost([customer, paid], [customer, pending], "status", ghost)).toEqual([customer, pending]);
});

it("shows the ghost between the chips that surrounded the emptied filter", () => {
  const ghost = { id: "status", value: paid.value, index: 1 };
  expect(filterChips([customer, amount], (id) => fields[id], ghost)).toEqual([
    { id: "customer", field: fields.customer, value: customer.value, ghost: false },
    { id: "status", field: fields.status, value: paid.value, ghost: true },
    { id: "amount", field: fields.amount, value: amount.value, ghost: false },
  ]);
});

it("hides the ghost behind an applied filter and shows it last when the list shrinks past its index", () => {
  const ghost = { id: "status", value: paid.value, index: 2 };
  expect(filterChips([customer, amount, pending], (id) => fields[id], ghost)).toEqual([
    { id: "customer", field: fields.customer, value: customer.value, ghost: false },
    { id: "amount", field: fields.amount, value: amount.value, ghost: false },
    { id: "status", field: fields.status, value: pending.value, ghost: false },
  ]);
  expect(filterChips([amount], (id) => fields[id], ghost)).toEqual([
    { id: "amount", field: fields.amount, value: amount.value, ghost: false },
    { id: "status", field: fields.status, value: paid.value, ghost: true },
  ]);
});
