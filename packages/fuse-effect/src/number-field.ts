/**
 * Fuse's NumberField for Effect UI: the kit's `NumberField`, its group, input and steppers drawn
 * from Fuse's number field recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose parts take the consumer's builders. The consumer owns
 *   `value`, a number or `null` for an empty field, and stores what `Updated` asks for. `Committed`
 *   reports the value once the user is done: when the input blurs after typing, after each arrow,
 *   Home or End key, and when a stepper press ends. Enter does not commit, as in React Fuse. It
 *   returns the `LocaleReader` around its Fuse Field, with the kit number field inside it, keyed by
 *   the locale. A `locale` that arrives later and names the locale already in use keeps the input,
 *   its focus and its draft. A different locale remounts the kit number field and the view inside
 *   it: the input loses focus, its text is not read again in the new locale, and no `Committed`
 *   follows. The value stays what the model last stored from `Updated`.
 * - Parts: `root`, `group`, `input`, `decrement` and `increment` keep the kit's names and
 *   signatures. `group` is the field box, with `data-size` and, with `invalid`, `aria-invalid`.
 *   `input` takes the field's inset and `data-focus-ring-control`. `decrement` and `increment` are
 *   `number-field-decrement` and `number-field-increment`. `root`, `scrubArea` and
 *   `scrubAreaCursor` are the kit's alone: React Fuse styles no root and draws no scrub area.
 *   `steppers` draws React Fuse's row of the two steppers with the `Minus` and `Plus` glyphs, and
 *   `denomination` the muted unit between the input and the steppers.
 * - Names: a stepper's name is its word, `increaseLabel` or `decreaseLabel` when given, else the
 *   locale's, followed by `fieldName` or `label`, as in "Increase Quantity". `decrement` and `increment` drawn
 *   without `steppers` take the locale's word unless their builder has an `aria-label`. The input's
 *   `aria-roledescription` is the locale's "Number field". The locale is `props.locale`, else the
 *   nearest `LocaleProvider`'s, else `en-US`, and the input formats and reads numbers in it too.
 * - Frame: the number field draws its own Fuse Field, through Fuse's FieldFrame, as React Fuse's
 *   draws its `FieldFrame`: `label` names the input, `description` and the shown error describe
 *   it, and `pending` and `success` show the spinner and the check at the end of the label row.
 *   `invalid` marks the input `aria-invalid` and shows `errorMessage`. A required field that is
 *   invalid and empty shows `requiredMessage`, else the locale's message for a missing value. The
 *   `input` part takes the field's `control`, so the consumer draws it with `h.input`, and a
 *   disabled `FieldSet` around the field disables it. Without `label`, name the input with an
 *   `aria-label` on its builder.
 * - Forms: the kit's hidden `<input type="number">` after the root's children submits the number
 *   under `name`. `step` is `"any"` unless given, so a typed fraction is not held to a step grid
 *   from `min`, as in React Fuse; the arrows still step by 1.
 * - Focus: the input is the one tab stop. The steppers have `tabindex="-1"`, and a mouse press on
 *   one moves focus to the input.
 * - State: the group takes the muted fill while the field is disabled or read-only. A stepper at
 *   its bound, or in a disabled field, takes the recipe's disabled look.
 *
 * - Siblings: give two number fields in one view their own `key`, as two kit components need. The
 *   key names the `LocaleReader` around the number field.
 *
 * **Decided differences from React Fuse**
 *
 * - The value is the kit's `number | null`, where React Fuse's is a number with `NaN` for empty. No
 *   `defaultValue`, `onChange` or `onValueCommitted`: `Updated` stands for `onChange` and
 *   `Committed` for `onValueCommitted`. React Fuse names the props `minValue`, `maxValue` and
 *   `formatOptions`; the kit's are `min`, `max` and `format`.
 * - A native form reset leaves the value as the model holds it. React Fuse remounts an uncontrolled
 *   field to its `defaultValue`; here no field is uncontrolled.
 * - The steppers stay enabled buttons. The kit marks one that cannot step with `aria-disabled` and
 *   `data-disabled`, so a press that reaches the bound is not lost; Base UI disables it natively.
 *   The recipe's `disabled:` look is drawn while the kit marks the stepper `data-disabled`.
 * - The steppers' names follow their word with `label`, or with `fieldName` when the input is
 *   named another way, because the kit's Field label carries no id for them to reference. React
 *   Fuse reads the label's id and lists it in `aria-labelledby`.
 * - `errorMessage` shows only while `invalid` is set, and a field invalid for no reason the frame
 *   can word draws its error empty and hidden, as Fuse's FieldFrame records.
 * - No group role. The kit gives the group `role="group"`; the wrapper removes it, as React Fuse
 *   does, because the input is the field's one tab stop and already carries its name.
 * - The call returns the number field's Fuse Field, not the kit number field's own result, because
 *   React Fuse's NumberField is a labeled composite and the frame is the Field around the kit's
 *   number field.
 * - `id` is an option, which the Field writes on the input for its label to point at. No
 *   `autoFocus`: write it on the input's builder.
 * - The kit's scrub area, wheel stepping, `smallStep`, `largeStep`, `snapOnStep` and
 *   `allowOutOfRange` are available. React Fuse has none of them.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { NumberField as KitNumberField } from "effect/ui/kit";
import type { NumberFieldProps as KitNumberFieldProps } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { numberFieldStrings } from "@elmeragroup/fuse-core/components/number-field/intl/index";
import { numberFieldVariants } from "@elmeragroup/fuse-core/components/number-field/number-field-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Minus, Plus } from "./icons";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("NumberField");

/**
 * The recipe's `disabled:` look for a stepper, without the variant: the kit keeps a stepper that
 * cannot step an enabled button with `data-disabled`, where Base UI disables it natively. The plain
 * classes are in React Fuse's prebuilt sheet too, where a `data-disabled:` variant of them is not.
 */
const STEPPER_DISABLED = cn("cursor-not-allowed bg-muted text-muted-foreground");

/**
 * Draws a stepper from the recipe, with its disabled look while the kit marks it `data-disabled`,
 * and names it with the locale's `word` unless the builder has an `aria-label`, where the kit would
 * write its English one.
 * The kit writes that mark when its part is applied, and the hook reads it when the element is
 * built, so it sees the state of this render. The consumer's class merges last, as `styled`'s does.
 *
 * @param element - The consumer's builder.
 * @param recipe - The stepper's recipe classes.
 * @param slot - The stepper's `data-slot`.
 * @param word - The locale's word for the stepper.
 * @returns The builder with the slot and the hook, typed as its `attr` returns it.
 */
const styledStepper = <B extends View.PartTarget<"button">>(
  element: B,
  recipe: string,
  slot: string,
  word: string
): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.button");
  const attributes: Readonly<Record<string, string>> =
    element.elementAttrs["aria-label"] === undefined
      ? { "data-slot": slot, "aria-label": word }
      : { "data-slot": slot };
  const out = element
    .attrs(attributes)
    .forward((node) =>
      node.attr(
        "class",
        cn(
          recipe,
          node.elementAttrs["data-disabled"] === undefined ? undefined : STEPPER_DISABLED,
          node.elementAttrs.class
        )
      )
    );
  // SAFETY: `attrs` and `forward` return a copy of the same builder class and tag, which is the
  // builder's `this`, the type its `attr` returns.
  return out as ReturnType<B["attr"]>;
};

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type NumberFieldSize = "sm" | "default";

/** The kit number field's parts. */
type KitParts = Component.Headless.Parts<typeof KitNumberField>;

/** What `steppers` takes besides the consumer's builder. */
export type NumberFieldSteppersOptions = {
  /**
   * The name of the field, such as the input's `aria-label`. Each stepper's name follows its word
   * with it, as in "Increase Quantity". The field's `label` when left out, else the word alone.
   */
  readonly fieldName?: string | undefined;
  /** The increase stepper's word. The locale's when left out. */
  readonly increaseLabel?: string | undefined;
  /** The decrease stepper's word. The locale's when left out. */
  readonly decreaseLabel?: string | undefined;
};

/**
 * The parts a Fuse number field gives its `view`: the kit number field's state and parts, with
 * `group`, `input`, `decrement` and `increment` drawn from Fuse's recipe, and `steppers` and
 * `denomination`, which draw React Fuse's stepper row and unit.
 *
 * @template Msg - The message the number field's view sends.
 */
export type NumberFieldParts<Msg> = KitParts & {
  /**
   * The consumer's `h.div`, drawn as the row of the decrease and increase steppers with the `Minus`
   * and `Plus` glyphs, as React Fuse draws them. It draws the `decrement` and `increment` parts.
   */
  readonly steppers: <R = never>(
    element: TagBuilder<Msg, R, "div">,
    options?: NumberFieldSteppersOptions
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the muted unit between the input and the steppers, such as `kWh`. */
  readonly denomination: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
};

/**
 * Options for a Fuse number field: the kit's, the labeled frame's, Fuse's `size` and `invalid`, and
 * a `view` over the styled parts.
 *
 * @template Msg - The message the number field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type NumberFieldOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitNumberField<Msg, RV, RF>>[1],
  "view"
> &
  FieldFrameOptions<Msg> & {
    /** The field box's control size, written as the group's `data-size`. `default` when left out. */
    readonly size?: NumberFieldSize | undefined;
    /**
     * Whether the field is invalid: the input is marked `aria-invalid`, the field box takes the
     * invalid look, and the error shows.
     */
    readonly invalid?: boolean | undefined;
    /** The input's id, which the label points at. Generated when left out. */
    readonly id?: string | undefined;
    readonly view: (parts: NumberFieldParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
  };

/** The first locale of the kit's `locale` prop, the one the strings resolve in. */
const firstLocale = (locale: string | ReadonlyArray<string>): string => [locale].flat()[0] ?? DEFAULT_LOCALE;

/**
 * Removes the kit's `role="group"` from the group. The kit writes it when the part is applied, so
 * an attribute chained after the part wins.
 */
const withoutRole = <T>(element: T): T => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  // SAFETY: `attrs` returns a copy of the same builder class and tag, the type its `attr` returns.
  return element.attrs({ role: undefined }) as T;
};

/**
 * Fuse's NumberField drawn on the kit's number field, inside its own Fuse Field. It returns the
 * `LocaleReader` that draws the Field.
 *
 * @template Msg - The message the number field's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the labeled frame's, `size`, `invalid`, `id` and the `view`.
 * @returns The `LocaleReader` around the Field and the kit number field.
 */
export const NumberField = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: NumberFieldOptions<Msg, RV, RF>
) => {
  const {
    size = "default",
    invalid = false,
    id,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
    view,
    ...kit
  } = options;
  const groupAttributes: Readonly<Record<string, string>> = invalid
    ? { "data-size": size, "aria-invalid": "true" }
    : { "data-size": size };
  const draw = (locale: string | ReadonlyArray<string>) => {
    const strings = new LocalizedStringFormatter(firstLocale(locale), numberFieldStrings);
    return FieldFrame<Msg, RV | RF, "label">(h, {
      heading: "label",
      options: { label, labelHidden, description, errorMessage, requiredMessage, pending, success },
      locale: firstLocale(locale),
      state: {
        id,
        invalid: invalid ? true : undefined,
        disabled: kit.props.disabled,
        filled: kit.props.value !== null,
        required: kit.props.required,
      },
      view: (frame) => {
        // A `step` passed as `undefined` keeps the default too. The field's `disabled` covers a
        // disabled `FieldSet` around it.
        const props: KitNumberFieldProps = {
          ...kit.props,
          step: kit.props.step ?? "any",
          locale,
          disabled: frame.disabled,
        };
        return frame.draw(
          KitNumberField<Msg, RV, RF>(h, {
            ...kit,
            // Keyed by the locale, so an equivalent override keeps the kit field and a new locale
            // remounts it rather than reading its draft in a locale it was not typed in.
            key: [locale].flat().join(","),
            props,
            view: (field) => {
              const slots = numberFieldVariants({ size, isMuted: field.disabled || field.readOnly });
              const group: KitParts["group"] = View.wrapPart(
                field.group,
                <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
                  withoutRole(field.group(styled(element, slots.group(), groupAttributes)))
              );
              const input: KitParts["input"] = View.wrapPart(
                field.input,
                <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> =>
                  field.input(
                    styled(frame.control(element), slots.input(), {
                      "aria-roledescription": strings.format("roleDescription"),
                      "data-focus-ring-control": "",
                    })
                  )
              );
              const decrement: KitParts["decrement"] = View.wrapPart(field.decrement, (stepperOptions) =>
                field.decrement({
                  ...stepperOptions,
                  element: styledStepper(
                    stepperOptions.element,
                    slots.stepper(),
                    "number-field-decrement",
                    strings.format("decrease")
                  ),
                })
              );
              const increment: KitParts["increment"] = View.wrapPart(field.increment, (stepperOptions) =>
                field.increment({
                  ...stepperOptions,
                  element: styledStepper(
                    stepperOptions.element,
                    slots.stepper(),
                    "number-field-increment",
                    strings.format("increase")
                  ),
                })
              );
              const named = (word: string, fieldName: string | undefined) =>
                fieldName === undefined || fieldName === "" ? word : `${word} ${fieldName}`;
              return view({
                ...field,
                group,
                input,
                decrement,
                increment,
                steppers: (element, stepperOptions = {}) =>
                  styled(element, slots.steppers()).children(
                    decrement({
                      element: h.button.attr(
                        "aria-label",
                        named(
                          stepperOptions.decreaseLabel ?? strings.format("decrease"),
                          stepperOptions.fieldName ?? label
                        )
                      ),
                    }).children(Minus(h, { element: h.svg.class("size-4") })),
                    increment({
                      element: h.button.attr(
                        "aria-label",
                        named(
                          stepperOptions.increaseLabel ?? strings.format("increase"),
                          stepperOptions.fieldName ?? label
                        )
                      ),
                    }).children(Plus(h, { element: h.svg.class("size-4") }))
                  ),
                denomination: (element) => styled(element, slots.denomination()),
              });
            },
          })
        );
      },
    });
  };
  // The strings and the format need the locale before the kit's call, so the whole number field is
  // drawn inside a `LocaleReader`, whether or not `props.locale` is given, and adding it keeps the
  // input.
  return LocaleReader(h, {
    key: kit.key,
    view: (reader) => draw(kit.props.locale ?? reader.locale ?? DEFAULT_LOCALE),
  });
};
