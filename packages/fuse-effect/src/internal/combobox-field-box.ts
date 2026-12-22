import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Positioning from "effect/ui/kit/Positioning";
import type * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { inputGroupButtonVariants } from "@elmeragroup/fuse-core/components/input-group/input-group-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { InputGroupSize } from "../input-group";
import { ENABLED, drawButton, nativeButtonAttributes } from "./button-surface";
import type { ButtonStatus } from "./button-surface";
import { BackspaceRepeatGuard } from "./enter-repeat-guard";
import { failureBoundary } from "./failure-boundary";
import type { FailureBoundary } from "./failure-boundary";
import { AddonFocus, drawInputGroupRoot } from "./input-group-root";
import { Positioner } from "./positioner";
import type { PositionerSettings } from "./positioner";
import { StillPointerGuard } from "./still-pointer-guard";
import { attributed, styled, withDefaults, withForward } from "./styled";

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
 * Autocomplete.Input draw it, and reading its control through the kit's form span. It adds no
 * behavior: the caller's `AddonFocus` part adds the addons' click.
 *
 * @param element - The builder of the kit's `inputGroup` part.
 * @param size - The field box's size.
 * @returns The builder, drawn as InputGroup's Root.
 */
export const fieldBoxGroup = <B extends View.PartTarget<"div">>(element: B, size: InputGroupSize) =>
  // The class set last merges first, so these merge after Root's recipe and `w-auto` wins over its width.
  styled(
    drawInputGroupRoot(element, size),
    cn("w-auto", STATES_THROUGH_FORM_SPAN, ADDON_PADDING_THROUGH_FORM_SPAN)
  );

/**
 * Draws a kit part's button as React Fuse's `icon-sm` ghost `InputGroup.Button`, disabled with the
 * combobox, on whatever builder the part takes. The addon size's classes merge over Button's
 * recipe, and the consumer's over both, as `InputGroup.Button` merges them.
 *
 * @template B - The part's builder.
 * @param element - The builder the kit's part takes.
 * @param disabled - Whether the combobox is disabled.
 * @returns The builder, drawn as InputGroup's button.
 */
export const fieldBoxButton = <B extends View.PartTarget<"button">>(
  element: B,
  disabled: boolean
): ReturnType<B["attr"]> => {
  const status: ButtonStatus<never> = disabled ? { _tag: "Disabled", focusable: false } : ENABLED;
  return withForward(
    drawButton(element, {
      recipe: cn(buttonVariants({ variant: "ghost" }), inputGroupButtonVariants({ size: "icon-sm" })),
      size: "icon-sm",
      status,
    }),
    () => ({ attrs: nativeButtonAttributes(status, "button") })
  );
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
): ReturnType<B["attr"]> => withDefaults(element, { "aria-label": label });

/**
 * Makes a separator in a listbox presentational, as Base UI's is. A listbox owns options and
 * groups only, so the kit's `role="separator"` fails axe's aria-required-children. The kit writes
 * its role when the part is applied, so these attributes go after the part.
 *
 * @param element - The builder the kit's `separator` part returned.
 * @returns The builder without the separator role, typed as its `attr` returns it.
 */
export const presentational = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  attributed(element, { role: "presentation", "aria-orientation": undefined });

/** The list's positioner: the kit's manual popover, rounded to the device pixel, guarded in a label. */
export const LIST_POSITIONER: PositionerSettings = {
  popoverBox: true,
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

/** The owners a combobox's or an autocomplete's parts are drawn in, which `withListOwners` hands over. */
export type ListOwners = {
  /** The field box's addon click: its `root` takes the field box, as InputGroup's Root does. */
  readonly focus: Component.Headless.Parts<typeof AddonFocus>;
  /** The list's positioner, `LIST_POSITIONER` on the kit's manual popover. */
  readonly adapter: Component.Headless.Parts<typeof Positioner>;
  /** The guard on the list, inline or in a popup, that keeps a resting pointer from moving the highlight. */
  readonly still: Component.Headless.Parts<typeof StillPointerGuard>;
  /** The guard on a chips input that keeps a held Backspace from removing chips. Only chips use it. */
  readonly backspace: Component.Headless.Parts<typeof BackspaceRepeatGuard>;
};

/**
 * Draws a combobox's or an autocomplete's parts inside the owners both share, the field box's addon
 * click, the list's positioner and the pointer and Backspace guards, so each component's view stays one
 * level deep. None of them re-renders on its own, so they sit inside the kit's view. Each owner
 * takes the kit call's `fallback` and `onFailure`. If the view throws, the innermost owner shows the
 * consumer's `fallback` and calls its `onFailure`.
 *
 * @template Msg - The message the view sends.
 * @template R - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit call's `fallback` and `onFailure` from `failureBoundary`, and the view
 *   that draws the parts with the owners.
 * @returns The owners around the view.
 */
export const withListOwners = <Msg, R, RF>(
  h: Html.H<Msg>,
  options: FailureBoundary<Msg, RF> & { readonly view: (owners: ListOwners) => View.Content<Msg, R> }
) => {
  const boundary = failureBoundary(options);
  return AddonFocus(h, {
    ...boundary,
    view: (focus) =>
      Positioner(h, {
        ...boundary,
        view: (adapter) =>
          StillPointerGuard(h, {
            ...boundary,
            view: (still) =>
              BackspaceRepeatGuard(h, {
                ...boundary,
                view: (backspace) => options.view({ focus, adapter, still, backspace }),
              }),
          }),
      }),
  });
};
