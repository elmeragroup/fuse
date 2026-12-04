/**
 * Fuse's InputGroup for Effect UI: a field box that joins one control with icons, text and buttons.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. Built as the kit builds its parts: each part is a plain function over
 *   the consumer's builder that returns that builder styled, and the group keeps no state. The
 *   control is the kit's `Input`, whose value lives in the consumer's model, as with Fuse's `Input`.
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
 * - `Addon` takes a mount of Fuse's for its click, so its builder carries no mount of its own: Effect
 *   UI gives an element one mount.
 * - An icon `Button` needs an `aria-label` on its builder. React Fuse's types require one; here the
 *   name is an attribute on the builder, which the types cannot read.
 * - `Input`'s `filter` takes the element's one mount, for the rule that counts `maxlength` in
 *   digits, so a filtered input's builder carries no mount of its own, as `Addon`'s does not.
 */
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type * as Html from "effect/ui/html/Html";
import { Input as KitInput } from "effect/ui/kit";
import type { InputElement } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as View from "effect/ui/View";

import {
  inputGroupControlClass,
  inputGroupInputControlClass,
} from "@elmeragroup/fuse-core/components/input-group/input-group-class";
import {
  inputGroupAddonVariants,
  inputGroupButtonVariants,
  inputGroupRootVariants,
} from "@elmeragroup/fuse-core/components/input-group/input-group-variants";
import { inputClass } from "@elmeragroup/fuse-core/components/input/input-class";
import { textareaClass } from "@elmeragroup/fuse-core/components/textarea/textarea-class";
import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { OWN_CLICK_SELECTOR } from "@elmeragroup/fuse-core/dom/own-click";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { fieldReads } from "@elmeragroup/fuse-core/styles/field-size";

import { Button as FuseButton } from "./button";
import type { ButtonOptions } from "./button";
import { numericInput } from "./internal/numeric-filter";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder, VoidTagBuilder } from "./internal/styled";

/**
 * The empty attribute on the group's own control. An addon finds the control by it rather than by
 * `data-slot`, which a consumer may give the control as a styling hook.
 */
const CONTROL_ATTRIBUTE = "data-input-group-control";

/**
 * The attributes that mark the group's own control: the addon's click finds it by
 * `data-input-group-control`, and the Root's classes read `data-focus-ring-control` for the focus
 * ring, the disabled and read-only fills, and the invalid look.
 */
const INPUT_GROUP_CONTROL_ATTRIBUTES = {
  [CONTROL_ATTRIBUTE]: "",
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
const controlled = <B extends View.PartTarget<string>>(element: B, recipe: string): ReturnType<B["attr"]> => {
  const out: unknown = styled(element, recipe, INPUT_GROUP_CONTROL_ATTRIBUTES);
  if (!(out instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.input");
  // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
  return out.forward((node) =>
    node.elementAttrs["data-slot"] === undefined ? node.attr("data-slot", "input-group-control") : node
  ) as ReturnType<B["attr"]>;
};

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

/** Options for `InputGroup.Root`. */
export type InputGroupRootOptions = {
  /** The control size, written as `data-size`. The control, the addon text and `icon-sm` buttons follow it. `default` when left out. */
  readonly size?: InputGroupSize | undefined;
};

/** Options for `InputGroup.Addon`. */
export type InputGroupAddonOptions = {
  /** Where the rail sits, written as `data-align`. `inline-start` when left out. */
  readonly align?: InputGroupAddonAlign | undefined;
};

/**
 * Options for `InputGroup.Button`: Fuse Button's options, with the addon sizes in place of Button's.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 */
export type InputGroupButtonOptions<Msg, R> = Omit<ButtonOptions<Msg, R>, "size"> & {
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
  /** The consumer's `h.textarea`. `h.textarea` when left out. */
  readonly element?: VoidTagBuilder<Msg, R, "textarea"> | undefined;
  readonly props: { readonly value: string; readonly disabled?: boolean | undefined };
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
};

/**
 * Focuses the group's own control from a click on the addon's chrome. A click inside an element of
 * the addon that keeps its own click, such as a button, a label or a nested field, is left alone.
 */
const FocusControlFromAddon = Mount.makeStream(
  "Fuse.InputGroup.FocusControlFromAddon",
  {},
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (addon: unknown) =>
    isHTMLElement(addon)
      ? Stream.callback<never>(() =>
          Effect.acquireRelease(
            Effect.sync(() => {
              const focus = (event: MouseEvent) => {
                const target = event.target;
                if (!isElement(target) || !addon.contains(target)) return;
                if (addon.contains(target.closest(OWN_CLICK_SELECTOR))) return;
                addon.parentElement?.querySelector<HTMLElement>(`:scope > [${CONTROL_ATTRIBUTE}]`)?.focus();
              };
              addon.addEventListener("click", focus);
              return focus;
            }),
            (focus) => Effect.sync(() => addon.removeEventListener("click", focus))
          )
        )
      : Stream.empty
);

/**
 * The field box. Its children are one control, from `Input`, `Control` or `Textarea`, and its
 * addons. Keep the control a direct child: the Root paints its look from that child alone.
 *
 * @param element - The consumer's `h.div`.
 * @param options - The size.
 * @returns The builder, styled.
 */
const Root = <B extends View.PartTarget<string>>(
  element: B,
  options: InputGroupRootOptions = {}
): ReturnType<B["attr"]> => {
  const size = options.size ?? "default";
  return styled(element, inputGroupRootVariants({ size }), {
    "data-slot": "input-group",
    role: "group",
    "data-size": size,
    "data-skeleton-part": "input-group",
  });
};

/**
 * A rail inside the field box for an icon, `Text`, a `kbd` or a few `Button`s. It publishes
 * `--inner-corner` for its buttons and kbd. It has no role; give it `role="group"` and an
 * `aria-label` when its buttons need a shared name.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param element - The consumer's `h.div`, with no mount of its own.
 * @param options - The alignment.
 * @returns The builder, styled, with the click that focuses the control.
 */
const Addon = <Msg, R = never>(
  element: TagBuilder<Msg, R, "div">,
  options: InputGroupAddonOptions = {}
): TagBuilder<Msg, R, "div"> => {
  const align = options.align ?? "inline-start";
  return styled(element, inputGroupAddonVariants({ align }), {
    "data-slot": "input-group-addon",
    "data-align": align,
  }).onMount(FocusControlFromAddon());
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
  // A forward set on the result runs before Button's own, so Button's recipe merges over the addon
  // size's classes, and the consumer's class over both, as React Fuse's `cn` orders them. Button
  // writes its own `data-size`, which the addon size replaces.
  return FuseButton<Msg, R>(h, { ...button, variant })
    .attr("data-size", size)
    .forward((node) => node.attr("class", cn(inputGroupButtonVariants({ size }), node.elementAttrs.class)));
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

/** Options for `InputGroup.Input`: the kit Input's options and Input's `filter`. */
export type InputGroupInputOptions<Msg, R> = Parameters<typeof KitInput<Msg, R>>[1] & {
  /**
   * Keeps digits only, as Fuse's `Input` does: `onUpdate` reports the digits, and `maxlength`
   * counts the digits of an insertion that mixes in other characters. It writes
   * `inputmode="numeric"` unless `element` has an `inputmode`, and takes the element's one mount.
   */
  readonly filter?: "numeric" | undefined;
};

/**
 * The group's single-line input: the kit's `Input` on `Control`, with Input's `data-skeleton-part`,
 * as React Fuse's renders Fuse's Input. It returns the kit call's own result, the `<input>` builder.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit Input's options and `filter`.
 * @returns The `<input>` builder.
 */
const Input = <Msg, R = never>(
  h: { readonly input: InputElement<Msg> },
  options: InputGroupInputOptions<Msg, R>
): InputElement<Msg, R> => {
  const { filter, ...kit } = options;
  const base: InputElement<Msg, R> = Control(
    attributed(kit.element ?? h.input, { "data-skeleton-part": "input" })
  );
  return KitInput<Msg, R>(
    h,
    filter === "numeric" ? { ...kit, ...numericInput(base, kit.onUpdate) } : { ...kit, element: base }
  );
};

/**
 * A textarea with Textarea's look and no size of its own, so it reads the Root's. Like the kit's
 * Input it writes the value and the disabled state when the element is built, so they win over the
 * consumer's, and given `onUpdate`, an `input` handler of the consumer's throws at render.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The value, `onUpdate` and `element`.
 * @returns The `<textarea>` builder.
 */
const Textarea = <Msg, R = never>(
  h: { readonly textarea: VoidTagBuilder<Msg, never, "textarea"> },
  options: InputGroupTextareaOptions<Msg, R>
): VoidTagBuilder<Msg, R, "textarea"> => {
  const { element, props, onUpdate } = options;
  const base: VoidTagBuilder<Msg, R, "textarea"> = element ?? h.textarea;
  const disabled = props.disabled === true;
  return controlled(base, cn(textareaClass, inputGroupControlClass, "resize-none py-2")).forward((node) => {
    if (onUpdate !== undefined && node.handlers.input !== undefined) {
      throw new Error(
        "InputGroup.Textarea: the element already handles input, which onUpdate would replace. Send the message from onUpdate"
      );
    }
    const textarea = node
      .value(props.value)
      .attrs({ "aria-disabled": undefined, "data-disabled": disabled ? "" : undefined })
      .disabled(disabled);
    return !disabled && onUpdate !== undefined
      ? textarea.on("input", ({ value }) => onUpdate({ value }))
      : textarea;
  });
};

/** Fuse's InputGroup parts. */
export const InputGroup = { Root, Addon, Button, Text, Control, Input, Textarea };
