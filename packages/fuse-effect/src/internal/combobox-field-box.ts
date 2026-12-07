import * as Html from "effect/ui/html/Html";
import type * as Positioning from "effect/ui/kit/Positioning";
import * as View from "effect/ui/View";

import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { InputGroup } from "../input-group";
import type { InputGroupSize } from "../input-group";
import type { PositionerSettings } from "./positioner";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

// React Fuse's Combobox.Input and Autocomplete.Input draw their field box from InputGroup's parts:
// the group, its plain input, the inline-end addon and the `icon-sm` ghost buttons in it. The
// combobox and the autocomplete draw those parts from Fuse's InputGroup on the kit's `inputGroup`,
// `input`, `trigger` and `clear` parts. This module holds what the kit's parts need beyond them,
// and the list placement both components share.

/**
 * The states of a box around a combobox input, read through the kit's form span. With `name`,
 * `required` or `autoComplete`, the kit wraps the combobox's input in a `display: contents` span
 * beside its hidden input. InputGroup's recipe and the chips box's read their control as a direct
 * child, so the ring and the invalid, disabled and read-only looks would drop. Each class is one of
 * those recipes' direct-child classes with `>span` in front of the control. The list is literal so
 * Tailwind finds it; `combobox-field-box.test.ts` holds it to both recipes. React Fuse needs none:
 * Base UI puts its hidden input elsewhere.
 */
export const STATES_THROUGH_FORM_SPAN = [
  "has-[>span>[data-focus-ring-control]:disabled]:bg-input/50",
  "has-[>span>[data-focus-ring-control][readonly]:not(:disabled)]:bg-muted",
  "has-[>span>[data-focus-ring-control]:disabled]:cursor-not-allowed",
  // oxlint-disable-next-line fuse/state-face -- `withinStateFaceClass`'s dim, read through the kit's form span; combobox-field-box.test.ts holds it to the recipe
  "has-[>span>[data-focus-ring-control]:disabled]:opacity-50",
  "has-[>span>[data-focus-ring-control][aria-disabled=true]]:cursor-not-allowed",
  // oxlint-disable-next-line fuse/state-face -- `withinStateFaceClass`'s dim, read through the kit's form span; combobox-field-box.test.ts holds it to the recipe
  "has-[>span>[data-focus-ring-control][aria-disabled=true]]:opacity-50",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]]:border-error",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]]:ring-3",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]]:ring-error/20",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]:focus-visible]:ring-3",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]:focus-visible]:ring-error/20",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]:focus-visible]:ring-offset-1",
  "has-[>span>[data-focus-ring-control][aria-invalid=true]:focus-visible]:ring-offset-error",
  "has-[>span>[data-focus-ring-control]:focus-visible]:ring-2",
  "has-[>span>[data-focus-ring-control]:focus-visible]:ring-ring",
  "has-[>span>[data-focus-ring-control]:focus-visible]:outline-hidden",
].join(" ");

/**
 * InputGroup's padding of its input beside an addon, read through the kit's form span as
 * `STATES_THROUGH_FORM_SPAN` reads the states. The chips box has no addons.
 */
export const ADDON_PADDING_THROUGH_FORM_SPAN = [
  "has-[>[data-align=block-end]]:[&>span>input]:pt-3",
  "has-[>[data-align=block-start]]:[&>span>input]:pb-3",
  "has-[>[data-align=inline-end]]:[&>span>input]:pr-1.5",
  "has-[>[data-align=inline-start]]:[&>span>input]:pl-1.5",
].join(" ");

/**
 * Draws the builder as React Fuse's `InputGroup.Root`, `w-auto` as Combobox.Input and
 * Autocomplete.Input draw it, and reading its control through the kit's form span.
 *
 * @param element - The builder of the kit's `inputGroup` part.
 * @param size - The field box's size.
 * @returns The builder, drawn as InputGroup's Root.
 */
export const fieldBoxGroup = <B extends View.PartTarget<"div">>(element: B, size: InputGroupSize) =>
  // The class set last merges first, so these merge after Root's recipe and `w-auto` wins over its width.
  styled(
    InputGroup.Root(element, { size }),
    cn("w-auto", STATES_THROUGH_FORM_SPAN, ADDON_PADDING_THROUGH_FORM_SPAN)
  );

/**
 * Whether a part's builder is an HTML element builder, which the kit's `button` parts take as a
 * `<button>` one.
 *
 * @template Msg - The message the view sends.
 * @param element - The builder the kit's part takes.
 * @returns Whether it is an `Html.Element`.
 */
const isButtonBuilder = <Msg>(
  element: View.PartTarget<"button">
): element is TagBuilder<Msg, never, "button"> => element instanceof Html.Element;

/**
 * Draws a kit part's button as React Fuse's `icon-sm` ghost `InputGroup.Button`, disabled with the
 * combobox: Fuse's Button writes its own `disabled`, which would clear the part's.
 *
 * @template Msg - The message the view sends.
 * @template B - The part's builder.
 * @param h - The consumer's view helper.
 * @param element - The builder the kit's part takes.
 * @param disabled - Whether the combobox is disabled.
 * @returns The builder, drawn as InputGroup's button.
 */
export const fieldBoxButton = <Msg, B extends View.PartTarget<"button">>(
  h: Html.H<Msg>,
  element: B,
  disabled: boolean
): ReturnType<B["attr"]> => {
  if (!isButtonBuilder<Msg>(element)) throw new Error("A part takes an element builder, such as h.button");
  const drawn = InputGroup.Button<Msg>(h, { size: "icon-sm", element, props: { disabled } });
  // SAFETY: Button stacks its writes through `attrs` and `forward`, which return a copy of the same
  // builder class and tag, the type its `attr` returns.
  return drawn as ReturnType<B["attr"]>;
};

/**
 * Names an icon-only button with `label` unless its builder has an `aria-label` when it is built,
 * as React Fuse's clear button takes its `aria-label` over the locale's word.
 *
 * @param element - The builder of the kit's `clear` part.
 * @param label - The locale's name for the button.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
export const namedByDefault = <B extends View.PartTarget<"button">>(
  element: B,
  label: string
): ReturnType<B["attr"]> => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.button");
  const out = element.forward((node) =>
    node.elementAttrs["aria-label"] === undefined ? node.attr("aria-label", label) : node
  );
  // SAFETY: `forward` returns a copy of the same builder class and tag, the type its `attr` returns.
  return out as ReturnType<B["attr"]>;
};

/**
 * Makes a separator in a listbox presentational, as Base UI's is. A listbox owns options and
 * groups only, so the kit's `role="separator"` fails axe's aria-required-children. The kit writes
 * its role when the part is applied, so these attributes go after the part.
 *
 * @param element - The builder the kit's `separator` part returned.
 * @returns The builder without the separator role, typed as it came in.
 */
export const presentational = <T>(element: T): T => {
  if (!(element instanceof View.ElementBuilder))
    throw new Error("A part takes an element builder, such as h.div");
  // SAFETY: `attrs` returns a copy of the same builder class and tag, the type that came in.
  return element.attrs({ role: "presentation", "aria-orientation": undefined }) as T;
};

/** The list's positioner: the kit's manual popover, rounded to the device pixel, guarded in a label. */
export const LIST_POSITIONER: PositionerSettings = {
  popoverBox: true,
  coordinates: "device-pixel",
  labelGuard: true,
};

/**
 * Gives the props React Fuse's `Combobox.Content` and `Autocomplete.Content` placement defaults. A
 * placement passed as `undefined` takes the default too.
 *
 * @param props - The consumer's props.
 * @returns The props, with a default for each placement left out.
 */
export const withListPlacement = <P extends Positioning.PositionerOptions>(props: P): P => ({
  ...props,
  side: props.side ?? "bottom",
  align: props.align ?? "start",
  sideOffset: props.sideOffset ?? 6,
  alignOffset: props.alignOffset ?? 0,
});
