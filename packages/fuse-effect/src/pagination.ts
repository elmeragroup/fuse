/**
 * Fuse's Pagination for Effect UI: links between the pages of a list, drawn on the kit's
 * `NavigationLinks`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: the kit's `NavigationLinks`, a `<nav>` with a list of links where the link to the page
 *   on screen is the current one. React Fuse uses no kit for it. The consumer's model holds the
 *   page: `props.page` marks the current link, and a press on a link sends `onPageChange` with the
 *   link's page, which the consumer stores and passes back. It returns the kit call's own result,
 *   or the `LocaleReader` around it when a string comes from the nearest `LocaleProvider`.
 * - Parts: `root` (`<nav>`, `role="navigation"`), `content` (`<ul>`), `item` (`<li>`), `pageLink`
 *   (`<a>`), `previous` and `next` (`<a>`, with a caret and their text) and `ellipsis` (`<span>`),
 *   with React Fuse's `pagination-*` slots and classes. `root` and `item` are the kit's parts.
 *   React Fuse's `PaginationLink` is `pageLink`, which takes a page where the kit's `link` takes
 *   `active`, so it keeps a name of its own. Links take Button's `buttonVariants`: the current page
 *   is `outline` with `aria-current="page"`, the others `ghost`. Each link writes
 *   `data-skeleton-part="pagination-link"`, so a SkeletonReveal draws it as one block.
 * - Pages: `pageLink({ element, page })` links to `page`. `previous` and `next` link to the page before
 *   and after `props.page` unless given their own `page`. Whether to draw them at the first and the
 *   last page is the consumer's, as in React Fuse.
 * - Presses: given `onPageChange`, a press on a link with the primary button and no modifier key
 *   sends its message and cancels the browser's navigation, so the `href` serves a new tab or a
 *   crawler. A press with a modifier key, or one `onPageChange` returns `undefined` for, is the
 *   browser's. The press is handled on a layer of Fuse's own, so a
 *   `click` handler the consumer sets on the link runs as well. Without `onPageChange`, following a
 *   link is the browser's and the router's.
 * - Names: the landmark's name is an `aria-label` on the root's builder, else `label`, else
 *   `pagination.landmark`. Previous and Next are named by an `aria-label` on their builder, else
 *   `label`, else `pagination.goToPrevious` and `pagination.goToNext`, and show `text`, else
 *   `pagination.previous` and `pagination.next`. The ellipsis's hidden name is its `label`, else
 *   `pagination.morePages`. A dictionary string is in the `locale` option, else the nearest
 *   `LocaleProvider`'s locale, else `en-US`.
 *
 * **Decided differences from React Fuse**
 *
 * - The kit's links: each link also writes `data-active` on the current one and
 *   `data-navigation-item`, and the arrow keys move focus between the links, Right and Left in
 *   the default horizontal row. Every link stays in the tab order, as in React Fuse.
 * - Page changes are messages, as the kit's components send theirs. React Fuse's links are plain
 *   anchors that leave the press to the router.
 * - Siblings: give two paginations in one view their own `key`, as two kit components need.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { NavigationLinks } from "effect/ui/kit";
import type { NavigationLinksProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { paginationStrings } from "@elmeragroup/fuse-core/components/pagination/intl/index";
import {
  paginationNumberClass,
  paginationVariants,
} from "@elmeragroup/fuse-core/components/pagination/pagination-variants";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import type { SkeletonPart } from "@elmeragroup/fuse-core/theme/tokens/skeleton-roles";

import type { ButtonSize } from "./button";
import { CaretLeft, CaretRight, DotsThree } from "./icons";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { makePressRelay, relayPresses } from "./internal/press-relay";
import { attributed, styled, withDefaults } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Pagination");

const { base, content, link, linkIcon, ellipsis, ellipsisIcon } = paginationVariants();

type StringKey = "landmark" | "previous" | "next" | "goToPrevious" | "goToNext" | "morePages";

/** The two edges differ by their slot, caret, strings, recipe arm and page step. */
const EDGES = {
  previous: {
    slot: "pagination-previous",
    icon: CaretLeft,
    labelKey: "goToPrevious",
    textKey: "previous",
    link: paginationVariants({ direction: "previous" }).link,
    step: -1,
  },
  next: {
    slot: "pagination-next",
    icon: CaretRight,
    labelKey: "goToNext",
    textKey: "next",
    link: paginationVariants({ direction: "next" }).link,
    step: 1,
  },
} as const;

/**
 * The links' presses, on a layer of Fuse's own, so a `click` handler the consumer sets on a link
 * runs as well. A press that sends a message cancels the browser's navigation.
 */
const PagePresses = makePressRelay("Pagination", { preventDefault: true });

/** The parts the kit's `NavigationLinks` hands its view. */
type NavigationLinksParts = Component.Headless.Parts<typeof NavigationLinks>;

/**
 * What a link part takes: the consumer's `h.a`, with its `href`, the page it links to and the
 * link's size.
 *
 * @template Msg - The message the view sends.
 * @template R - The element's requirements.
 */
export type PaginationLinkOptions<Msg, R = never> = {
  readonly element: TagBuilder<Msg, R, "a">;
  /** The page the link goes to. It is the current link when it is `props.page`. */
  readonly page: number;
  /** The link's size, one of Button's sizes. `icon` when left out. */
  readonly size?: ButtonSize | undefined;
};

/**
 * What `previous` and `next` take: the consumer's `h.a`, and the edge's page, size, text and name.
 *
 * @template Msg - The message the view sends.
 * @template R - The element's requirements.
 */
export type PaginationEdgeOptions<Msg, R = never> = {
  readonly element: TagBuilder<Msg, R, "a">;
  /** The page the link goes to. The page before or after `props.page` when left out. */
  readonly page?: number | undefined;
  /** The link's size, one of Button's sizes. `default` when left out. */
  readonly size?: ButtonSize | undefined;
  /** The visible text beside the caret. The dictionary's when left out. */
  readonly text?: string | undefined;
  /** The link's name, such as "Go to previous page". An `aria-label` on the builder wins over it. */
  readonly label?: string | undefined;
};

/**
 * The parts a Fuse pagination gives its `view`. Each takes the consumer's builder and returns it.
 *
 * @template Msg - The message the view sends.
 */
export type PaginationParts<Msg> = {
  /** The consumer's `h.nav`, drawn as the navigation landmark, named unless it has an `aria-label`. */
  readonly root: NavigationLinksParts["root"];
  /** The consumer's `h.ul`, drawn as the row of page links. It wraps in a narrow container. */
  readonly content: <R = never>(element: TagBuilder<Msg, R, "ul">) => TagBuilder<Msg, R, "ul">;
  /** The consumer's `h.li`, drawn as one entry of the row, holding a link or an ellipsis. */
  readonly item: NavigationLinksParts["item"];
  /** A link to one page, the current one when its `page` is `props.page`. */
  readonly pageLink: <R = never>(options: PaginationLinkOptions<Msg, R>) => TagBuilder<Msg, R, "a">;
  /** The link to the previous page, with a caret before its text. */
  readonly previous: <R = never>(options: PaginationEdgeOptions<Msg, R>) => TagBuilder<Msg, R, "a">;
  /** The link to the next page, with a caret after its text. */
  readonly next: <R = never>(options: PaginationEdgeOptions<Msg, R>) => TagBuilder<Msg, R, "a">;
  /**
   * The consumer's `h.span`, drawn as three dots that stand for pages left out of the row, named
   * by `label`, else the dictionary's `pagination.morePages`.
   */
  readonly ellipsis: <R = never>(
    element: TagBuilder<Msg, R, "span">,
    options?: { readonly label?: string | undefined }
  ) => TagBuilder<Msg, R, "span">;
};

/**
 * Options for `Pagination`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 */
export type PaginationOptions<Msg, RV> = {
  /** Names the kit component, and the `LocaleReader` around one whose strings come from the provider. */
  readonly key?: string | undefined;
  /** The page on screen, which the consumer's model holds, and the direction the links run in. */
  readonly props: { readonly page: number; readonly orientation?: NavigationLinksProps["orientation"] };
  /**
   * The message a press on a link sends, with the link's page. A press it returns a message for
   * cancels the browser's navigation. Return `undefined` to leave a press to the browser and the
   * router, which follow the link's `href`.
   */
  readonly onPageChange?: ((event: { readonly page: number }) => NoInfer<Msg> | undefined) | undefined;
  /** The landmark's name. An `aria-label` on the root's builder wins over it. */
  readonly label?: string | undefined;
  /** The locale of the dictionary's strings, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** Draws the pagination from the parts. */
  readonly view: (parts: PaginationParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Pagination drawn on the kit's `NavigationLinks`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The page, `onPageChange`, the names, the locale and the `view` over the parts.
 * @returns The kit `NavigationLinks`, or the `LocaleReader` that draws it in the nearest provider's
 *   locale.
 */
export const Pagination = <Msg, RV = never>(h: Html.H<Msg>, options: PaginationOptions<Msg, RV>) => {
  const { key, props, onPageChange, label, locale, view } = options;
  const draw = (resolved: SupportedLocale) => {
    const formatter = new LocalizedStringFormatter(resolved, paginationStrings);
    const format = (name: StringKey): string => formatter.format(name);
    return NavigationLinks<Msg, RV>(h, {
      key,
      props: { orientation: props.orientation },
      view: (kit) =>
        relayPresses<Msg, RV>(h, PagePresses, {
          view: (press) => {
            const pageLink = <R>(element: TagBuilder<Msg, R, "a">, page: number, size: ButtonSize) => {
              const active = page === props.page;
              const slotted = element.attrs({ "data-slot": "pagination-link" });
              return styled(
                kit.link({
                  element:
                    onPageChange === undefined
                      ? slotted
                      : // A press with the primary button and no modifier key sends the message
                        // `onPageChange` returns for it, resolved once, here. A press it returns
                        // `undefined` for, or one with a modifier key, is the browser's.
                        press(slotted, ({ button, shift, ctrl, alt, meta }) =>
                          button !== 0 || shift || ctrl || alt || meta ? undefined : onPageChange({ page })
                        ),
                  active,
                }),
                // Forced colors draw the outline and ghost variants alike, so the current page takes
                // the forced highlight there.
                cn(
                  buttonVariants({ variant: active ? "outline" : "ghost", size }),
                  "aria-[current=page]:forced-highlight",
                  link()
                )
              ).forward((node) => node.attr("data-skeleton-part", "pagination-link" satisfies SkeletonPart));
            };
            const edge =
              (direction: keyof typeof EDGES) =>
              <R>({ element, page, size = "default", text, label: name }: PaginationEdgeOptions<Msg, R>) => {
                const spec = EDGES[direction];
                const caret = spec.icon(h, { element: h.svg.class(linkIcon()) });
                const copy = h.span.children(text ?? format(spec.textKey));
                return withDefaults(
                  styled(
                    pageLink(element, page ?? props.page + spec.step, size).attrs({ "data-slot": spec.slot }),
                    spec.link()
                  ),
                  { "aria-label": name ?? format(spec.labelKey) }
                ).children(...(direction === "previous" ? [caret, copy] : [copy, caret]));
              };
            return view({
              root: (element) =>
                withDefaults(
                  styled(kit.root(element), base(), { "data-slot": "pagination", role: "navigation" }),
                  { "aria-label": label ?? format("landmark") }
                ),
              content: (element) =>
                styled(kit.list(element), content(), { "data-slot": "pagination-content" }),
              item: (element) => attributed(kit.item(element), { "data-slot": "pagination-item" }),
              pageLink: ({ element, page, size = "icon" }) => {
                const anchor = pageLink(element, page, size);
                return size === "icon" ? styled(anchor, paginationNumberClass) : anchor;
              },
              previous: edge("previous"),
              next: edge("next"),
              ellipsis: (element, ellipsisOptions = {}) =>
                styled(element, ellipsis(), { "data-slot": "pagination-ellipsis" }).children(
                  DotsThree(h, { element: h.svg.class(ellipsisIcon()) }),
                  h.span.class("sr-only").children(ellipsisOptions.label ?? format("morePages"))
                ),
            });
          },
        }),
    });
  };
  return locale === undefined
    ? LocaleReader(h, { key, view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE) })
    : draw(locale);
};
