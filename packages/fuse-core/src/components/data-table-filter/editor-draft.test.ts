import { expect, it } from "vitest";

import { changeDraftOperator, followFilter } from "./editor-draft";

const draft = { operator: "contains", values: ["  fjell "] } as const;
const seen = { kind: "text", operator: "contains", values: ["nord"] } as const;

it("keeps an unfinished edit over an equal copy of the starting filter", () => {
  expect(followFilter("text", draft, seen, { kind: "text", operator: "contains", values: ["nord"] })).toBe(
    "filterUnchanged"
  );
});

it("recognizes the trimmed write of an untrimmed text draft", () => {
  expect(followFilter("text", draft, seen, { kind: "text", operator: "contains", values: ["fjell"] })).toBe(
    "draftMatches"
  );
});

it("drops a draft when the host applies the same text with a different operator", () => {
  expect(followFilter("text", draft, seen, { kind: "text", operator: "startsWith", values: ["fjell"] })).toBe(
    "replaceDraft"
  );
});

it.each([true, false])("extends a number to the known upper bound and keeps edited at %s", (edited) => {
  const amount = { operator: "is", values: [35], edited } as const;
  expect(changeDraftOperator("number", amount, "isBetween", [10, 90])).toEqual({
    operator: "isBetween",
    values: [35, 90],
    edited,
  });
});
