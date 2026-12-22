/**
 * Unit under test: RangeCalendar's days under a pointer that rests while the keyboard pages, in
 * every engine. Both engines report the pointer entering the day drawn under it, each with its own
 * events, and React passes on only WebKit's. Oracle: the day the keys moved to, by hand.
 */
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { withLocale } from "../../../test/locale-matrix";
import { pointerEntering } from "../../../test/resting-pointer";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import "../../temporal-polyfill";
import { RangeCalendar } from "./index";

it("ends a range on the day Page Down moved to, not on the day drawn under a resting pointer", async () => {
  const ranges: string[] = [];
  renderThemed(
    withLocale(
      "en-US",
      <>
        <RangeCalendar.Root
          aria-label="Stay"
          defaultValue={{
            start: Temporal.PlainDate.from("2026-10-01"),
            end: Temporal.PlainDate.from("2026-10-02"),
          }}
          onValueChange={({ start, end }) => ranges.push(`${start.toString()}..${end.toString()}`)}>
          <RangeCalendar.Months />
        </RangeCalendar.Root>
        <button type="button">After</button>
      </>
    )
  );
  // The third Tuesday of the grid, where November shows the 17th.
  await userEvent.click(roleNamed("button", "Tuesday, October 13, 2026"));
  const entering = pointerEntering("Tuesday, November 17, 2026");
  await userEvent.keyboard("{PageDown}");
  await expect.element(page.getByRole("button", { name: /^Friday, November 13, 2026/u })).toHaveFocus();
  await entering;

  roleNamed("button", "After").focus();
  await expect.poll(() => ranges).toEqual(["2026-10-13..2026-11-13"]);
});
