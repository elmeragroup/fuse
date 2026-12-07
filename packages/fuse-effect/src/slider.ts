/**
 * Fuse's Slider for Effect UI: the kit's `Slider`, its parts drawn from Fuse's slider recipe, its
 * thumbs placed as Base UI places React Fuse's, and its value text and range thumb names in the
 * locale.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a controlled headless component. The consumer's model holds `value` and updates it on
 *   `Moved`; `Committed` reports the value once a drag or a key is done, as React Fuse's
 *   `onValueCommitted` does. React Fuse's Slider is a labeled composite over FieldFrame with
 *   `defaultValue`, `label`, `description` and `errorMessage`; here the label, description and error
 *   are the consumer's Fuse `Field` parts, and there is no uncontrolled value, so React Fuse's
 *   `defaultValue`, its native reset remount and the focus it keeps through that remount have no
 *   counterpart. A form reset leaves the inputs at the model's value.
 * - Parts: `slider` on the root with `data-skeleton-part`, `slider-value`, `slider-control` with
 *   `data-slider-control`, `slider-track`, `slider-indicator` and `slider-thumb`, as React Fuse writes
 *   them, and `labelRow`, Fuse's unslotted row that holds the Field's label and the value. Draw the
 *   thumbs in the control beside the track, as React Fuse does: the track clips what it holds. The
 *   kit sets no layout, so the indicator and each thumb take Base UI's inline placement, bound to the
 *   kit's `--slider-indicator-*` and `--slider-thumb-position`, after the consumer's `style`. The
 *   focused thumb of a range sits over the other; Base UI also raises the thumb used last.
 * - Value text: each input's `aria-valuetext` and the value part's text are the value formatted with
 *   `formatOptions` in `locale`, or in the nearest `LocaleProvider`'s, as Base UI formats them. The
 *   value part joins a range's values with an en dash, after any children the consumer gives it.
 *   Base UI's `<output>` also points `for` at the inputs, whose ids are the consumer's here.
 * - Names: a single thumb takes the Field label, through the input the consumer draws with
 *   `field.control`. A range's inputs default to the `slider.*` strings joined to `label`, such as
 *   "Price, minimum", or to `thumbLabels`; an `aria-label` the consumer sets on an input wins.
 *   React Fuse names a range's root through the Field label as well.
 * - Field state: the kit's Field writes `data-invalid` on the input it decorates, and the thumb's
 *   invalid face reads it on the thumb, so pass `invalid: field.invalid` as well as
 *   `disabled: field.disabled`, and every part writes `data-invalid`, as Base UI's do. Base UI's
 *   root also takes the Field's `aria-invalid` and `aria-describedby`; the kit's Field writes them
 *   on the input, which a screen reader reads on focus.
 * - Focus: Fuse's within-target focus ring on the thumb, for the input marked
 *   `data-focus-ring-control`. The kit focuses a dragged thumb without a ring and shows the ring on
 *   the first key, as Base UI does.
 * - Values: the kit keeps every value on the step grid from `min`, as Base UI does. React Fuse reads a
 *   one-number array as a number; the kit treats it as a one-thumb range.
 * - Props: the kit's `min`, `max`, `step`, `largeStep` and `orientation` are React Fuse's `minValue`,
 *   `maxValue`, `step`, `largeStep` and `orientation`. The kit's `minStepsBetweenValues` and
 *   `thumbCollisionBehavior` have no React Fuse counterpart. React Fuse's `name` is the consumer's
 *   `name` on each input.
 * - Top layer: none; nothing floats.
 * - Vertical: give the Field root `sliderFrameClass("vertical")`, which fills its parent's height,
 *   as React Fuse's frame does. The thumb and indicator count from the control's bottom, and
 *   ArrowUp and ArrowRight add a step, as in React Fuse. In a right-to-left direction the kit keeps
 *   ArrowRight adding a step on a vertical slider, where Base UI swaps Left and Right on both axes.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Slider as KitSlider } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { fieldFrameVariants } from "@elmeragroup/fuse-core/components/field/field-frame-variants";
import { sliderStrings } from "@elmeragroup/fuse-core/components/slider/intl/index";
import { sliderVariants } from "@elmeragroup/fuse-core/components/slider/slider-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Slider");

type KitSliderParts = Component.Headless.Parts<typeof KitSlider>;

/** The slider's axis: `horizontal`, the default, or `vertical`. */
export type SliderOrientation = "horizontal" | "vertical";

/**
 * The parts a Fuse slider gives its `view`: the kit slider's state and parts, each with the kit's
 * name and signature, drawn from Fuse's slider recipe, and `labelRow`.
 */
export type SliderParts = KitSliderParts & {
  /**
   * The row above the control that holds the Field's label and the value part, the label at its
   * start and the value at its end.
   */
  readonly labelRow: <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;
};

/**
 * Options for `Slider`: the kit's options, the Field's invalid state, the strings and number
 * format, and a `view` over the styled parts.
 *
 * @template Msg - The message the slider's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type SliderOptions<Msg, RV, RF> = Omit<Parameters<typeof KitSlider<Msg, RV, RF>>[1], "view"> & {
  /** Whether the Field is invalid, so the thumbs show the invalid face. Pass the Field's `invalid`. */
  readonly invalid?: boolean | undefined;
  /**
   * The slider's name, as its Field label shows it. A range's default thumb names start with it,
   * and the value part sits at the label row's end beside it. A single thumb takes its name from
   * the Field label, so this only places the value.
   */
  readonly label?: string | undefined;
  /** A range's thumb names, by index, over the `slider.*` strings. */
  readonly thumbLabels?: ReadonlyArray<string> | undefined;
  /** How the value text and each thumb's `aria-valuetext` format the value. */
  readonly formatOptions?: Intl.NumberFormatOptions | undefined;
  /** The locale of the value text and the thumb names, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** The slider's whole view, from the kit's parts drawn from Fuse's recipe. */
  readonly view: (parts: SliderParts) => View.Content<NoInfer<Msg>, RV>;
};

// The thumb's element with its input inside, so it needs what the input needs too, as the kit's
// thumb part returns it.
type ThumbOf<B extends View.PartTarget<string>, I extends View.PartTarget<"input">> = View.WithRequirements<
  B,
  View.Requirements<I>
>;

const frameSlots = fieldFrameVariants();

/**
 * The class a vertical slider's Field root takes, so the slider fills its parent's height below the
 * label row, as React Fuse's frame does. A horizontal slider's frame has none.
 *
 * @param orientation - The slider's axis.
 * @returns The frame's classes.
 */
export const sliderFrameClass = (orientation: SliderOrientation): string =>
  sliderVariants({ orientation }).frame();

const joinStyle = (consumer: string | undefined, own: string): string =>
  consumer === undefined || consumer.trim() === "" ? own : `${consumer.replace(/;\s*$/u, "")};${own}`;

// Base UI's inline placement, bound to the kit's percentages. The kit counts them from the left
// whatever the direction, so they bind to `left`, not `inset-inline-start`.
const indicatorLayout = (vertical: boolean): string =>
  vertical
    ? "position:absolute;width:inherit;bottom:var(--slider-indicator-start);height:var(--slider-indicator-size)"
    : "position:relative;height:inherit;left:var(--slider-indicator-start);width:var(--slider-indicator-size)";

const thumbLayout = (vertical: boolean, zIndex: number | undefined): string =>
  (vertical
    ? "position:absolute;bottom:var(--slider-thumb-position);left:50%;translate:-50% 50%"
    : "position:absolute;left:var(--slider-thumb-position);top:50%;translate:-50% -50%") +
  (zIndex === undefined ? "" : `;z-index:${String(zIndex)}`);

// Writes `own` after the element's `style`, as the kit adds its variables, keeping the builder's own
// type, as `styled` does.
const withStyle = <B extends View.PartTarget<string>>(element: B, own: string): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  const out = element.forward((node) => node.attr("style", joinStyle(node.elementAttrs.style, own)));
  // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
  return out as ReturnType<B["attr"]>;
};

// The kit's value part takes only an `<output>` builder, which the HTML vocabulary builds as an
// `Html.Element`, a builder that holds children.
const isOutput = (
  builder: View.PartTarget<"output">
): builder is View.PartTarget<"output"> & TagBuilder<unknown, unknown, "output"> =>
  builder instanceof View.ElementBuilder && builder.tag === "output" && "children" in builder;

// Adds `text` after the output's children, when the element is built.
const withText = <B extends View.PartTarget<"output">>(element: B, text: string): ReturnType<B["attr"]> => {
  if (!isOutput(element)) throw new Error("Slider: the value takes an <output> builder, such as h.output");
  const out = element.forward((node) => node.children(text));
  // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
  return out as ReturnType<B["attr"]>;
};

// Base UI writes the Field's invalid state on every slider part; the thumb's face reads it.
const INVALID = { "data-invalid": "" } as const;
const VALID = {} as const;

type Drawing = {
  readonly invalid: boolean;
  readonly label: string | undefined;
  readonly thumbLabels: ReadonlyArray<string> | undefined;
  readonly orientation: SliderOrientation;
  readonly format: (value: number) => string;
  readonly strings: LocalizedStringFormatter<string, string>;
};

// The default name of the range thumb at `index` of `count`, as React Fuse's `thumbName` reads it.
const thumbName = (drawing: Drawing, index: number, count: number): string => {
  const own = drawing.thumbLabels?.[index];
  if (own !== undefined) return own;
  const key = index === 0 ? "rangeStart" : index === count - 1 ? "rangeEnd" : "rangeThumb";
  return drawing.strings.format(key, { name: drawing.label ?? "", position: index + 1 });
};

const fuseParts = (parts: KitSliderParts, drawing: Drawing): SliderParts => {
  const slots = sliderVariants({ orientation: drawing.orientation });
  const vertical = drawing.orientation === "vertical";
  const range = parts.values.length > 1;
  const text = parts.values.map(drawing.format).join(" – ");
  const invalid = drawing.invalid ? INVALID : VALID;
  return {
    ...parts,
    labelRow: (element) => styled(element, cn(frameSlots.labelRow(), "gap-2")),
    root: (element) =>
      parts.root(
        styled(element, cn(frameSlots.content(), slots.root()), {
          "data-slot": "slider",
          "data-skeleton-part": "slider",
          ...invalid,
        })
      ),
    value: (element) =>
      parts.value(
        withText(
          styled(
            element,
            cn(
              slots.value(),
              // Beside a label, the value grows from a zero basis and ends at the row's end, so it
              // wraps before the label does. Alone, it keeps the row's start.
              "wrap-anywhere",
              drawing.label !== undefined && "min-w-[min(6rem,50%)] flex-1 text-end"
            ),
            { "data-slot": "slider-value", ...invalid }
          ),
          text
        )
      ),
    control: (element) =>
      parts.control(
        styled(element, slots.control(), {
          "data-slot": "slider-control",
          "data-slider-control": "",
          ...invalid,
        })
      ),
    track: (element) =>
      parts.track(styled(element, slots.track(), { "data-slot": "slider-track", ...invalid })),
    indicator: (element) =>
      parts.indicator(
        withStyle(
          styled(element, slots.indicator(), { "data-slot": "slider-indicator", ...invalid }),
          indicatorLayout(vertical)
        )
      ),
    thumb: View.wrapPart(
      parts.thumb,
      <B extends View.PartTarget<string>, I extends View.PartTarget<"input">>(thumb: {
        readonly element: B;
        readonly input: I;
        readonly index?: number | undefined;
      }): ThumbOf<B, I> => {
        const index = thumb.index ?? 0;
        const value = parts.values[index];
        const active = parts.activeThumbIndex === index;
        const element = withStyle(
          styled(thumb.element, slots.thumb(), {
            "data-slot": "slider-thumb",
            ...invalid,
          }),
          thumbLayout(vertical, active ? (range ? 2 : 1) : undefined)
        );
        if (!(thumb.input instanceof View.ElementBuilder))
          throw new Error("Slider: a thumb's input takes an element builder, such as h.input");
        const name = range ? thumbName(drawing, index, parts.values.length) : undefined;
        const input: unknown = thumb.input
          .attrs({
            "data-focus-ring-control": "",
            "aria-valuetext": value === undefined ? undefined : drawing.format(value),
          })
          .forward((node) =>
            name === undefined || node.elementAttrs["aria-label"] !== undefined
              ? node
              : node.attr("aria-label", name)
          );
        // SAFETY: `attrs` and `forward` return a copy of the input's builder, the same class and
        // `input` tag, with no requirement added, so the thumb needs what the consumer's input needs.
        const out: unknown = parts.thumb({ element, input: input as I, index: thumb.index });
        // SAFETY: the kit's thumb returns the element given with the input inside it. `styled` and
        // `withStyle` kept the element's builder class and tag, so its type is the kit's `ThumbOf`.
        return out as ThumbOf<B, I>;
      }
    ),
  };
};

/**
 * Fuse's Slider drawn on the kit's slider. It returns the kit call's own result inside a
 * `LocaleReader`, so the value text reads the nearest provider's locale when `locale` is left out.
 *
 * @template Msg - The message the slider's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, the Field's state, the strings and format, and the `view`.
 * @returns The `LocaleReader` that draws the kit slider.
 */
export const Slider = <Msg, RV = never, RF = never>(h: Html.H<Msg>, options: SliderOptions<Msg, RV, RF>) => {
  const { invalid = false, label, thumbLabels, formatOptions, locale, view, ...kit } = options;
  const draw = (resolved: SupportedLocale) => {
    const numbers = new Intl.NumberFormat(resolved, formatOptions);
    const drawing: Drawing = {
      invalid,
      label,
      thumbLabels,
      orientation: kit.props.orientation ?? "horizontal",
      format: (value) => numbers.format(value),
      strings: new LocalizedStringFormatter(resolved, sliderStrings),
    };
    return KitSlider<Msg, RV, RF>(h, { ...kit, view: (parts) => view(fuseParts(parts, drawing)) });
  };
  // The reader is drawn whether or not `locale` is given, so adding it keeps the slider and a drag.
  return LocaleReader(h, { key: kit.key, view: (reader) => draw(locale ?? reader.locale ?? DEFAULT_LOCALE) });
};
