/**
 * Fuse's InputGroup for Effect UI: a field box that joins one control with icons, text and buttons.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. Built as the kit builds its parts: `Addon`, `Button`, `Text` and
 *   `Control` are plain functions over the consumer's builder that return that builder styled, and
 *   the group keeps no state in the consumer's model. `Root` and `Textarea` return a headless
 *   component that draws the consumer's builder, for the behavior they add, as the kit draws its
 *   own. The control is the kit's `Input`, whose value lives in the consumer's model, as with Fuse's
 *   `Input`.
 * - Parts: `Root`, `Addon`, `Button`, `Text`, `Input` and `Textarea`, React Fuse's names, drawn from
 *   the same recipes with the same `data-slot`s. `Root` is the field box, a `group` with `data-size`
 *   and `data-skeleton-part`. `Addon` is a rail with `data-align`. `Button` is Fuse's `Button` with
 *   the compact addon sizes, `ghost` and `type="button"` by default, and the size in `data-size`.
 *   `Control` styles any `<input>` builder as the group's control, such as a kit part's input, as
 *   React Fuse's package-private `InputGroupPlainInput` does; `Input` is the kit's `Input` on it.
 * - Focus: a click on an addon outside its own controls, such as on its icon or text, focuses the
 *   group's control: the Root's direct child marked `data-input-group-control`. A click on a button,
 *   a link, a label or a field inside the addon keeps its own focus.
 * - Field: pass `field.control(h.input)` to `Input` or `Control`, and the field names, describes and
 *   marks it. The Root paints the disabled, read-only and invalid look from that control alone.
 * - Forms: the control's own. An addon button submits its form only when its `type` is `submit`.
 *
 * **Decided differences from React Fuse**
 *
 * - The parts take the consumer's builders, so the Root, the Addon, the Text and the control's
 *   element are `h.div`, `h.div`, `h.span` and `h.input` that the consumer passes, as kit parts take
 *   them. `Input` and `Textarea` are controlled by the model: no `defaultValue`.
 * - `Root` takes its children as an option and returns the group's owner, which takes the addons'
 *   click on a layer of its own, beside a mount the consumer sets on `element`. Two groups in one
 *   view each need their own `key`. The addons' click listens on the Root and finds the addon by its
 *   `data-align`, where React Fuse's listens on each addon.
 * - `Textarea`, and `Input` with `filter`, `"numeric"` or `"off"`, return their owner rather than
 *   the builder, as Fuse's `Textarea` and `Input` do, so native attributes go on `element`.
 * - An icon `Button` needs an `aria-label` on its builder. React Fuse's types require one; here the
 *   name is an attribute on the builder, which the types cannot read.
 */
import type * as Html from "effect/ui/html/Html";
import type { Input as KitInput, InputElement } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  inputGroupControlClass,
  inputGroupInputControlClass,
} from "@elmeragroup/fuse-core/components/input-group/input-group-class";
import {
  inputGroupAddonVariants,
  inputGroupButtonVariants,
} from "@elmeragroup/fuse-core/components/input-group/input-group-variants";
import type { inputGroupRootVariants } from "@elmeragroup/fuse-core/components/input-group/input-group-variants";
import { inputClass } from "@elmeragroup/fuse-core/components/input/input-class";
import { textareaClass } from "@elmeragroup/fuse-core/components/textarea/textarea-class";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { fieldReads } from "@elmeragroup/fuse-core/styles/field-size";

import { Button as FuseButton } from "./button";
import type { ButtonOptions } from "./button";
import { AddonFocus, drawInputGroupRoot, INPUT_GROUP_CONTROL_ATTRIBUTE } from "./internal/input-group-root";
import { filterableInput, makeNumericFilter } from "./internal/numeric-filter";
import type { FilterOptions, InputFilter, NumericInput } from "./internal/numeric-filter";
import { attributed, ownerKey, styled, withDefaults } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";
import { drawTextarea, makeTextareaOwner } from "./internal/textarea-owner";

/** The filter's owner of InputGroup's Input. */
const NumericFilterOwner = makeNumericFilter("InputGroupInput");

/** The textarea's owner of InputGroup's Textarea. */
const TextareaOwner = makeTextareaOwner("InputGroupTextarea");

/**
 * The attributes that mark the group's own control: the addons' click finds it by
 * `data-input-group-control`, and the Root's classes read `data-focus-ring-control` for the focus
 * ring, the disabled and read-only fills, and the invalid look.
 */
const INPUT_GROUP_CONTROL_ATTRIBUTES = {
  [INPUT_GROUP_CONTROL_ATTRIBUTE]: "",
  "data-focus-ring-control": "",
} as const;

/**
 * Styles a builder as the group's control: the marks, the classes, and the `input-group-control`
 * slot unless the consumer gave the control a slot of its own, as React Fuse's props spread over it.
 *
 * @param element - The consumer's builder.
 * @param recipe - The control's classes.
 * @returns The builder, styled.
 */
const controlled = <B extends View.PartTarget<string>>(element: B, recipe: string): ReturnType<B["attr"]> =>
  withDefaults(styled(element, recipe, INPUT_GROUP_CONTROL_ATTRIBUTES), {
    "data-slot": "input-group-control",
  });

/** The field box's control size: `default` is the md control size, and `sm` the sm one. */
export type InputGroupSize = NonNullable<NonNullable<Parameters<typeof inputGroupRootVariants>[0]>["size"]>;

/** Where an addon sits: before or after the control on its line, or a full-width row above or below it. */
export type InputGroupAddonAlign = NonNullable<
  NonNullable<Parameters<typeof inputGroupAddonVariants>[0]>["align"]
>;

/**
 * An addon button's size, smaller than Button's so it fits in the field box. `xs` is the xs control
 * height, `sm` the group's field height, `icon-xs` an xs square and `icon-sm` the group's inner
 * square. The xs sizes are at least 24px.
 */
export type InputGroupButtonSize = NonNullable<
  NonNullable<Parameters<typeof inputGroupButtonVariants>[0]>["size"]
>;

/**
 * Options for `InputGroup.Root`.
 *
 * @template Msg - The message the group's children send.
 * @template R - The element's requirements.
 * @template C - The children.
 */
export type InputGroupRootOptions<Msg, R, C extends View.Children<Msg> = []> = {
  /**
   * The key of the group among its siblings, as a kit component's. Two groups in one view each need
   * one. The key set on `element` when left out.
   */
  readonly key?: string | undefined;
  /** The control size, written as `data-size`. The control, the addon text and `icon-sm` buttons follow it. `default` when left out. */
  readonly size?: InputGroupSize | undefined;
  /** The consumer's `h.div`, the field box. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
  /**
   * The field box's children: one control, from `Input`, `Control` or `Textarea`, and its addons.
   * Keep the control a direct child: the Root paints its look from that child alone.
   */
  readonly children?: C | undefined;
};

/** Options for `InputGroup.Addon`. */
export type InputGroupAddonOptions = {
  /** Where the rail sits, written as `data-align`. `inline-start` when left out. */
  readonly align?: InputGroupAddonAlign | undefined;
};

/**
 * Options for `InputGroup.Button`: Fuse Button's options, with the addon sizes in place of Button's
 * and no `wrap`. The addon sizes' heights replace Button's `h-button`, so a wrapping label would
 * run out of a box that cannot grow.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 */
export type InputGroupButtonOptions<Msg, R> = Omit<ButtonOptions<Msg, R>, "size" | "wrap"> & {
  /** The addon size. `xs` when left out. An icon size needs `aria-label` on the builder. */
  readonly size?: InputGroupButtonSize | undefined;
};

/**
 * Options for `InputGroup.Textarea`, as `Textarea` takes them without its size: the group's size
 * applies.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 */
export type InputGroupTextareaOptions<Msg, R> = {
  /**
   * The key of the textarea among its siblings, as a kit component's. Two textareas in one view each
   * need one. The key set on `element` when left out.
   */
  readonly key?: string | undefined;
  /** The consumer's `h.textarea`, with its native attributes and its own handlers. `h.textarea` when left out. */
  readonly element?: VoidTagBuilder<Msg, R, "textarea"> | undefined;
  readonly props: { readonly value: string; readonly disabled?: boolean | undefined };
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
};

/**
 * The field box, around one control and its addons. A click on an addon's chrome, such as on its
 * icon or text, focuses the control. It returns the group's owner, a headless component that draws
 * `element` with `children`.
 *
 * @template Msg - The message the group's children send.
 * @template R - The element's requirements.
 * @template C - The children.
 * @param h - The consumer's view helper.
 * @param options - The size, the element, the children and the key.
 * @returns The group's owner, which draws the field box.
 */
const Root = <Msg, R = never, const C extends View.Children<Msg> = []>(
  h: Html.H<Msg>,
  options: InputGroupRootOptions<Msg, R, C> = {}
) => {
  const { key, size, element, children } = options;
  const base = element ?? h.div;
  const root = drawInputGroupRoot(base, size);
  return AddonFocus(h, {
    key: ownerKey(key, element),
    view: (focus) => focus.root(children === undefined ? root : root.children(...children)),
  });
};

/**
 * A rail inside the field box for an icon, `Text`, a `kbd` or a few `Button`s. It publishes
 * `--inner-corner` for its buttons and kbd. It has no role; give it `role="group"` and an
 * `aria-label` when its buttons need a shared name. The Root focuses the control from a click on
 * it, by its `data-align`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param element - The consumer's `h.div`.
 * @param options - The alignment.
 * @returns The builder, styled.
 */
const Addon = <Msg, R = never>(
  element: TagBuilder<Msg, R, "div">,
  options: InputGroupAddonOptions = {}
): TagBuilder<Msg, R, "div"> => {
  const align = options.align ?? "inline-start";
  return styled(element, inputGroupAddonVariants({ align }), {
    "data-slot": "input-group-addon",
    "data-align": align,
  });
};

/**
 * A compact Fuse Button inside an addon. It returns Fuse Button's result, the `<button>` builder.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - Button's options and the addon size.
 * @returns The `<button>` builder.
 */
const Button = <Msg, R = never>(h: Html.H<Msg>, options: InputGroupButtonOptions<Msg, R> = {}) => {
  const { size = "xs", variant = "ghost", ...button } = options;
  // A forward set on the result runs before Button's own, so it merges the addon size's classes
  // with the consumer's class first, and Button's recipe merges under that result: the addon size
  // wins over Button's recipe, and the consumer's class over both, as React Fuse's `cn` orders them.
  // Button writes its own `data-size`, which the addon size replaces.
  return styled(FuseButton<Msg, R>(h, { ...button, variant }), inputGroupButtonVariants({ size }), {
    "data-size": size,
  });
};

/**
 * Muted text in an addon, such as a prefix or a unit.
 *
 * @param element - The consumer's `h.span`.
 * @returns The builder, styled.
 */
const Text = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(
    element,
    cn(
      fieldReads.type(),
      "flex items-center gap-2 text-muted-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4"
    ),
    { "data-slot": "input-group-text" }
  );

/**
 * Styles an `<input>` builder as the group's control, for a part that wires its input itself, such
 * as a kit combobox's input, as React Fuse's `InputGroupPlainInput` does. It writes the control's
 * slot and marks, and Input's look without a size, so the input reads the Root's.
 *
 * @param element - The consumer's input builder.
 * @returns The builder, styled.
 */
const Control = <B extends View.PartTarget<"input">>(element: B): ReturnType<B["attr"]> =>
  controlled(element, cn(inputClass, inputGroupInputControlClass));

/** Options for `InputGroup.Input`: the kit Input's options. */
export type InputGroupInputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1] & {
  /** Leave it out, or pass `undefined`, for an unfiltered input; see `InputGroupNumericInputOptions` to filter. */
  readonly filter?: undefined;
};

/** Options for a filtered `InputGroup.Input`: the kit Input's options, the `filter` and the key of its owner. */
export type InputGroupNumericInputOptions<Msg, R> = FilterOptions<InputGroupInputOptions<Msg, R>>;

/** Options for an `InputGroup.Input` whose `filter` may be left out, such as options built ahead of the call. */
type InputGroupMaybeFilteredInputOptions<Msg, R> = Omit<InputGroupNumericInputOptions<Msg, R>, "filter"> & {
  readonly filter?: InputFilter | undefined;
};

/**
 * The group's single-line input: the kit's `Input` on `Control`, with Input's `data-skeleton-part`,
 * as React Fuse's renders Fuse's Input. With `filter` left out or `undefined`, it returns the kit
 * call's own result, the `<input>` builder. With `filter`, `"numeric"` or `"off"`, it returns the
 * filter's owner, a headless component that draws the kit's input.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper, or the kit's `{ input }` helper for an unfiltered input.
 * @param options - The kit Input's options, and `filter` with its `key`.
 * @returns The `<input>` builder, or the filter's owner.
 */
function Input<Msg, R = never>(
  h: { readonly input: InputElement<Msg> },
  options: InputGroupInputOptions<Msg, R>
): InputElement<Msg, R>;
function Input<Msg, R = never>(
  h: Html.H<Msg>,
  options: InputGroupNumericInputOptions<Msg, R>
): NumericInput<Msg, R>;
function Input<Msg, R = never>(
  h: Html.H<Msg>,
  options: InputGroupMaybeFilteredInputOptions<Msg, R>
): InputElement<Msg, R> | NumericInput<Msg, R>;
function Input<Msg, R = never>(
  h: Html.H<Msg> | { readonly input: InputElement<Msg> },
  options: InputGroupMaybeFilteredInputOptions<Msg, R>
): InputElement<Msg, R> | NumericInput<Msg, R> {
  // Each option is read by name, so options that inherit a field, such as a `filter` getter, keep it.
  const { element = h.input, props, onUpdate, key } = options;
  return filterableInput<Msg, R>(
    h,
    NumericFilterOwner,
    { key: ownerKey(key, element), filter: options.filter },
    { element: Control(attributed(element, { "data-skeleton-part": "input" })), props, onUpdate }
  );
}

/**
 * A textarea with Textarea's look and no size of its own, so it reads the Root's. Like Fuse's
 * `Textarea` it writes the value and the disabled state over the consumer's, and keeps an `input`
 * handler of the consumer's beside `onUpdate`. It returns the textarea's owner, a headless component
 * that draws `element`.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The value, `onUpdate`, `element` and `key`.
 * @returns The textarea's owner, which draws the `<textarea>`.
 */
const Textarea = <Msg, R = never>(h: Html.H<Msg>, options: InputGroupTextareaOptions<Msg, R>) =>
  drawTextarea<Msg, R>(h, TextareaOwner, options, (base) =>
    controlled(base, cn(textareaClass, inputGroupControlClass, "resize-none py-2"))
  );

/** Fuse's InputGroup parts. */
export const InputGroup = { Root, Addon, Button, Text, Control, Input, Textarea };
