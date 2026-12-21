// Unit under test: the lookup every chart keeps its derived model in. Oracle: the rule its module
// states, that a chart whose own inputs stay the same gets the same object, which redraws nothing.
import { expect, it } from "vitest";

import { createKept } from "../src/internal/chart-kept";

it("keeps a steady chart's model while another chart on its data changes on every render", () => {
  const data = [{ month: "Jan", kwh: 3 }];
  const kept = createKept<typeof data, object>(new WeakMap());
  const steady = kept(data, "steady", [], () => ({}));
  const drawn = Array.from({ length: 12 }, (_, render) => {
    kept(data, `busy ${String(render)}`, [], () => ({}));
    return kept(data, "steady", [], () => ({}));
  });
  expect(drawn.every((model) => model === steady)).toBe(true);
});
