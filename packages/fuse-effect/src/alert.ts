/**
 * Fuse's Alert for Effect UI: a status message drawn as an outline Item row, with the status icon,
 * a title, a body and an optional action button.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. `Alert.Root`
 *   keeps no state and returns its `<div>` builder. It draws an Item row outside any group, as React
 *   Fuse's `ItemRootElement` does, so an Alert inside an `Item.Group` row is not one of the group's
 *   rows. The action is the consumer's message, sent by a Fuse `Button`.
 * - Parts: the `item` root with `data-variant="outline"`, `data-size="sm"` and `data-alert`, then
 *   `item-media` around the `alert-icon`, `item-content` around the consumer's `Alert.Title` and
 *   `Alert.Description`, and `item-actions` around the action, as React Fuse draws them. The title
 *   is `item-title` and the body `item-description`, so core's density roles give both the label
 *   size under `data-alert`.
 * - Role: `alert` unless `role` says otherwise, such as `status` for an informational message or
 *   `none` for a static notice.
 * - Icon: Info for `default` and `info`, Warning for `warning`, WarningOctagon for `destructive` and
 *   CheckCircle for `success`, in Phosphor's bold weight, always decorative.
 * - Focus: only the action button takes focus.
 * - Action: `Alert.Root` draws no button and no `item-actions` part when the action's label is
 *   `null`, `undefined`, `false` or `""`, as React Fuse does for such an `actionLabel`.
 *
 * **Decided differences from React Fuse**
 *
 * - The action is one `action` option holding its label and its message, so a label without a
 *   message, or the reverse, does not compile. React Fuse takes `onAction` and `actionLabel` and
 *   draws the button only when both are set.
 * - Every part takes the consumer's `h` and an optional `element`, in place of `className` and
 *   the spread props: a class chained on the element wins over the recipe's. The root draws on
 *   `h.div`, the icon on `h.svg`, the title on `h.h3` and the body on `h.div` when it is left out.
 * - The title's tag is the consumer's heading builder, such as `h.h2`, in place of `level`.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { alertVariants } from "@elmeragroup/fuse-core/components/alert/alert-variants";
import { itemActionsClass, itemContentClass } from "@elmeragroup/fuse-core/components/item/item-class";
import { ITEM_DESCRIPTION_CLASSES } from "@elmeragroup/fuse-core/components/item/item-description-classes";
import { itemMediaVariants } from "@elmeragroup/fuse-core/components/item/item-media-variants";
import { ITEM_TITLE_CLASSES } from "@elmeragroup/fuse-core/components/item/item-title-classes";
import type { PhosphorWeight } from "@elmeragroup/fuse-core/icons/phosphor-glyph";
import { CheckCircle } from "@elmeragroup/fuse-core/icons/phosphor/check-circle";
import { Info } from "@elmeragroup/fuse-core/icons/phosphor/info";
import { Warning } from "@elmeragroup/fuse-core/icons/phosphor/warning";
import { WarningOctagon } from "@elmeragroup/fuse-core/icons/phosphor/warning-octagon";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { SvgBuilder } from "./internal/bespoke-svg";
import { elementPart } from "./internal/element-part";
import { itemRoot } from "./internal/item-root";
import { phosphorIcon } from "./internal/phosphor-icon";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The status: it sets the alert's colors and its icon. */
export type AlertVariant = NonNullable<NonNullable<Parameters<typeof alertVariants>[0]>["variant"]>;

const ALERT_ICONS = {
  default: phosphorIcon(Info),
  warning: phosphorIcon(Warning),
  destructive: phosphorIcon(WarningOctagon),
  success: phosphorIcon(CheckCircle),
  info: phosphorIcon(Info),
} as const;

/**
 * The alert's action: the button's label, and the message a press sends.
 *
 * @template Msg - The message a press sends.
 */
export type AlertAction<Msg> = {
  /**
   * The button's label and accessible name. Write a label that makes sense without the alert text,
   * such as "Retry sync". A `null`, `undefined`, `false` or `""` label draws no button.
   */
  readonly label: View.Input<Msg>;
  /** The message a press sends. */
  readonly onAction: Msg;
};

/** Options for `Alert.Root`. */
export type AlertRootOptions<Msg, RV> = {
  /** The status. It sets the alert's colors and its icon. `default` when left out. */
  readonly variant?: AlertVariant | undefined;
  /**
   * The live-region role, `alert` when left out. A screen reader announces an `alert` at once,
   * interrupting the user, when it is inserted or its content changes. Keep `alert` for errors and
   * warnings that need attention now. Pass `status` for an informational message, which the screen
   * reader announces after it finishes speaking, and only when its content changes while the region
   * is in the DOM, so keep the alert drawn and change its children. Pass `none` for a static notice
   * that is not announced.
   */
  readonly role?: "alert" | "status" | "none" | undefined;
  /** The action button, drawn after the text. None when left out or when its label is empty. */
  readonly action?: AlertAction<NoInfer<Msg>> | undefined;
  /**
   * The alert's element, `h.div` when left out. A class chained on it wins over the recipe's. In a
   * `1fr` grid track or a flex row, the alert is at least as wide as its longest word, so a long
   * email address or URL can widen the track past its grid or make the row overflow. Pass
   * `h.div.class("min-w-0")` there to let the alert shrink below that word, and a title of text
   * alone then breaks the word inside the alert. Alerts with `min-w-0` that share a flex row shrink
   * together. Without a description, the icon and the action sit on the title's first line, and an
   * `items-*` class on the element replaces that alignment.
   */
  readonly element?: TagBuilder<Msg, RV, "div"> | undefined;
  /** The alert's text, an `Alert.Title` and an optional `Alert.Description`. */
  readonly children: View.Input<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Alert, a status message built on an Item row.
 *
 * @template Msg - The message the alert's content and action send.
 * @template RV - What the content requires.
 * @param h - The consumer's view helper.
 * @param options - The `variant`, `role`, `action`, `element` and text.
 * @returns The alert's `<div>` builder.
 */
const Root = <Msg, RV = never>(h: Html.H<Msg>, options: AlertRootOptions<Msg, RV>) => {
  const variant = options.variant ?? "default";
  const { base, media, actions, button } = alertVariants({ variant });
  const { action } = options;
  const label = action?.label;
  return itemRoot(options.element ?? h.div, { variant: "outline", size: "sm", extra: base() })
    .attrs({ role: options.role ?? "alert", "data-alert": "" })
    .children(
      h.div
        .attrs({ "data-slot": "item-media", "data-variant": "icon", "data-skeleton-part": "item-media" })
        .class(cn(itemMediaVariants({ variant: "icon" }), media()))
        .children(Icon(h, { variant })),
      h.div.attr("data-slot", "item-content").class(itemContentClass).children(options.children),
      action === undefined || label == null || label === false || label === ""
        ? null
        : h.div
            .attr("data-slot", "item-actions")
            .class(cn(itemActionsClass, actions()))
            .children(Button(h, { size: "sm", onPress: action.onAction }).class(button()).children(label))
    );
};

/** Options for `Alert.Icon`. */
export type AlertIconOptions<Msg, R> = {
  /**
   * The status whose glyph it draws. `default` and `info` draw Info, `warning` draws Warning,
   * `destructive` draws WarningOctagon and `success` draws CheckCircle.
   */
  readonly variant: AlertVariant;
  /** The Phosphor stroke weight. `regular` draws a thinner stroke. `bold` when left out. */
  readonly weight?: PhosphorWeight | undefined;
  /** The `<svg>` to draw on, `h.svg` when left out. A class chained on it wins over the recipe's. */
  readonly element?: SvgBuilder<Msg, R> | undefined;
};

/**
 * The status glyph `Alert.Root` draws, for use outside an alert. It is always decorative.
 *
 * @template Msg - The message the icon's handlers send.
 * @template R - The icon's requirements.
 * @param h - The consumer's view helper.
 * @param options - The `variant`, `weight` and `element`.
 * @returns The `<svg>` builder.
 */
const Icon = <Msg, R = never>(h: Html.H<Msg>, options: AlertIconOptions<Msg, R>): SvgBuilder<Msg, R> => {
  const { icon } = alertVariants({ variant: options.variant });
  const element: SvgBuilder<Msg, R> = options.element ?? h.svg;
  return ALERT_ICONS[options.variant](h, {
    element: styled(element, icon(), { "data-slot": "alert-icon" }).forward((node) =>
      node.attr("aria-hidden", "true")
    ),
    weight: options.weight ?? "bold",
  });
};

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * The `element` `Alert.Title` and `Alert.Description` take.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type AlertPartOptions<E = undefined> = {
  /** The consumer's builder, to stack the part on it. The part's own tag when left out. */
  readonly element?: E;
};

const drawTitle = <B extends View.PartTarget<HeadingTag>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cn(ITEM_TITLE_CLASSES, alertVariants().title()), { "data-slot": "item-title" });

/**
 * The alert's heading. Its text follows document density, 14px dense and 16px comfortable, at
 * `font-medium`. Pass the heading builder whose level fits the alert's place in the outline, such
 * as `h.h2`.
 *
 * @template Msg - The message the heading's handlers send.
 * @template R - The heading's requirements.
 * @template T - The heading's tag.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.h3` when left out.
 * @returns The heading's builder, styled.
 */
const Title = elementPart<"h3", unknown, HeadingTag>((h) => h.h3, drawTitle);

const drawDescription = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cn(ITEM_DESCRIPTION_CLASSES, alertVariants().description()), {
    "data-slot": "item-description",
  });

/**
 * The alert body, without Item.Description's two-line clamp, so it can hold paragraphs and lists.
 * Its text follows document density at regular weight, in the variant's text color.
 *
 * @template Msg - The message the body's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, any tag's builder, `h.div` when left out.
 * @returns The builder, styled.
 */
const Description = elementPart((h) => h.div, drawDescription);

/** The Alert and its parts. */
export const Alert = { Root, Icon, Title, Description };
