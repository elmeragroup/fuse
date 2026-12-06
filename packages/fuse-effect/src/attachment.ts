/**
 * Fuse's Attachment for Effect UI: one file or image with its media, name, detail and actions, and
 * a scrolling row of them, drawn from Fuse's attachment recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module for one attachment. `Attachment` hands its `view` the parts, each of
 *   which takes the consumer's builder and returns it, as the kit's headless parts do, and returns
 *   its `view`'s result. The upload lifecycle, `state`, comes from the consumer's model, which the
 *   app moves on as the upload runs. `AttachmentGroup` is the kit's `ScrollArea` and returns its
 *   call.
 * - Parts: `attachment` with `data-state`, `data-size` and `data-orientation`, `attachment-media`
 *   with `data-variant`, `attachment-aspect-ratio`, `attachment-content`, `attachment-title`,
 *   `attachment-description`, `attachment-actions`, `attachment-action` and `attachment-trigger`,
 *   and the group's `attachment-group`, `attachment-group-viewport`, `attachment-group-list` and
 *   `attachment-group-focus-indicator`, as React Fuse writes them. The root takes Item's shell, so a
 *   part that rounds with `rounded-inner` sits concentric inside it.
 * - Action: a Fuse `Button`, `secondary` on a vertical tile and `ghost` in a row, at `icon-xs`,
 *   named by its `label`. It reads the orientation from `Attachment`'s options, where React Fuse
 *   reads it from the enclosing root.
 * - Trigger: the primary action as one control over the whole root, a `<button type="button">`
 *   unless the element is another tag or sets its own `type`. A trigger with
 *   `aria-disabled="true"` cancels its own click and middle-click, as React Fuse's does.
 * - Group: a horizontally scrolling list that snaps to each attachment and fades an edge while more
 *   lies past it. The viewport is a tab stop while it overflows, and the scrollbar shows on hover.
 *   An attachment root drawn as a direct child of the list becomes a `listitem` unless it sets its
 *   own role, whatever its `data-slot`, built or finished. An app component drawn as a direct
 *   child sits in a plain list item that snaps as an attachment does, since the group cannot see
 *   inside it. React Fuse marks a root inside a group through context, so its root becomes a list
 *   item at any depth. Here a root inside the consumer's own wrapper element does not, so give
 *   that wrapper `role="listitem"`. The kit's scroll area writes its viewport's `overflow` and
 *   `scrollbar-width` inline, and its root's and content's `position` and `min-width`, where Base
 *   UI writes them through its own styles. `scrollbar-width` needs Chrome 121 or Safari 18.2,
 *   above this package's floor, so the viewport also takes Fuse's `no-scrollbar` utility, which
 *   hides the native scrollbar below them too.
 */
import * as Component from "effect/ui/Component";
import * as Feature from "effect/ui/Feature";
import type * as Html from "effect/ui/html/Html";
import { ScrollArea } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { aspectRatioVariants } from "@elmeragroup/fuse-core/components/aspect-ratio/aspect-ratio-variants";
import { attachmentVariants } from "@elmeragroup/fuse-core/components/attachment/attachment-variants";
import {
  scrollAreaBarClass,
  scrollAreaHorizontalBarClass,
  scrollAreaThumbClass,
  scrollAreaViewportClass,
} from "@elmeragroup/fuse-core/components/scroll-area/scroll-area-classes";
import { scrollbarTypeVariants } from "@elmeragroup/fuse-core/components/scroll-area/scroll-area-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { overlayFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { Button } from "./button";
import type { ButtonOptions, ButtonSize, ButtonVariant } from "./button";
import { guardAriaDisabled } from "./internal/aria-disabled-guard";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const slots = attachmentVariants();

/** The upload lifecycle an attachment shows. It only styles, so say the state in the description too. */
export type AttachmentState = "idle" | "uploading" | "processing" | "error" | "done";

/** The padding, the media and the text size. */
export type AttachmentSize = "default" | "sm" | "xs";

/** A row beside its media, `horizontal`, or a tile under it, `vertical`. */
export type AttachmentOrientation = "horizontal" | "vertical";

/** What a media square holds: an icon or a status glyph, or an `img` it fills and crops to. */
export type AttachmentMediaVariant = "icon" | "image";

/** One of AspectRatio's ratios. */
export type AttachmentAspectRatioValue = NonNullable<
  NonNullable<Parameters<typeof aspectRatioVariants>[0]>["ratio"]
>;

/** What an action takes: Button's options, an icon size, and the accessible name. */
export type AttachmentActionOptions<Msg, R> = Omit<ButtonOptions<Msg, R>, "size" | "variant"> & {
  /** The button's name, which says the action and the file, such as "Remove floor-plan.pdf". */
  readonly label: string;
  /** The style. `secondary` on a vertical tile and `ghost` in a row when left out. */
  readonly variant?: ButtonVariant | undefined;
  /** One of Button's icon sizes. `icon-xs` when left out. */
  readonly size?: Extract<ButtonSize, `icon${string}`> | undefined;
};

/**
 * The parts an attachment gives its `view`.
 *
 * @template Msg - The message the attachment's view sends.
 */
export type AttachmentParts<Msg> = {
  /** The consumer's `h.div`, drawn as the attachment. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the leading square. `variant` is `icon` when left out. */
  readonly media: <R = never>(
    element: TagBuilder<Msg, R, "div">,
    options?: { readonly variant?: AttachmentMediaVariant | undefined }
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as an aspect ratio inside the media, which then takes the ratio. */
  readonly aspectRatio: <R = never>(
    element: TagBuilder<Msg, R, "div">,
    options: { readonly ratio: AttachmentAspectRatioValue }
  ) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn around the title and description. */
  readonly content: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.span`, drawn as the file name on one truncated line. */
  readonly title: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The consumer's `h.span`, drawn as one truncated line of muted detail. */
  readonly description: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /** The consumer's `h.div`, drawn around the actions, above the trigger. */
  readonly actions: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** One icon button for an action on the attachment, a Fuse `Button`. Chain its icon as a child. */
  readonly action: <R = never>(options: AttachmentActionOptions<Msg, R>) => ReturnType<typeof Button<Msg, R>>;
  /**
   * The consumer's builder, drawn as the primary action over the whole root, such as `h.button` or
   * `h.a.attr("href", url)`. Draw it before the actions, and name it with `aria-label`.
   */
  readonly trigger: <B extends View.PartTarget<string>>(element: B) => ReturnType<B["attr"]>;
};

/** Options for `Attachment`. */
export type AttachmentOptions<Msg, RV> = {
  /** The upload lifecycle, written as `data-state`. `done` when left out. */
  readonly state?: AttachmentState | undefined;
  /** The padding, the media and the text size. `default` when left out. */
  readonly size?: AttachmentSize | undefined;
  /** The layout, written as `data-orientation`. `horizontal` when left out. */
  readonly orientation?: AttachmentOrientation | undefined;
  /** Draws the attachment with the parts. */
  readonly view: (parts: AttachmentParts<Msg>) => View.Content<Msg, RV>;
};

const markup =
  (slot: string, recipe: string) =>
  <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
    styled(element, recipe, { "data-slot": `attachment-${slot}` });

/**
 * The attribute records of the attachment roots built so far. A copy of a root element, such as the
 * one a key gives, keeps its record, so `AttachmentGroup` knows a root under any `data-slot`,
 * whether the consumer hands it the builder or the finished element.
 */
const roots = new WeakSet<object>();

/**
 * Fuse's Attachment. It draws its `view` with the parts and returns the result.
 *
 * @template Msg - The message the attachment's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The lifecycle, the size, the orientation and the `view`.
 * @returns The attachment's view.
 */
export const Attachment = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: AttachmentOptions<Msg, RV>
): View.Content<Msg, RV> => {
  const state = options.state ?? "done";
  const size = options.size ?? "default";
  const orientation = options.orientation ?? "horizontal";
  return options.view({
    root: (element) =>
      styled(element, attachmentVariants({ size, orientation }).root(), {
        "data-slot": "attachment",
        "data-state": state,
        "data-size": size,
        "data-orientation": orientation,
      }).forward((node) => {
        const built = View.build(node, []);
        roots.add(built.attrs);
        return built;
      }),
    media: (element, media = {}) => {
      const variant = media.variant ?? "icon";
      return styled(element, attachmentVariants({ variant }).media(), {
        "data-slot": "attachment-media",
        "data-variant": variant,
      }).forward((node) => node.attr("data-skeleton-part", "attachment-media"));
    },
    aspectRatio: (element, { ratio }) =>
      styled(element, cn(aspectRatioVariants({ ratio }), slots.aspectRatio()), {
        "data-slot": "attachment-aspect-ratio",
        "data-ratio": ratio,
      }),
    content: markup("content", slots.content()),
    title: markup("title", slots.title()),
    description: markup("description", slots.description()),
    actions: markup("actions", slots.actions()),
    action: ({ label, variant, size: actionSize, element, ...button }) =>
      Button(h, {
        ...button,
        variant: variant ?? (orientation === "vertical" ? "secondary" : "ghost"),
        size: actionSize ?? "icon-xs",
        element: (element ?? h.button).attrs({ "data-slot": "attachment-action", "aria-label": label }),
      }),
    trigger: (element) => {
      if (!(element instanceof View.ElementBuilder))
        throw new Error("Attachment: the trigger part takes an element builder, such as h.button");
      // An unavailable trigger cancels its own activation, a middle-click included, as a link takes
      // no `disabled`.
      const trigger = guardAriaDisabled(
        element.forward((node) =>
          node.tag === "button" && node.elementAttrs.type === undefined ? node.attr("type", "button") : node
        )
      );
      // SAFETY: `forward` returns a copy of the consumer's builder, the type its `attr` returns.
      return styled(trigger, slots.trigger(), { "data-slot": "attachment-trigger" }) as ReturnType<
        (typeof element)["attr"]
      >;
    },
  });
};

/** Options for `AttachmentGroup`. */
export type AttachmentGroupOptions<Msg, R> = {
  /** The group's key among its siblings, for the kit's scroll area. */
  readonly key?: string | undefined;
  /** The list's name. Give the group an `aria-label` or an `aria-labelledby`. */
  readonly "aria-label"?: string | undefined;
  /** The ids of the elements that name the list, in place of `aria-label`. */
  readonly "aria-labelledby"?: string | undefined;
  /** The consumer's `h.div`, drawn as the group's root. `h.div` when left out. */
  readonly element?: TagBuilder<Msg, never, "div"> | undefined;
  /** The attachments, each one an item of the list. */
  readonly children: View.Children<Msg, R>;
};

/** A child's component name, which with its key is the child's identity to the kit. */
const componentName = (component: View.Child<unknown, unknown>["component"]): string => {
  if (Component.LazyTypeId in component) return component[Component.LazyTypeId].name;
  if (Feature.TypeId in component) return component[Feature.TypeId].name;
  return component.definition.name;
};

/**
 * The key of the list item around an app component: the component's name and its key, behind a
 * NUL prefix that app keys do not use. Two components that share a key get two items, and neither
 * item's key matches a direct attachment root's key.
 */
const itemKey = (child: View.Child<unknown, unknown>): string =>
  `\u0000attachment-item:${JSON.stringify([componentName(child.component), child.key])}`;

/**
 * Makes one direct child of the list a list item: an attachment root with no role of its own takes
 * the role, and an app component, which the group cannot see inside, goes in a plain list item
 * that snaps as an attachment does and moves with the component.
 */
const asListItem = <Msg, R>(h: Html.H<Msg>, node: View.Node<Msg, R>): View.Node<Msg, R> => {
  if (node._tag === "Element")
    return roots.has(node.attrs) && node.attrs.role === undefined
      ? { ...node, attrs: { ...node.attrs, role: "listitem" } }
      : node;
  if (node._tag !== "Child") return node;
  // A flex box, so the component's attachment stretches to the row's height as a direct one does.
  const item = h.div.attrs({ role: "listitem", class: "flex flex-none snap-start" }).key(itemKey(node));
  return View.build(item, [node]);
};

/**
 * A horizontally scrolling list of attachments, drawn on the kit's `ScrollArea`. It returns the
 * kit call's own result.
 *
 * @template Msg - The message the attachments send.
 * @template R - What the attachments require.
 * @param h - The consumer's view helper.
 * @param options - The key, the list's name, the root element and the attachments.
 * @returns The kit scroll area.
 */
export const AttachmentGroup = <Msg, R = never>(h: Html.H<Msg>, options: AttachmentGroupOptions<Msg, R>) =>
  ScrollArea(h, {
    key: options.key,
    view: (area) => {
      const items = View.build(h.div.children(options.children), []).children.map((node) =>
        asListItem(h, node)
      );
      // The list's role goes after the kit's part, whose `presentation` would win over it before.
      const list = area
        .content(h.div.attr("data-slot", "attachment-group-list").class(slots.groupList()))
        .attrs({
          role: "list",
          "aria-label": options["aria-label"],
          "aria-labelledby": options["aria-labelledby"],
        })
        .children(items);
      return styled(area.root(options.element ?? h.div), slots.group(), {
        "data-slot": "attachment-group",
      }).children(
        area
          .viewport(
            h.div
              .attr("data-slot", "attachment-group-viewport")
              .class(cn("no-scrollbar", scrollAreaViewportClass, slots.groupViewport()))
          )
          .children(list),
        area.scrollbar({
          element: h.div
            .attr("data-slot", "scroll-area-scrollbar")
            .class(
              cn(scrollAreaBarClass, scrollAreaHorizontalBarClass, scrollbarTypeVariants({ type: "hover" }))
            ),
          thumb: h.div.attr("data-slot", "scroll-area-thumb").class(scrollAreaThumbClass),
          orientation: "horizontal",
        }),
        // A parent of the group may clip, so the viewport's focus outline draws inside the root's
        // edge on this sibling, after the positioned scrollbar.
        h.span
          .attrs({ "aria-hidden": "true", "data-slot": "attachment-group-focus-indicator" })
          .class(overlayFocusRingClass)
      );
    },
  });
