import { describe, expect, it } from "vitest";

import { breadcrumbStrings } from "@elmeragroup/fuse-core/components/breadcrumb/intl/index";

import { SUPPORTED_LOCALES } from "../../../test/locale-matrix";

describe("breadcrumb dictionary", () => {
  it("carries no key beyond the two rows owned by Breadcrumb", () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(Object.keys(breadcrumbStrings.getStringsForLocale(locale)).sort(), locale).toEqual([
        "landmark",
        "more",
      ]);
    }
  });
});
