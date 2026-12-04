import { describe, expect, it } from "vitest";

import { alertDialogStrings } from "@elmeragroup/fuse-core/components/alert-dialog/intl/index";

import { SUPPORTED_LOCALES } from "../../../test/locale-matrix";

describe("alert-dialog dictionary", () => {
  it("carries no key beyond the one row owned by AlertDialog", () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(Object.keys(alertDialogStrings.getStringsForLocale(locale)), locale).toEqual(["cancel"]);
    }
  });
});
