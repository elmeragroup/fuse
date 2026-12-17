/**
 * The parts of Fuse's DatePicker around its calendar: the column, the field box, the input and the
 * trigger in it, the positioner and popup, and the preset group, drawn from React Fuse's picker,
 * button and popover recipes on the kit's picker parts.
 */
import * as DateTime from "effect/DateTime";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { DatePicker as KitDatePicker } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { datePickerVariants } from "@elmeragroup/fuse-core/components/date-picker/date-picker-variants";
import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { popoverVariants } from "@elmeragroup/fuse-core/components/popover/popover-variants";
import { CalendarBlank } from "@elmeragroup/fuse-core/icons/phosphor/calendar-blank";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { MarkupPart } from "./calendar-grid";
import { dateBoxAttributes, flag, present } from "./date-entry";
import type { DateBoxState } from "./date-entry";
import { DATE_ENTRY_RING, dateEntryInputClass, withDateHint } from "./date-entry-class";
import type { DatePickerCoreParts } from "./date-picker-core";
import type { FieldFrameParts } from "./field-frame";
import { excludedLayer } from "./overlay-exclusion";
import { decorativeIcon } from "./phosphor-icon";
import type { PickerKeys } from "./picker-keys";
import type { Positioner, PositionerSettings } from "./positioner";
import { styled, withFinished } from "./styled";
import type { VoidTagBuilder } from "./styled";

const styles = datePickerVariants();
const popoverSlots = popoverVariants();
const calendarBlank = decorativeIcon(CalendarBlank);

/** How the picker's positioner is drawn: the kit's manual popover, rounded, and guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: true, labelGuard: true };

/** The kit picker's parts. */
type KitParts = Component.Headless.Parts<typeof KitDatePicker>;

/** What a preset part takes: the consumer's builder and the day the preset picks. */
export type DatePickerPresetOptions<B> = {
  readonly element: B;
  /** The day the preset picks. It is checked while the picker's value is this day. */
  readonly date: DateTime.DateTime;
};

/**
 * What the preset parts read from one preset's options: the radio's `value`, whether it is checked,
 * and the value a press applies, or `null` for a preset whose value the picker would refuse.
 */
export type PresetReading = {
  readonly value: string;
  readonly checked: boolean;
  readonly applies: string | null;
};

/**
 * The preset group and its presets, for a picker whose preset options are `O`.
 *
 * @template Msg - The message the picker's view sends.
 * @template O - What a preset takes besides its builder, such as the day it picks.
 */
export type PresetParts<Msg, O> = {
  /** The row of the preset group beside the calendar, stacked on a phone. */
  readonly pane: MarkupPart<string>;
  /** The preset group, `date-picker-presets`, a `radiogroup` named "Date presets" in the locale. */
  readonly presets: MarkupPart<string>;
  /** A preset, `date-picker-preset-item`, a ghost `sm` button around its radio, filled while checked. */
  readonly preset: <B extends View.PartTarget<"label">>(
    options: O & { readonly element: B }
  ) => ReturnType<B["attr"]>;
  /**
   * A preset's visually hidden radio, checked while the value is the preset's. Every press on it
   * applies the preset through the picker's `Picked`, the checked one's too, and Enter on it applies
   * it rather than submitting the form around the picker.
   */
  readonly presetInput: <R = never>(
    options: O & { readonly element: VoidTagBuilder<Msg, R, "input"> }
  ) => VoidTagBuilder<Msg, R, "input">;
};

/** What `presetParts` reads from its picker. */
export type PresetContext = {
  readonly keys: Component.Headless.Parts<typeof PickerKeys>;
  /** The id the radios' group name is made from. */
  readonly inputId: string;
  /** The preset group's name. */
  readonly presetsName: string;
  readonly state: DateBoxState;
};

/**
 * Draws a picker's preset group from React Fuse's picker recipe, its presses taken by the picker's
 * keys.
 *
 * @param context - The picker's keys, its input id, the group's name and the state.
 * @param read - The radio's value and checked state for one preset's options.
 * @returns The parts.
 */
export const presetParts = <Msg, O>(
  context: PresetContext,
  read: (options: O) => PresetReading
): PresetParts<Msg, O> => {
  const { keys, inputId, presetsName, state } = context;
  // The radios name the preset group as their `form`. It is no form element, so they have no form
  // owner: a form around the picker submits none of them, and they still share one radio group.
  const groupId = `${inputId}-presets`;
  return {
    pane: (element) => styled(element, styles.pane()),
    presets: (element) =>
      styled(
        element,
        styles.presets(),
        present({
          id: groupId,
          "data-slot": "date-picker-presets",
          role: "radiogroup",
          "aria-label": presetsName,
          "aria-disabled": state.disabled ? "true" : undefined,
        })
      ),
    preset: (options) =>
      styled(
        options.element,
        styles.preset(),
        present({
          "data-slot": "date-picker-preset-item",
          "data-checked": flag(read(options).checked),
          "data-disabled": flag(state.disabled),
        })
      ),
    presetInput: (options) => {
      const { value, checked, applies } = read(options);
      return keys.preset(
        styled(
          options.element.checked(checked).disabled(state.disabled || state.readOnly),
          styles.presetInput(),
          {
            type: "radio",
            name: groupId,
            form: groupId,
            value,
            "data-focus-ring-control": "",
          }
        ),
        applies
      );
    },
  };
};

/**
 * The parts Fuse draws around the calendar.
 *
 * @template Msg - The message the picker's view sends.
 */
export type PickerShellParts<Msg> = PresetParts<Msg, { readonly date: DateTime.DateTime }> & {
  /** The column around the field box, `date-picker`, and the field's `focusWithin`. */
  readonly pickerRoot: MarkupPart<string>;
  /** The field box around the input and the trigger, `field-group`. */
  readonly group: MarkupPart<string>;
  /**
   * The kit's input, `date-picker-input`, in the box's row. While empty, it shows the locale's date
   * format hint as its `placeholder`, unless the builder sets one.
   */
  readonly input: KitParts["input"];
  /** The kit's trigger, `date-picker-trigger`, with the `CalendarBlank` glyph unless the builder has children. */
  readonly trigger: KitParts["trigger"];
  /** The kit's positioner, drawn by Fuse's positioner adapter. */
  readonly positioner: KitParts["positioner"];
  /** The kit's popup, `date-picker-popup`, drawn as React Fuse's popover popup. */
  readonly popup: KitParts["popup"];
};

/** What `pickerShellParts` reads from its picker. */
export type PickerShellContext<Msg> = {
  readonly frame: FieldFrameParts<Msg, "label">;
  readonly adapter: Component.Headless.Parts<typeof Positioner>;
  readonly keys: Component.Headless.Parts<typeof PickerKeys>;
  /** The core's part that asks to close on the gestures the kit's picker misses. */
  readonly dismissal: DatePickerCoreParts["dismissal"];
  /** The core's part that gives the input its custom validity. */
  readonly validity: DatePickerCoreParts["validity"];
  /** The message of a value out of bounds or unavailable, `""` while valid. */
  readonly failure: string;
  /** The id the field's label points at, which the input takes. */
  readonly inputId: string;
  /** The trigger's id, which the popup anchors to. */
  readonly triggerId: string;
  /** The trigger's and the popup's name, such as "Calendar Moving date". */
  readonly name: string;
  readonly size: "default" | "sm";
  /** The picker's locale, whose letters the input's format hint shows. */
  readonly locale: SupportedLocale;
  /** The value's day, or `null`. */
  readonly value: DateTime.Utc | null;
  /** The preset group's name. */
  readonly presetsName: string;
  readonly state: DateBoxState;
  /** Whether the popup is open. */
  readonly open: boolean;
  /** Whether the field draws a description. */
  readonly described: boolean;
  /**
   * Whether the picker is in a SkeletonReveal's ghost or leaving content, where its positioner, the
   * kit's manual popover, stays hidden.
   */
  readonly excluded: boolean;
};

/**
 * The trigger's builder before the kit's part: a ghost `icon-sm` button flush with the box, named
 * "Calendar" and the label, and described by the shown error and the description.
 *
 * @param element - The consumer's builder.
 * @param names - The trigger's id, name and description ids.
 * @returns The builder.
 */
export const triggerBuilder = <B extends View.PartTarget<"button">>(
  element: B,
  names: { readonly triggerId: string; readonly name: string; readonly description: string | undefined }
): ReturnType<B["attr"]> =>
  styled(
    element,
    cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), styles.trigger()),
    present({
      id: names.triggerId,
      "data-slot": "date-picker-trigger",
      "data-size": "icon-sm",
      "data-skeleton-part": "button",
      "aria-label": names.name,
      "aria-describedby": names.description,
    })
  );

/**
 * The trigger after the kit's part: disabled while the picker is read-only, as React Fuse's is,
 * since the kit would still open it, and with the `CalendarBlank` glyph unless it has children. Both
 * read the finished trigger, so a consumer's `forward` hook that enables it or gives it children
 * counts.
 *
 * @param drawn - The trigger the kit's part drew.
 * @param readOnly - Whether the picker is read-only.
 * @returns The trigger, typed as its `attr` returns it.
 */
export const drawTrigger = <B extends View.PartTarget<"button">>(
  drawn: B,
  readOnly: boolean
): ReturnType<B["attr"]> =>
  withFinished(drawn, (button) => ({
    attrs: readOnly ? { disabled: "", "data-disabled": "" } : undefined,
    append: button.hasChildren ? [] : [calendarBlank(styles.icon())],
  }));

/**
 * The ids that describe a picker's trigger and box, as React Fuse's: the shown error, then the
 * description.
 *
 * @param h - The consumer's view helper.
 * @param frame - The picker's field.
 * @param described - Whether the field draws a description.
 * @returns The ids, or `undefined` for none.
 */
export const describedByOf = <Msg>(
  h: Html.H<Msg>,
  frame: FieldFrameParts<Msg, "label">,
  described: boolean
): string | undefined => {
  // The kit writes the field's generated ids on its parts, so a part applied to a throwaway builder
  // reads them.
  const ids = [
    frame.error(h.div)?.elementAttrs.id,
    described ? frame.description(h.p).elementAttrs.id : undefined,
  ]
    .filter((id) => id !== undefined)
    .map(String);
  return ids.length === 0 ? undefined : ids.join(" ");
};

/**
 * Draws the kit picker's input, trigger, positioner and popup from Fuse's recipes, with the parts
 * Fuse adds around them.
 *
 * @param h - The consumer's view helper.
 * @param picker - The kit picker's parts.
 * @param context - The field, the positioner adapter, the ids, names, size, value, state and locale.
 * @returns The parts.
 */
export const pickerShellParts = <Msg>(
  h: Html.H<Msg>,
  picker: KitParts,
  context: PickerShellContext<Msg>
): PickerShellParts<Msg> => {
  const {
    frame,
    adapter,
    keys,
    dismissal,
    validity,
    failure,
    inputId,
    triggerId,
    name,
    size,
    locale,
    value,
    presetsName,
    state,
    open,
    described,
    excluded,
  } = context;
  // React Fuse writes the picker's state on its root and its group alike, and `aria-disabled` on the
  // group alone.
  const groupState = { ...dateBoxAttributes(state), "data-open": flag(open) };
  const rootState = { ...groupState, "aria-disabled": undefined };
  const description = describedByOf(h, frame, described);
  const checked = (date: DateTime.DateTime) =>
    value !== null && DateTime.Equivalence(DateTime.removeTime(date), value);
  return {
    // The state goes on after the field's, so the root's `data-invalid` is React Fuse's `"true"`.
    pickerRoot: (element) =>
      styled(
        frame.focusWithin(element),
        styles.root(),
        present({ "data-slot": "date-picker", ...rootState })
      ),
    group: (element) =>
      keys.group(
        styled(
          element,
          styles.group({ size }),
          present({ "data-slot": "field-group", "data-size": size, ...groupState })
        )
      ),
    // The value's message is the input's custom validity, so the form refuses the value the picker
    // shows invalid.
    input: View.wrapPart(
      picker.input,
      <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> =>
        validity(
          picker.input(
            styled(
              frame.member(withDateHint(element, picker.pattern, locale)),
              cn(dateEntryInputClass, styles.input()),
              {
                id: inputId,
                "data-slot": "date-picker-input",
                "data-size": size,
                ...DATE_ENTRY_RING,
              }
            )
          ),
          failure
        )
    ),
    trigger: View.wrapPart(
      picker.trigger,
      <B extends View.PartTarget<"button">>(element: B): ReturnType<B["attr"]> =>
        drawTrigger(picker.trigger(triggerBuilder(element, { triggerId, name, description })), state.readOnly)
    ),
    positioner: excluded
      ? excludedLayer
      : View.wrapPart(
          picker.positioner,
          <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
            picker.positioner(styled(adapter.root(element, POSITIONER), overlayPositionerClass))
        ),
    popup: View.wrapPart(
      picker.popup,
      <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
        dismissal(
          picker.popup(
            styled(element, cn(popoverSlots.content(), styles.popup()), {
              "data-slot": "date-picker-popup",
              "aria-label": name,
            })
          ),
          `[id="${inputId}"], [id="${triggerId}"]`
        )
    ),
    ...presetParts<Msg, { readonly date: DateTime.DateTime }>(
      { keys, inputId, presetsName, state },
      ({ date }) => {
        const value = DateTime.formatIsoDateUtc(DateTime.removeTime(date));
        return { value, checked: checked(date), applies: value };
      }
    ),
  };
};
