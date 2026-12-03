import { describe, expect, it } from "vitest";

import { instanceIds, local, svgArt, svgValueText, url } from "./svg-art";

// Unit under test: how a drawn instance names the ids its drawing defines. Oracle: the URL fragment
// grammar an unquoted `url()` accepts, written out here: an id and its reference must agree, and a
// caller's key may not end the `url()` or split it.
describe("svg art ids", () => {
  const mask = local("mask");
  const art = svgArt({ mask: url(mask) }, ["mask", { id: mask }]);

  it("finds an id the root refers to before the defs", () => {
    expect(art.firstId).toBe("mask");
  });

  it("names the root's reference and the definition alike, with a caller key encoded", () => {
    const ids = instanceIds("invoice (2026)");
    expect(svgValueText(url(mask), ids)).toBe("url(#mask-invoice_20__28_2026_29_)");
    expect(svgValueText(mask, ids)).toBe("mask-invoice_20__28_2026_29_");
  });

  it("keeps a plain key and leaves a drawing drawn once unchanged", () => {
    expect(svgValueText(mask, instanceIds("_R_1_"))).toBe("mask-_R_1_");
    expect(svgValueText(url(mask), instanceIds(undefined))).toBe("url(#mask)");
  });
});
