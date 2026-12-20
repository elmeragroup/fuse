// A right-to-left Link's marked icon in a scroll box, in Chromium and WebKit. WebKit places the
// absolutely placed icon at its static position, after the word, unless the recipe's right-to-left
// arms place it.
import { describe, it } from "vitest";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { expectIconBesideTextAsBoxScrolls } from "../../../test/link-scroll-icon";
import type { ScrollIconCase } from "../../../test/link-scroll-icon";

describe("Link icon in a right-to-left scroll container", () => {
  it.each<ScrollIconCase>([
    { page: "rtl", paragraph: "inherited", side: "inline-end", before: "קראו את", label: "מאמרי העזרה" },
    { page: "rtl", paragraph: "inherited", side: "inline-start", before: "קראו את", label: "מאמרי העזרה" },
    { page: "rtl", paragraph: "ltr", side: "inline-end", before: "Read the", label: "help articles" },
    { page: "rtl", paragraph: "ltr", side: "inline-start", before: "Read the", label: "help articles" },
  ])(
    "keeps an $side icon beside its text as the box scrolls, in a $page box with an $paragraph paragraph",
    async (row) => {
      await expectIconBesideTextAsBoxScrolls(row);
    }
  );
});
