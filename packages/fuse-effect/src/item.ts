/**
 * Fuse's Item for Effect UI: a row of media, a title, a description and actions, and `Item.Group`,
 * the list its rows go in.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. `Item.Group`
 *   shares its `variant` with the rows below it at any depth, as React Fuse's context does, and
 *   `Item.Root` and `Item.Separator` read it, so each is a component call that takes the row's
 *   content as `children`. `Item.Separator` is the kit's `Separator`. `Media`, `Content`, `Title`,
 *   `Description`, `Actions` and `Header` take the consumer's builder and return it, so the
 *   consumer chains classes, attributes and children on it. `Footer` takes its content as
 *   `children`, because it draws them in an inner element.
 * - Parts: `item-group`, `item`, `item-listitem`, `item-separator`, `item-media`, `item-content`,
 *   `item-title`, `item-description`, `item-actions`, `item-header`, `item-footer` and
 *   `item-footer-content`, with React Fuse's `data-variant`, `data-size`, `data-mode` and
 *   `data-item-footer`, from core's recipes.
 * - Roles: the group is a `list`. Inside it a plain row is a `listitem` itself, and a row drawn on
 *   another tag, such as a link or a button, keeps its own role inside an `item-listitem` wrapper
 *   that copies its `hidden` and `aria-hidden`. A row with a `role` of its own keeps it and gets no
 *   wrapper. A separator inside a group is hidden from assistive technology unless it names its own
 *   `aria-hidden`, and outside one it is a `separator`.
 * - Disabled: a link or button row marked `aria-disabled="true"` dims, drops its hover fill, and
 *   cancels its own click, Enter and middle-click, as React Fuse's render row does. A plain row
 *   marked so dims and keeps the clicks of the controls inside it.
 * - Footer: `hidden` collapses the footer, clips it and makes it inert, and switching between
 *   `hidden` and `visible` animates its height, from core's footer recipe.
 * - Focus: a row drawn on a link or a button takes the browser's focus and Fuse's ring. A plain row
 *   takes none.
 *
 * **Decided differences from React Fuse**
 *
 * - A row's `element`, `h.div` when left out, replaces `className`, the spread props and `render`.
 *   React Fuse wraps a grouped row when it has a `render` element. A view has no such marker, so
 *   here a grouped row is wrapped when its tag is not `div`, and the disabled guard applies on the
 *   same rows. A class chained on the element wins over the recipe's.
 * - `Item.Separator` draws the kit's `Separator` inside the component that reads the group, so it
 *   returns that component, not the kit's `<div>` builder. Its attributes and classes go on its
 *   `element` instead of being chained on the result.
 * - The guard replaces the click and middle-click handlers of a disabled link or button row with
 *   handlers that send nothing and prevent the default. React Fuse skips them through Base UI's
 *   `preventBaseUIHandler`.
 */
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import { Separator as KitSeparator } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  itemActionsClass,
  itemContentClass,
  itemDescriptionClass,
  itemHeaderClass,
} from "@elmeragroup/fuse-core/components/item/item-class";
import { itemFooterVariants } from "@elmeragroup/fuse-core/components/item/item-footer-variants";
import { itemGroupVariants } from "@elmeragroup/fuse-core/components/item/item-group-variants";
import type { ItemGroupVariant } from "@elmeragroup/fuse-core/components/item/item-group-variants";
import { itemMediaVariants } from "@elmeragroup/fuse-core/components/item/item-media-variants";
import { ITEM_TITLE_CLASSES } from "@elmeragroup/fuse-core/components/item/item-title-classes";
import { separatorClass } from "@elmeragroup/fuse-core/components/separator/separator-class";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { itemRoot } from "./internal/item-root";
import type { ItemSize, ItemVariant } from "./internal/item-root";
import { guardAriaDisabled, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

export type { ItemSize, ItemVariant } from "./internal/item-root";
export type { ItemGroupVariant } from "@elmeragroup/fuse-core/components/item/item-group-variants";

/** The media frame: `default`, `icon` for a bare glyph, or `image` for a picture. */
export type ItemMediaVariant = NonNullable<NonNullable<Parameters<typeof itemMediaVariants>[0]>["variant"]>;

/** How a footer shows: always, collapsed, or revealed with a transition. */
export type ItemFooterMode = NonNullable<NonNullable<Parameters<typeof itemFooterVariants>[0]>["mode"]>;

const { root: groupRoot, separator: groupSeparator, item: groupItem } = itemGroupVariants();

const ItemGroupShared = Schema.Struct({ variant: Schema.Literals(["default", "compact"]) });

/** Shares an `Item.Group`'s variant with the rows and separators below it at any depth. */
const ItemGroupLayout = Html.component({
  name: "FuseItemGroup",
  props: ItemGroupShared,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props }) => props,
    schema: ItemGroupShared,
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
});

/**
 * Makes a reader of the nearest `Item.Group`'s variant, `undefined` outside any group. Root and
 * Separator each make their own, so an unkeyed row and an unkeyed rule in one view are two paths.
 */
const makeItemGroupReader = <const Part extends string>(part: Part) =>
  Html.component({
    name: `Fuse${part}GroupReader`,
    model: Schema.Struct({}),
    message: Schema.Never,
    reads: { group: { provider: ItemGroupLayout, optional: true } },
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p) => ({ group: p.reads.group }),
  });

const RootGroupReader = makeItemGroupReader("Item.Root");

const SeparatorGroupReader = makeItemGroupReader("Item.Separator");

/** Options for `Item.Group`. */
export type ItemGroupOptions<Msg, RV> = {
  /** The group's key among its siblings, as a kit component's. */
  readonly key?: string | undefined;
  /**
   * The group's look. `compact` draws the rows as one connected list: no gap, tighter rows, flush
   * separators, and outline rows joined under one border with rounded outer corners. Every
   * `Item.Root` and `Item.Separator` inside reads it. `default` when left out.
   */
  readonly variant?: ItemGroupVariant | undefined;
  /**
   * The list's element, `h.div` when left out. A class chained on it wins over the group's, and a
   * `gap-*` class replaces the gap between rows.
   */
  readonly element?: TagBuilder<Msg, RV, "div"> | undefined;
  /**
   * The rows, each an `Item.Root`. A `default` group tightens its gap when one of its own rows is
   * `sm` or `xs`.
   */
  readonly children: View.Input<NoInfer<Msg>, RV>;
};

/**
 * A list of Item rows, `role="list"`.
 *
 * @template Msg - The message the rows send.
 * @template RV - What the rows require.
 * @param h - The consumer's view helper.
 * @param options - The `variant`, `element` and rows.
 * @returns The group.
 */
const Group = <Msg, RV = never>(h: Html.H<Msg>, options: ItemGroupOptions<Msg, RV>) => {
  const variant = options.variant ?? "default";
  return ItemGroupLayout(h, {
    key: options.key,
    props: { variant },
    view: () =>
      styled(options.element ?? h.div, groupRoot({ variant }), {
        role: "list",
        "data-slot": "item-group",
        "data-variant": variant,
      }).children(options.children),
  });
};

/** Options for `Item.Root`. */
export type ItemRootOptions<Msg, RV, T extends keyof HTMLElementTagNameMap> = {
  /** The row's key among its siblings, as a kit component's. */
  readonly key?: string | undefined;
  /** The row's look. `outline` draws a bordered row on the `panel` fill. `default` when left out. */
  readonly variant?: ItemVariant | undefined;
  /** The row's padding and gap. `default` when left out. */
  readonly size?: ItemSize | undefined;
  /**
   * The row's element, `h.div` when left out, such as `h.a.attr("href", "/orders")` for a link row
   * or `h.button.attr("type", "button")` for a button row. Inside `Item.Group` a row on another tag
   * than `div` keeps its own role inside a list item wrapper. A `role` on the element replaces that
   * and skips the wrapper. Mark a link row unavailable with `aria-disabled="true"`: it dims, drops
   * its hover fill, and neither follows the link nor sends its click message.
   */
  readonly element?: TagBuilder<Msg, RV, T> | undefined;
  /** The row's parts, such as `Item.Media`, `Item.Content` and `Item.Actions`. */
  readonly children: View.Input<NoInfer<Msg>, RV>;
};

/**
 * Draws a row on its element, reading the group's variant. A row on another tag than `div` takes
 * the disabled guard, and in a group sits in an `item-listitem` wrapper unless it names its role.
 */
const drawRow = <Msg, RV, T extends keyof HTMLElementTagNameMap>(
  h: Html.H<Msg>,
  element: TagBuilder<Msg, RV, T>,
  options: ItemRootOptions<Msg, RV, T>,
  group: ItemGroupVariant | undefined
) => {
  const size = options.size ?? "default";
  const ownRole = element.elementAttrs.role;
  const plain = element.tag === "div";
  const listed = group !== undefined && ownRole === undefined;
  const styledRow = itemRoot(plain ? element : guardAriaDisabled(element), {
    variant: options.variant ?? "default",
    size,
    extra: group === undefined ? undefined : groupItem({ variant: group, size }),
  });
  const row = (plain && listed ? styledRow.attr("role", "listitem") : styledRow).children(options.children);
  if (plain || !listed) return row;
  const ariaHidden = element.elementAttrs["aria-hidden"];
  return h.div
    .attrs({
      role: "listitem",
      "data-slot": "item-listitem",
      hidden: element.elementAttrs.hidden,
      "aria-hidden": ariaHidden === "true" || ariaHidden === "false" ? ariaHidden : undefined,
    })
    .children(row);
};

/**
 * One Item row. It publishes `--inner-corner`, its corner less its border and padding, for parts
 * that round with `rounded-inner`.
 *
 * @template Msg - The message the row's content sends.
 * @template RV - What the row requires.
 * @template T - The row element's tag.
 * @param h - The consumer's view helper.
 * @param options - The `variant`, `size`, `element` and the row's parts.
 * @returns The row, wrapped in a list item when its group needs one.
 */
const Root = <Msg, RV = never, T extends keyof HTMLElementTagNameMap = "div">(
  h: Html.H<Msg>,
  options: ItemRootOptions<Msg, RV, T>
) =>
  RootGroupReader(h, {
    key: options.key,
    view: ({ group }) =>
      options.element === undefined
        ? drawRow<Msg, RV, "div">(h, h.div, { ...options, element: undefined }, group?.variant)
        : drawRow(h, options.element, options, group?.variant),
  });

/** Options for `Item.Separator`. */
export type ItemSeparatorOptions<Msg, R> = {
  /** The separator's key among its siblings, as a kit component's. */
  readonly key?: string | undefined;
  /**
   * The rule's element, `h.div` when left out. Inside `Item.Group` the rule is hidden from
   * assistive technology, because a list may own only list items. Write `aria-hidden="false"` on it
   * to expose the rule there.
   */
  readonly element?: TagBuilder<Msg, R, "div"> | undefined;
};

/**
 * A rule between Item rows, the kit's `Separator` drawn with Fuse's hairline.
 *
 * @template Msg - The message the rule's handlers send.
 * @template R - The rule's requirements.
 * @param h - The consumer's view helper.
 * @param options - The `element`.
 * @returns The rule.
 */
const ItemSeparator = <Msg, R = never>(h: Html.H<Msg>, options: ItemSeparatorOptions<Msg, R> = {}) =>
  SeparatorGroupReader(h, {
    key: options.key,
    view: ({ group }) => {
      const element: TagBuilder<Msg, R, "div"> = options.element ?? h.div;
      const rule = styled(element, cn(separatorClass, groupSeparator({ variant: group?.variant })), {
        "data-slot": "item-separator",
      });
      // Only a grouped rule that names no `aria-hidden` of its own gets one, so the element's own
      // value stays in and out of a group.
      const hidden = group !== undefined && element.elementAttrs["aria-hidden"] === undefined;
      return KitSeparator(h, { element: hidden ? rule.attr("aria-hidden", "true") : rule });
    },
  });

/**
 * The row's leading media, in the `item-media` slot with `data-variant`. `icon` sizes a bare glyph
 * to 16px, and `image` frames a picture in a rounded square sized by the row's `size`. Beside a
 * description, `default` and `image` media top-align with the content, and `icon` media centers its
 * glyph on the title's first line.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The media `variant`, `default` when left out.
 * @returns The builder, styled.
 */
const Media = <B extends View.PartTarget<string>>(
  element: B,
  options: { readonly variant?: ItemMediaVariant | undefined } = {}
): ReturnType<B["attr"]> => {
  const variant = options.variant ?? "default";
  return styled(element, itemMediaVariants({ variant }), {
    "data-slot": "item-media",
    "data-variant": variant,
    "data-skeleton-part": "item-media",
  });
};

/**
 * The column of the title and the description. It takes the row's spare width. When its longest
 * word does not fit beside the media, the column moves below the media. A word wider than the row
 * breaks inside the column. Draw it as a direct child of `Item.Root`, because the row caps only a
 * direct child at its width, and a long word behind a `display: contents` wrapper runs past the row.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Content = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, itemContentClass, { "data-slot": "item-content" });

/**
 * The row's title, in the label type. A title of text alone lays out as a block and breaks a word
 * wider than its column, so draw a decoration that must sit beside its text, such as a status dot,
 * as an element child rather than a `::before`. In a title with an element child, such as a Badge
 * or a link, a word wider than the column runs past a narrow row.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Title = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, ITEM_TITLE_CLASSES, { "data-slot": "item-title" });

/**
 * The row's description, clamped to two lines.
 *
 * @param element - The consumer's builder, such as `h.p`.
 * @returns The builder, styled.
 */
const Description = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, itemDescriptionClass, { "data-slot": "item-description" });

/**
 * The row's trailing controls, centered on the row.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Actions = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, itemActionsClass, { "data-slot": "item-actions" });

/**
 * A full-width line above the row's media and content. A header of text alone breaks a word that
 * does not fit on a line, such as an email address. In a header with an element child, such a word
 * runs past a narrow row.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Header = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, itemHeaderClass, { "data-slot": "item-header" });

/** Options for `Item.Footer`. */
export type ItemFooterOptions<Msg, RV> = {
  /** The footer's element, `h.div` when left out. A class chained on it wins over the recipe's. */
  readonly element?: TagBuilder<Msg, RV, "div"> | undefined;
  /**
   * The footer's display mode. `hidden` collapses its row to zero height, clips it and makes it
   * inert. Switching between `hidden` and `visible` animates the height with a fade and a short
   * slide, so content below moves instead of jumping. Switching to `default` snaps. `default` when
   * left out.
   */
  readonly mode?: ItemFooterMode | undefined;
  /**
   * The footer's content, drawn in an inner `item-footer-content` element. A `hidden` or `visible`
   * footer clips content that reaches more than 0.25rem past that element's box. A `default`
   * footer never clips.
   */
  readonly children: View.Input<NoInfer<Msg>, RV>;
};

/**
 * A full-width line below the row's media and content, which can collapse. It writes `inert` while
 * `hidden`, and keeps an `inert` the element names itself in the other modes.
 *
 * @template Msg - The message its content sends.
 * @template RV - What its content requires.
 * @param h - The consumer's view helper.
 * @param options - The `mode`, `element` and content.
 * @returns The footer.
 */
const Footer = <Msg, RV = never>(h: Html.H<Msg>, options: ItemFooterOptions<Msg, RV>) => {
  const mode = options.mode ?? "default";
  const { root, content } = itemFooterVariants({ mode });
  return styled(options.element ?? h.div, root(), { "data-slot": "item-footer", "data-mode": mode })
    .forward((node) =>
      node.attrs({
        "data-item-footer": mode,
        inert: mode === "hidden" ? "" : node.elementAttrs.inert,
      })
    )
    .children(h.div.attr("data-slot", "item-footer-content").class(content()).children(options.children));
};

/** The Item row, its group and its parts. */
export const Item = {
  Root,
  Group,
  Separator: ItemSeparator,
  Media,
  Content,
  Title,
  Description,
  Actions,
  Header,
  Footer,
};
