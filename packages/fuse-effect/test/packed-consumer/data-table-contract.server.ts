// The packed entry's transitive imports include emitted core modules, which a
// source import rule cannot see. Run in a fresh process before loading any UI.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    assert.doesNotMatch(specifier, /^(?:effect\/ui|@tanstack\/table-core)(?:\/|$)/u);
    return nextResolve(specifier, context);
  },
});

const { Query, Page } = await import("./orders.ts");
const Schema = await import("effect/Schema");

const request = Schema.decodeSync(Query)({
  pagination: { pageIndex: 0, pageSize: 20 },
  sorting: [],
  filters: [{ id: "large", value: { kind: "boolean", operator: "is", values: [true] } }],
});
assert.equal(request.filters[0]?.id, "large");
assert.deepEqual(Schema.decodeSync(Page)({ data: [], total: { kind: "known", pageCount: 0 } }).data, []);
