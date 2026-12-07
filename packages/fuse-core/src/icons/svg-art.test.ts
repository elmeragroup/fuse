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

  it("gives each key its own id, even a key written as another's encoding", () => {
    const keys = ["invoice.2026", "invoice_2e_2026", "invoice:2026", "invoice_3a_2026", "_R_1_"];
    expect(new Set(keys.map((key) => instanceIds(key)(mask))).size).toBe(keys.length);
  });

  it("keeps a plain key, doubles an underscore, and leaves a drawing drawn once unchanged", () => {
    expect(svgValueText(mask, instanceIds("R-1"))).toBe("mask-R-1");
    expect(svgValueText(mask, instanceIds("_R_1_"))).toBe("mask-__R__1__");
    expect(svgValueText(url(mask), instanceIds(undefined))).toBe("url(#mask)");
  });
});
