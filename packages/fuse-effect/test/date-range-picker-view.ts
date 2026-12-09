import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { DateRangePickerParts } from "../src/date-range-picker";
import { calendarView } from "./calendar-view";

/**
 * The anatomy React Fuse's DateRangePickerField draws: the field box with the two inputs, the
 * separator and the trigger at its end, and the popup with the range calendar, the preset pane
 * beside it when given, and the two time inputs under it.
 *
 * @param h - The view helper.
 * @param picker - The picker's parts.
 * @param presets - The preset group, drawn in a pane beside the calendar, or `null`.
 * @returns The picker's view.
 */
export const dateRangePickerView = <Msg>(
  h: Html.H<Msg>,
  picker: DateRangePickerParts<Msg>,
  presets: View.Content<Msg> | null = null
) => {
  const calendar = picker.calendar((parts) => calendarView(h, parts));
  const times = [picker.startTimeField(h.input), picker.endTimeField(h.input)];
  return picker
    .pickerRoot(h.div)
    .children(
      picker
        .group(h.div)
        .children(
          picker.startInput(h.input),
          picker.separator(h.span),
          picker.endInput(h.input),
          picker.trigger({ element: h.button.class("ms-auto") })
        ),
      picker
        .portal(h.div)
        ?.children(
          picker
            .positioner(h.div)
            .children(
              picker
                .popup(h.div)
                .children(
                  presets === null ? calendar : picker.pane(h.div).children(presets, calendar),
                  ...times
                )
            )
        )
    );
};
