/**
 * Fuse's PopoverInfoButton for Effect UI: a ghost info button that opens a popover to its right.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Fuse's `Popover` for Effect UI, as React Fuse builds it on
 *   its Popover. The consumer owns `open` and stores what `RequestedOpen` and `RequestedClose` ask
 *   for, as with `Popover`. Its `view` draws the body, and it gets Popover's `header`, `title` and
 *   `description` parts, so a title drawn there names the popup. It returns the `LocaleReader`
 *   around the `Popover` call's own result, so a `label` or `locale` that arrives later keeps the
 *   popover and its open body mounted.
 * - Parts: the trigger is a Fuse `Button`, `ghost` and `icon-inline` unless set, composed on
 *   Popover's trigger, so it keeps the `popover-trigger` slot, as React Fuse's does. It holds the
 *   `Info` glyph, hidden from assistive technology. The popup is `popover-content`, with the arrow
 *   beside it in the positioner, and the body is `popover-info-button-body`.
 * - Name: `label` names the trigger and the popup. Left out, the name is
 *   `popoverInfoButton.moreInformation` in the `locale` option, else in the nearest
 *   `LocaleProvider`'s locale, else in `en-US`. A `title` drawn in the body names the popup
 *   instead, through `aria-labelledby`, while the trigger keeps the label.
 * - Placement: the popup opens on the trigger's right, 8px from it, with its arrow, as in React
 *   Fuse. A `side` or `sideOffset` in the props replaces them, an explicit `0` too, and one passed
 *   as `undefined` keeps the default. It flips and shifts to stay in the viewport as Popover's does.
 * - Forms: the trigger is `type="button"`, as Popover's trigger writes it, so a press does not
 *   submit its form. The body holds no form value of its own.
 * - Pending: `pending` draws the trigger's Button pending: it dims, shows its spinner in place of
 *   the glyph, writes `aria-busy` and `aria-disabled`, and stays in the tab order. A press, Enter
 *   or Space does not open the popup, as in React Fuse, because the trigger part is disabled too.
 * - Focus, dismissal and the top layer: Popover's. A press, Enter or Space on the trigger opens the
 *   popup with focus inside, and Escape and a press outside close it and return focus to the
 *   trigger.
 * - Layout: the trigger and the popover sit in a `display: contents` span, because a view returns
 *   one element. The trigger lays out as a child of the element around the span, so in a Field's
 *   label it sits on the label's line, as React Fuse's does.
 * - Labels: the popover stays where the button is drawn, so in a `<label>` the popup is the label's
 *   descendant. Popover's positioner keeps a press on its text from activating the label, as
 *   Popover's record describes. React Fuse's popup is portaled out of the label instead.
 *
 * **Decided differences from React Fuse**
 *
 * - No kit module: the component is built on `Popover` in the kit's style, with its state in the
 *   consumer's model and its events as Popover's messages.
 * - No `container`. The popover's portal stays where the button is drawn, in the top layer, as
 *   Popover's does. So in a `<label>` the popup is a descendant of the label, and while it is open
 *   the field's accessible name takes the popup's name too, "Grid rent More information More
 *   information" in place of "Grid rent More information" while closed. React Fuse portals its
 *   popup out of the label.
 * - Siblings: give two info buttons in one view their own `key`, as two kit components need. The
 *   key names both the popover and the `LocaleReader` around it.
 * - The trigger takes `disabled`, `pending` and `pendingIndicator` of Button's state. React Fuse's
 *   `focusableWhenDisabled`, `nativeButton`, `render`, `isVisuallyDisabled`, `onIntent` and the
 *   `className` and `style` callbacks have no counterpart: the kit's Button has none of them. Pass
 *   `element` to add attributes or classes to the trigger.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { popoverInfoButtonStrings } from "@elmeragroup/fuse-core/components/popover-info-button/intl/index";
import { popoverInfoButtonStyles } from "@elmeragroup/fuse-core/components/popover-info-button/popover-info-button-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "./button";
import type { ButtonOptions, ButtonSize, ButtonVariant } from "./button";
import { Info } from "./icons";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { Popover } from "./popover";
import type { PopoverParts } from "./popover";

const LocaleReader = makeLocaleReader("PopoverInfoButton");

type Recipe = NonNullable<Parameters<typeof popoverInfoButtonStyles>[0]>;

/** The popup's maximum width: `sm` to `7xl` cap it at Tailwind's `max-w-sm` to `max-w-7xl`. */
export type PopoverInfoButtonContentSize = NonNullable<Recipe["contentSize"]>;

/** The popup opens on the trigger's right, 8px from it, as in React Fuse. */
const PLACEMENT = { side: "right", sideOffset: 8 } as const;

/**
 * The parts a PopoverInfoButton's `view` gets to draw its body: Popover's header, title and
 * description.
 *
 * @template Msg - The message the view sends.
 */
export type PopoverInfoButtonParts<Msg> = Pick<PopoverParts<Msg>, "header" | "title" | "description">;

/**
 * Options for `PopoverInfoButton`: Popover's options, and the trigger's name, look and state.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type PopoverInfoButtonOptions<Msg, RV, RF> = Omit<
  Parameters<typeof Popover<Msg, RV, RF>>[1],
  "view"
> & {
  /**
   * The accessible name of the trigger and of the popup. `popoverInfoButton.moreInformation`,
   * "More information" in `en-US`, when left out. Prefer a label that names the topic, such as
   * "About grid rent".
   */
  readonly label?: string | undefined;
  /** The locale the default name is in, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /**
   * The popup's maximum width. `default`, `max-w-md`, when left out. The popup is as wide as its
   * content up to that cap and no wider than the room on its side.
   */
  readonly contentSize?: PopoverInfoButtonContentSize | undefined;
  /** The trigger's size. `icon-inline`, as tall as the line it sits in, when left out. */
  readonly size?: ButtonSize | undefined;
  /** The trigger's style. `ghost` when left out. */
  readonly variant?: ButtonVariant | undefined;
  /** Whether the trigger is disabled, so it takes no press. */
  readonly disabled?: boolean | undefined;
  /**
   * Whether the trigger shows Button's pending state: dimmed, with a spinner and `aria-busy`. It
   * stays focusable and opens nothing.
   */
  readonly pending?: ButtonOptions<Msg, never>["pending"];
  /** What a pending trigger shows in place of the glyph, as Button's `pendingIndicator` takes it. */
  readonly pendingIndicator?: ButtonOptions<Msg, never>["pendingIndicator"];
  /** The consumer's `h.button`, drawn as the trigger. `h.button` when left out. */
  readonly element?: TagBuilder<Msg, never, "button"> | undefined;
  /**
   * Draws the popover's body. Inline content flows as one paragraph, and consecutive blocks sit the
   * small surface gap apart. Content that cannot narrow to the popover's width, such as a table or
   * a fixed-width image, scrolls the whole popover sideways, so hold it in an element with
   * `overflow-x-auto`.
   */
  readonly view: (parts: PopoverInfoButtonParts<Msg>) => View.Input<NoInfer<Msg>, RV>;
};

/**
 * Fuse's PopoverInfoButton: a ghost info button that opens a Fuse popover to its right.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - Popover's options, the trigger's name, look and state, and the body's `view`.
 * @returns The `LocaleReader` that draws the `Popover`.
 */
export const PopoverInfoButton = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: PopoverInfoButtonOptions<Msg, RV, RF>
) => {
  const {
    view,
    label,
    locale,
    contentSize = "default",
    size = "icon-inline",
    variant = "ghost",
    disabled,
    pending,
    pendingIndicator,
    element = h.button,
    ...popover
  } = options;
  const slots = popoverInfoButtonStyles({ contentSize });
  const draw = (name: string) =>
    Popover<Msg, RV, RF>(h, {
      ...popover,
      // A prop passed as `undefined` keeps the default too, and an explicit `0` wins.
      props: {
        ...popover.props,
        side: popover.props.side ?? PLACEMENT.side,
        sideOffset: popover.props.sideOffset ?? PLACEMENT.sideOffset,
      },
      view: (parts) =>
        h.span.class("contents").children(
          Button(h, {
            // A pending trigger is disabled for the part, which reads the native `disabled` it is
            // applied to, and the pending Button then swaps it for `aria-disabled`, as Button's
            // record describes, so the trigger stays focusable and opens nothing.
            element: parts.trigger({
              element: element.attr("aria-label", name),
              disabled: disabled === true || pending === true,
            }),
            variant,
            size,
            pending,
            pendingIndicator,
            props: { disabled },
          }).children(Info(h, { element: h.svg.class(slots.icon()) })),
          parts.content(
            { showArrow: true, label: name, class: slots.content() },
            styled(h.div.attrs({ "data-slot": "popover-info-button-body" }), slots.body()).children(
              view({ header: parts.header, title: parts.title, description: parts.description })
            )
          )
        ),
    });
  // The name comes before the popover, which needs it for the trigger and the popup. The reader
  // is drawn whether or not `label` or `locale` is given, so adding either keeps the popover.
  return LocaleReader(h, {
    key: popover.key,
    view: (reader) =>
      draw(
        label ??
          new LocalizedStringFormatter(
            locale ?? reader.locale ?? DEFAULT_LOCALE,
            popoverInfoButtonStrings
          ).format("moreInformation")
      ),
  });
};
