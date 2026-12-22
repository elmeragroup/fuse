/**
 * Unit under test: RangeCalendar's Root over Calendar's parts in Chromium, through roles, names
 * and data attributes. Oracles: React Aria RangeCalendar's behavior for keyboard anchoring and its
 * one-day focus step, Escape and range-end names; the rules of React Aria's `useRangeCalendarState`
 * and `useRangeCalendar` for the swap, narrowing around the anchor, and commit on blur and outside
 * press, worked out by hand; and printed 2026 calendars. Every scenario runs under a clock frozen at
 * local noon on June 15, 2030, outside every month the scenarios show.
 */
import { useState } from "react";
import type { ComponentProps, ReactElement } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import "../../../dist/styles.css";
import "../../../dist/themes.css";
import { expectRenderTypeError } from "../../../test/caught-error";
import { withLocale } from "../../../test/locale-matrix";
import { faceOf, systemFace, withForcedColors } from "../../../test/media-emulation";
import { glyphInkContrast } from "../../../test/screenshot-pixels";
import { renderThemed, roleNamed } from "../../../test/themed-browser-render";
import "../../temporal-polyfill";
import { RangeCalendar } from "./index";
import type { RangeCalendarRootProps } from "./range-calendar";

beforeEach(() => {
  vi.setSystemTime(new Date("2030-06-15T12:00:00"));
});

afterEach(() => {
  vi.useRealTimers();
});

type PartsProps = RangeCalendarRootProps & {
  months?: ComponentProps<typeof RangeCalendar.Months>["children"];
};

function Parts({ months, ...props }: PartsProps): ReactElement {
  return (
    <RangeCalendar.Root aria-label="Stay" {...props}>
      <RangeCalendar.Header>
        <RangeCalendar.DecrementMonth />
        <RangeCalendar.VisibleRangeHeading />
        <RangeCalendar.IncrementMonth />
      </RangeCalendar.Header>
      <RangeCalendar.Months>{months}</RangeCalendar.Months>
    </RangeCalendar.Root>
  );
}

/** A range calendar printing each range it reports, with the reason and validation error. */
function Harness({ cancel, ...props }: PartsProps & { cancel?: (reason: string) => boolean }): ReactElement {
  const [value, setValue] = useState("unchanged");
  return (
    <>
      <button type="button">Before</button>
      <Parts
        {...props}
        onValueChange={(next, details) => {
          if (cancel?.(details.reason) === true) {
            details.cancel();
          }
          setValue(
            `${next.start.toString()}..${next.end.toString()} ${details.reason} ${String(details.getValidationError())}`
          );
        }}
      />
      <button type="button">After</button>
      <p>Outside text</p>
      <p onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
        Text that stops presses
      </p>
      <output aria-label="Committed value">{value}</output>
    </>
  );
}

function mount(node: ReactElement): ReturnType<typeof renderThemed> {
  return renderThemed(withLocale("en-US", node));
}

const committed = () => page.getByRole("status", { name: "Committed value" });

async function expectFocusOnDay(name: string): Promise<void> {
  await expect.element(page.getByRole("button", { name, exact: true })).toHaveFocus();
}

/** Put keyboard focus on one day without a pointer over the grid, which would move the highlight. */
async function focusDay(name: string): Promise<void> {
  await userEvent.hover(roleNamed("button", "Before"));
  roleNamed("button", name).focus();
  await expectFocusOnDay(name);
}

/** The day numbers whose gridcell is `aria-selected`, in document order. */
function selectedDays(): string[] {
  return page
    .getByRole("gridcell")
    .elements()
    .filter((cell) => cell.getAttribute("aria-selected") === "true")
    .map((cell) => cell.textContent);
}

/** The ISO days whose cell carries a data attribute, in document order. */
function daysWith(attribute: string): string[] {
  // Data attributes are the styling contract, which no role query reads.
  return [...document.querySelectorAll(`[data-slot=calendar-day-grid-cell][${attribute}]`)].map(
    (cell) => cell.querySelector("button")?.getAttribute("aria-label") ?? ""
  );
}

describe("RangeCalendar parity with React Aria", () => {
  it("anchors on Enter, moves focus a day, follows focus, drops the anchor on Escape and completes", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
    await focusDay("Monday, October 12, 2026");

    await userEvent.keyboard("{Enter}");
    await expectFocusOnDay("Tuesday, October 13, 2026 selected");
    expect(selectedDays()).toEqual(["12", "13"]);
    await userEvent.keyboard("{ArrowRight}");
    await expectFocusOnDay("Wednesday, October 14, 2026 selected");
    expect(selectedDays()).toEqual(["12", "13", "14"]);
    await expect.element(committed()).toHaveTextContent("unchanged");

    await userEvent.keyboard("{Escape}");
    expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
    await expectFocusOnDay("Wednesday, October 14, 2026");

    await userEvent.keyboard("{Enter}{ArrowRight}{Enter}");
    await expect.element(committed()).toHaveTextContent("2026-10-14..2026-10-16 keyboard null");
    expect(selectedDays()).toEqual(["14", "15", "16"]);
  });

  it("names the range ends with the whole selected range, and a one-day range with its date", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    for (const name of [
      "Selected Range: Monday, October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected",
      "Tuesday, October 6, 2026 selected",
      "Selected Range: Monday, October 5 to Friday, October 9, 2026, Friday, October 9, 2026 selected",
    ]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }

    await userEvent.click(roleNamed("button", "Tuesday, October 20, 2026"));
    await userEvent.click(roleNamed("button", "Tuesday, October 20, 2026 selected"));
    await expect
      .element(
        page.getByRole("button", {
          name: "Selected Date: Tuesday, October 20, 2026, Tuesday, October 20, 2026 selected",
          exact: true,
        })
      )
      .toBeVisible();
  });
});

describe("RangeCalendar pointer selection", () => {
  it("anchors on a press, highlights to the hovered day, and completes earlier day first", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    await userEvent.click(roleNamed("button", "Thursday, October 22, 2026"));
    await expect.element(committed()).toHaveTextContent("unchanged");

    await userEvent.hover(roleNamed("button", "Monday, October 19, 2026"));
    expect(selectedDays()).toEqual(["19", "20", "21", "22"]);
    expect(daysWith("data-highlighted")).toHaveLength(4);
    expect(daysWith("data-selection-start")).toEqual(["Monday, October 19, 2026 selected"]);
    expect(daysWith("data-selection-end")).toEqual(["Thursday, October 22, 2026 selected"]);

    await userEvent.click(roleNamed("button", "Monday, October 19, 2026 selected"));
    await expect.element(committed()).toHaveTextContent("2026-10-19..2026-10-22 day-press null");
    expect(daysWith("data-highlighted")).toEqual([]);
    expect(daysWith("data-in-range")).toHaveLength(4);
    expect(roleNamed("group", "Stay")).not.toHaveAttribute("data-selecting");
  });
});

describe("RangeCalendar committing an open range", () => {
  it("selects to the focused day when focus leaves the calendar", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    await focusDay("Monday, October 12, 2026");
    await userEvent.keyboard("{Enter}{ArrowRight}");
    await userEvent.keyboard("{Tab}");
    await expect.element(roleNamed("button", "After")).toHaveFocus();
    await expect.element(committed()).toHaveTextContent("2026-10-12..2026-10-14 focus-out null");
  });

  it("reports focus-out for a mouse press on an outside button, which takes focus first", async () => {
    const reported: string[] = [];
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        cancel={(reason) => {
          reported.push(reason);
          return false;
        }}
      />
    );
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.hover(roleNamed("button", "Thursday, October 15, 2026"));
    await userEvent.click(roleNamed("button", "After"));
    await expect.element(roleNamed("button", "After")).toHaveFocus();
    await expect.element(committed()).toHaveTextContent("2026-10-12..2026-10-15 focus-out null");
    expect(reported).toEqual(["focus-out"]);
  });

  it("reports a range once when the handler moves focus out of the calendar", async () => {
    const reported: string[] = [];
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        cancel={(reason) => {
          reported.push(reason);
          roleNamed("button", "After").focus();
          return false;
        }}
      />
    );
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.click(roleNamed("button", "Friday, October 16, 2026"));
    await expect.element(roleNamed("button", "After")).toHaveFocus();
    expect(reported).toEqual(["day-press"]);
  });

  it("keeps an open range while focus moves to a month button inside the calendar", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    await focusDay("Monday, October 12, 2026");
    await userEvent.keyboard("{Enter}");
    roleNamed("button", "Next").focus();
    await expect.element(roleNamed("button", "Next")).toHaveFocus();
    await expect.element(committed()).toHaveTextContent("unchanged");
    expect(roleNamed("group", "Stay")).toHaveAttribute("data-selecting");
  });

  it("selects to the hovered day on a press outside the calendar", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
      />
    );
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.hover(roleNamed("button", "Thursday, October 15, 2026"));
    await userEvent.click(page.getByText("Outside text"));
    await expect.element(committed()).toHaveTextContent("2026-10-12..2026-10-15 outside-press null");
    expect(selectedDays()).toEqual(["12", "13", "14", "15"]);
  });

  // A day button whose `render` element names its own slot still handles Escape. The key reaches the
  // selection model through the button, never through the button's slot.
  it.each([
    ["the default day buttons", undefined],
    [
      "day buttons that name their own slot",
      (month: Temporal.PlainYearMonth) => (
        <RangeCalendar.Month key={month.toString()} value={month}>
          <RangeCalendar.DayGrid>
            <RangeCalendar.DayGridBody>
              {(week) => (
                <RangeCalendar.DayGridRow key={week.toString()} value={week}>
                  {(day) => (
                    <RangeCalendar.DayGridCell key={day.toString()} value={day}>
                      <RangeCalendar.DayButton render={<button type="button" data-slot="stay-day" />} />
                    </RangeCalendar.DayGridCell>
                  )}
                </RangeCalendar.DayGridRow>
              )}
            </RangeCalendar.DayGridBody>
          </RangeCalendar.DayGrid>
        </RangeCalendar.Month>
      ),
    ],
  ] as const)(
    "drops an anchor on Escape without letting it reach the page, and lets it through otherwise, on %s",
    async (_, months) => {
      const escapes = vi.fn<() => void>();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          escapes();
        }
      };
      document.addEventListener("keydown", onKeyDown);
      try {
        mount(
          <Harness
            defaultValue={{
              start: Temporal.PlainDate.from("2026-10-05"),
              end: Temporal.PlainDate.from("2026-10-09"),
            }}
            months={months}
          />
        );
        await focusDay("Monday, October 12, 2026");
        await userEvent.keyboard("{Enter}");
        expect(selectedDays()).toEqual(["12", "13"]);
        await userEvent.keyboard("{Escape}");
        expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
        expect(escapes).not.toHaveBeenCalled();
        await userEvent.keyboard("{Escape}");
        expect(escapes).toHaveBeenCalledTimes(1);
      } finally {
        document.removeEventListener("keydown", onKeyDown);
      }
    }
  );
});

describe("RangeCalendar unavailable days", () => {
  const saturdays = (date: Temporal.PlainDate) => date.dayOfWeek === 6;

  it("narrows an anchored range to the available days around the anchor and disables the rest", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        isDateUnavailable={saturdays}
      />
    );
    await focusDay("Tuesday, October 13, 2026");
    await userEvent.keyboard("{Enter}");
    await expectFocusOnDay("Wednesday, October 14, 2026 selected");

    expect(roleNamed("button", "Monday, October 19, 2026")).toBeDisabled();
    expect(roleNamed("button", "Thursday, October 8, 2026")).toBeDisabled();
    expect(roleNamed("button", "Sunday, October 11, 2026, First available date")).not.toBeDisabled();
    await userEvent.keyboard("{End}");
    await expectFocusOnDay("Friday, October 16, 2026 selected, Last available date");
    await userEvent.keyboard("{Enter}");

    await expect.element(committed()).toHaveTextContent("2026-10-13..2026-10-16 keyboard null");
    expect(roleNamed("button", "Monday, October 19, 2026")).not.toBeDisabled();
  });

  it("asks isDateUnavailable with the anchor while a range is open", async () => {
    // Only days more than two days from the anchor are unavailable.
    const near = (date: Temporal.PlainDate, anchor: Temporal.PlainDate | null) =>
      anchor !== null && Math.abs(anchor.until(date).days) > 2;
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        isDateUnavailable={near}
      />
    );
    await userEvent.click(roleNamed("button", "Tuesday, October 20, 2026"));

    // October 23 is the nearest unavailable day, so the range can reach October 22 at most.
    expect(roleNamed("button", "Friday, October 23, 2026")).toBeDisabled();
    expect(roleNamed("button", "Thursday, October 22, 2026, Last available date")).not.toBeDisabled();
    await userEvent.click(roleNamed("button", "Thursday, October 22, 2026, Last available date"));
    await expect.element(committed()).toHaveTextContent("2026-10-20..2026-10-22 day-press null");
    expect(roleNamed("button", "Friday, October 23, 2026")).not.toHaveAttribute("data-unavailable");
  });
});

describe("RangeCalendar cancelable change details", () => {
  it("keeps the value and drops the anchor when a focus-out commit is canceled", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        cancel={(reason) => reason === "focus-out"}
      />
    );
    await focusDay("Monday, October 12, 2026");
    await userEvent.keyboard("{Enter}");
    roleNamed("button", "After").focus();
    await expect.element(committed()).toHaveTextContent("2026-10-12..2026-10-13 focus-out null");
    expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
    expect(roleNamed("group", "Stay")).not.toHaveAttribute("data-selecting");
  });

  it("keeps the range a controlled parent holds until it accepts a new one", async () => {
    function Controlled(): ReactElement {
      const [value, setValue] = useState({
        start: Temporal.PlainDate.from("2026-10-05"),
        end: Temporal.PlainDate.from("2026-10-09"),
      });
      return (
        <>
          <Parts value={value} onValueChange={(next) => setValue(next)} />
          <button
            type="button"
            onClick={() =>
              setValue({
                start: Temporal.PlainDate.from("2026-10-26"),
                end: Temporal.PlainDate.from("2026-10-28"),
              })
            }>
            Late October
          </button>
        </>
      );
    }
    mount(<Controlled />);
    await userEvent.click(roleNamed("button", "Late October"));
    expect(selectedDays()).toEqual(["26", "27", "28"]);
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026 selected"));
    expect(selectedDays()).toEqual(["12"]);
  });
});

describe("RangeCalendar read-only and disabled", () => {
  it("anchors nothing while read-only", async () => {
    mount(
      <Harness
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          end: Temporal.PlainDate.from("2026-10-09"),
        }}
        readOnly
      />
    );
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.hover(roleNamed("button", "Thursday, October 15, 2026"));
    expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
    expect(roleNamed("group", "Stay")).not.toHaveAttribute("data-selecting");
  });
});

describe("RangeCalendar made read-only or disabled while a range is open", () => {
  it.each([
    ["readOnly", "outside press"],
    ["readOnly", "focus-out"],
    ["disabled", "outside press"],
    ["disabled", "focus-out"],
  ] as const)("selects nothing once %s, on an %s", async (prop, settle) => {
    const props = {
      defaultValue: {
        start: Temporal.PlainDate.from("2026-10-05"),
        end: Temporal.PlainDate.from("2026-10-09"),
      },
    };
    const view = mount(<Harness {...props} />);
    await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
    await userEvent.hover(roleNamed("button", "Thursday, October 15, 2026"));
    expect(roleNamed("group", "Stay")).toHaveAttribute("data-selecting");

    view.rerender(withLocale("en-US", <Harness {...props} {...{ [prop]: true }} />));
    if (settle === "outside press") {
      await userEvent.click(page.getByText("Outside text"));
    } else {
      roleNamed("button", "After").focus();
      await expect.element(roleNamed("button", "After")).toHaveFocus();
    }

    await expect.element(committed()).toHaveTextContent("unchanged");
    expect(roleNamed("group", "Stay")).not.toHaveAttribute("data-selecting");
    // Back to editable, the range is the one it had: nothing was completed in the meantime.
    view.rerender(withLocale("en-US", <Harness {...props} />));
    expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
  });
});

describe("RangeCalendar grid semantics", () => {
  it("marks every grid multiselectable, default and composed, where Calendar's grid is not", () => {
    mount(
      <>
        <Parts
          defaultValue={{
            start: Temporal.PlainDate.from("2026-10-05"),
            end: Temporal.PlainDate.from("2026-10-09"),
          }}
          visibleMonths={2}
        />
        <RangeCalendar.Root
          aria-label="Composed"
          defaultValue={{
            start: Temporal.PlainDate.from("2026-10-05"),
            end: Temporal.PlainDate.from("2026-10-09"),
          }}>
          <RangeCalendar.Months>
            {(month) => (
              <RangeCalendar.Month key={month.toString()} value={month}>
                <RangeCalendar.DayGrid>
                  <RangeCalendar.DayGridBody />
                </RangeCalendar.DayGrid>
              </RangeCalendar.Month>
            )}
          </RangeCalendar.Months>
        </RangeCalendar.Root>
      </>
    );
    const grids = page.getByRole("grid").elements();
    expect(grids.map((grid) => grid.getAttribute("aria-label"))).toEqual([
      "Stay, October 2026",
      "Stay, November 2026",
      "Composed, October 2026",
    ]);
    for (const grid of grids) {
      expect(grid).toHaveAttribute("aria-multiselectable", "true");
    }
  });
});

describe("RangeCalendar day face under forced colors", () => {
  const INVALID_END =
    "Selected Range: Monday, October 5 to Friday, October 9, 2026, Friday, October 9, 2026 selected";

  /** The fill of the grid cell that holds `day`, which draws the range band. */
  function bandBehind(day: HTMLElement): string {
    const cell = day.closest("[role=gridcell]");
    if (cell === null) throw new Error(`expected a grid cell around ${day.getAttribute("aria-label") ?? ""}`);
    return faceOf(cell).background;
  }

  it("paints the ends of a range that fails validation in Mark and a valid range's ends in Highlight, each over its band, and keeps the middle days Highlight under the pointer", async () => {
    await withForcedColors("active", async () => {
      mount(
        <>
          <Parts
            aria-label="Invalid"
            defaultValue={{
              start: Temporal.PlainDate.from("2026-10-05"),
              end: Temporal.PlainDate.from("2026-10-09"),
            }}
            // The unavailable end makes the range invalid. The unavailable middle day is still a
            // day of the range, and paints as its neighbors do.
            isDateUnavailable={(date) => ["2026-10-07", "2026-10-09"].includes(date.toString())}
          />
          <Parts
            aria-label="Valid"
            defaultValue={{
              start: Temporal.PlainDate.from("2026-10-19"),
              end: Temporal.PlainDate.from("2026-10-21"),
            }}
          />
        </>
      );
      const mark = systemFace("Mark");
      const highlight = systemFace("Highlight");
      expect(mark, "the emulated palette tells Mark from Highlight").not.toEqual(highlight);

      const ranges = [
        {
          face: mark,
          ends: [
            "Selected Range: Monday, October 5 to Friday, October 9, 2026, Monday, October 5, 2026 selected",
            INVALID_END,
          ],
          middle: [
            "Tuesday, October 6, 2026 selected",
            "Wednesday, October 7, 2026 selected",
            "Thursday, October 8, 2026 selected",
          ],
        },
        {
          face: highlight,
          ends: [
            "Selected Range: Monday, October 19 to Wednesday, October 21, 2026, Monday, October 19, 2026 selected",
            "Selected Range: Monday, October 19 to Wednesday, October 21, 2026, Wednesday, October 21, 2026 selected",
          ],
          middle: ["Tuesday, October 20, 2026 selected"],
        },
      ];
      for (const { face, ends, middle } of ranges) {
        for (const name of ends) {
          const day = roleNamed("button", name);
          expect(faceOf(day), name).toEqual(face);
          expect(bandBehind(day), name).toBe(face.background);
        }
        // At rest and under the pointer, a middle day is a Highlight circle on its range's band.
        for (const name of middle) {
          const day = roleNamed("button", name);
          expect(faceOf(day), name).toEqual(highlight);
          expect(bandBehind(day), name).toBe(face.background);
          await userEvent.hover(day);
          expect(day.matches(":hover"), `${name} is hovered`).toBe(true);
          expect(faceOf(day), `${name} hovered`).toEqual(highlight);
        }
      }
    });
  });

  // Chromium paints a Canvas backplate behind the text of a day that takes forced colors, which
  // computed colors do not report. In the dark palette Canvas and MarkText are both black, and in
  // the light palette Canvas and HighlightText are both white, so a backplate hides the digits.
  // Chromium does not repaint the backplate when only a hover changes `forced-color-adjust`, so
  // the pointer moves onto the middle day first and turning forced colors on paints it hovered.
  it.each([
    { palette: "dark", day: "the end day", name: INVALID_END, hover: false },
    {
      palette: "light",
      day: "a hovered middle day",
      name: "Wednesday, October 7, 2026 selected",
      hover: true,
    },
  ] as const)(
    "keeps the digits of $day of a range that fails validation legible in the $palette forced palette",
    async ({ palette, name, hover }) => {
      mount(
        <Parts
          aria-label="Invalid"
          defaultValue={{
            start: Temporal.PlainDate.from("2026-10-05"),
            end: Temporal.PlainDate.from("2026-10-09"),
          }}
          isDateUnavailable={(date) => date.toString() === "2026-10-09"}
        />
      );
      const day = roleNamed("button", name);
      if (hover) await userEvent.hover(day);
      await withForcedColors(
        "active",
        async () => {
          expect(day.matches(":hover"), "the pointer is on the day only when the case hovers it").toBe(hover);
          expect(await glyphInkContrast(day)).toBeGreaterThanOrEqual(4.5);
        },
        { colorScheme: palette }
      );
    }
  );
});

describe("RangeCalendar outside presses, regardless of the pressed element and the Root's element", () => {
  it.each(["select", "reset"] as const)(
    "settles a range when the pressed element stops the press's propagation (%s)",
    async (commitBehavior) => {
      mount(
        <Harness
          defaultValue={{
            start: Temporal.PlainDate.from("2026-10-05"),
            end: Temporal.PlainDate.from("2026-10-09"),
          }}
          commitBehavior={commitBehavior}
        />
      );
      await userEvent.click(roleNamed("button", "Monday, October 12, 2026"));
      await userEvent.hover(roleNamed("button", "Thursday, October 15, 2026"));
      expect(roleNamed("group", "Stay")).toHaveAttribute("data-selecting");

      await userEvent.click(page.getByText("Text that stops presses"));

      expect(roleNamed("group", "Stay")).not.toHaveAttribute("data-selecting");
      if (commitBehavior === "select") {
        await expect.element(committed()).toHaveTextContent("2026-10-12..2026-10-15 outside-press null");
        expect(selectedDays()).toEqual(["12", "13", "14", "15"]);
      } else {
        await expect.element(committed()).toHaveTextContent("unchanged");
        expect(selectedDays()).toEqual(["5", "6", "7", "8", "9"]);
      }
    }
  );
});

describe("date props past the types", () => {
  it("throws a TypeError naming the Root, the prop and the string for ISO text", () => {
    expectRenderTypeError(
      'RangeCalendar.Root defaultValue.end: received the string "2026-10-09"',
      <RangeCalendar.Root
        aria-label="Stay"
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          // @ts-expect-error -- text reaches the prop from plain JavaScript or a server component
          end: "2026-10-09",
        }}
      />
    );
  });

  it("throws for ISO text in a range end after the equal Temporal value, whatever rendered before", () => {
    const start = Temporal.PlainDate.from("2026-10-05");
    expectRenderTypeError(
      'RangeCalendar.Root value.end: received the string "2026-10-09"',
      <RangeCalendar.Root aria-label="Stay" value={{ start, end: Temporal.PlainDate.from("2026-10-09") }} />,
      <RangeCalendar.Root
        aria-label="Stay"
        value={{
          start,
          // @ts-expect-error -- the equal ISO text, past the types, after a Temporal value
          end: "2026-10-09",
        }}
      />
    );
  });

  it("throws for ISO text in a default range end beside a controlled value", () => {
    expectRenderTypeError(
      'RangeCalendar.Root defaultValue.end: received the string "2026-10-09"',
      <RangeCalendar.Root
        aria-label="Stay"
        value={null}
        defaultValue={{
          start: Temporal.PlainDate.from("2026-10-05"),
          // @ts-expect-error -- text reaches the prop past the types
          end: "2026-10-09",
        }}
      />
    );
  });

  it("throws for ISO text in a default range end after the equal Temporal value, whatever rendered before", () => {
    const start = Temporal.PlainDate.from("2026-10-05");
    expectRenderTypeError(
      'RangeCalendar.Root defaultValue.end: received the string "2026-10-09"',
      <RangeCalendar.Root
        aria-label="Stay"
        defaultValue={{ start, end: Temporal.PlainDate.from("2026-10-09") }}
      />,
      <RangeCalendar.Root
        aria-label="Stay"
        defaultValue={{
          start,
          // @ts-expect-error -- the equal ISO text, past the types, after a Temporal value
          end: "2026-10-09",
        }}
      />
    );
  });
  it("throws a TypeError naming the end for a range value with a null end", () => {
    expectRenderTypeError(
      "RangeCalendar.Root value.end: received no day",
      <RangeCalendar.Root
        aria-label="Stay"
        value={{
          start: Temporal.PlainDate.from("2026-10-05"),
          // @ts-expect-error -- plain JavaScript passes a range missing its end
          end: null,
        }}
      />
    );
  });

  it("throws for a range value missing its start after a whole range rendered", () => {
    const end = Temporal.PlainDate.from("2026-10-09");
    expectRenderTypeError(
      "RangeCalendar.Root value.start: received no day",
      <RangeCalendar.Root aria-label="Stay" value={{ start: Temporal.PlainDate.from("2026-10-05"), end }} />,
      // @ts-expect-error -- plain JavaScript passes a range without its start
      <RangeCalendar.Root aria-label="Stay" value={{ end }} />
    );
  });

  it("throws for a default range missing its end", () => {
    expectRenderTypeError(
      "RangeCalendar.Root defaultValue.end: received no day",
      // @ts-expect-error -- plain JavaScript passes a range without its end
      <RangeCalendar.Root aria-label="Stay" defaultValue={{ start: Temporal.PlainDate.from("2026-10-05") }} />
    );
  });

  it("throws for a default range with a null end after a whole default rendered, beside a controlled value", () => {
    const start = Temporal.PlainDate.from("2026-10-05");
    expectRenderTypeError(
      "RangeCalendar.Root defaultValue.end: received no day",
      <RangeCalendar.Root
        aria-label="Stay"
        value={null}
        defaultValue={{ start, end: Temporal.PlainDate.from("2026-10-09") }}
      />,
      <RangeCalendar.Root
        aria-label="Stay"
        value={null}
        defaultValue={{
          start,
          // @ts-expect-error -- plain JavaScript passes a range missing its end
          end: null,
        }}
      />
    );
  });
});
