import { describe, expect, it } from "vitest";

import { popoverInfoButtonStrings } from "@elmeragroup/fuse-core/components/popover-info-button/intl/index";

import { SUPPORTED_LOCALES } from "../../../test/locale-matrix";

describe("popover-info-button dictionary", () => {
  it("carries no key beyond the row owned by PopoverInfoButton", () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(Object.keys(popoverInfoButtonStrings.getStringsForLocale(locale)), locale).toEqual([
        "moreInformation",
      ]);
    }
  });
});
