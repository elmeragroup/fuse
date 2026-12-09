import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { DatePickerParts } from "../src/date-picker";
import type { TagBuilder } from "../src/internal/styled";
import { calendarView } from "./calendar-view";

/**
 * The anatomy React Fuse's DatePickerField draws: the field box with the input and the trigger at its
 * end, and the popup with the calendar, the preset pane beside it when given, and the time input
 * under it.
 *
 * @param h - The view helper.
 * @param picker - The picker's parts.
 * @param presets - The preset group, drawn in a pane beside the calendar, or `null`.
 * @param trigger - The trigger's builder, `h.button` when left out.
 * @returns The picker's view.
 */
export const datePickerView = <Msg>(
  h: Html.H<Msg>,
  picker: DatePickerParts<Msg>,
  presets: View.Content<Msg> | null = null,
  trigger: TagBuilder<Msg, never, "button"> = h.button
) => {
  const calendar = calendarView(h, picker);
  return picker
    .pickerRoot(h.div)
    .children(
      picker.group(h.div).children(picker.input(h.input), picker.trigger(trigger)),
      picker
        .positioner(h.div)
        .children(
          picker
            .popup(h.div)
            .children(
              presets === null ? calendar : picker.pane(h.div).children(presets, calendar),
              picker.timeField(h.input)
            )
        )
    );
};
