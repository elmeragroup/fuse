/**
 * Fuse's Breadcrumb for Effect UI: the trail of links to the current page.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the kit's style on the consumer's builders. The kit's
 *   `NavigationLinks` writes a `<ul>` list and marks the current page on a link, where a trail is an
 *   ordered `<ol>` whose current page is no link, so the trail does not wrap it. `Breadcrumb` takes a
 *   `view` that gets the parts, and each part takes the consumer's builder and returns it, so the
 *   consumer chains attributes, handlers and children on the result. It returns the view's content,
 *   or the `LocaleReader` around it when a string comes from the nearest `LocaleProvider`.
 * - Parts: `root` (`<nav>`), `list` (`<ol>`), `item` (`<li>`), `link` (`<a>`), `page` (`<span>`),
 *   `separator` (`<li>`) and `ellipsis` (`<span>`), with React Fuse's `breadcrumb-*` slots and
 *   classes. `page` is `role="link"`, `aria-disabled="true"` and `aria-current="page"`.
 *   `separator` is `role="presentation"` and hidden from assistive technology, and draws
 *   Phosphor's `CaretRight` unless the consumer gives it children. `ellipsis` draws `DotsThree`,
 *   hidden, and a visually hidden name.
 * - Names: the landmark's name is an `aria-label` on the root's builder, else `label`, else
 *   `breadcrumb.landmark`. The ellipsis's name is its `label`, else `breadcrumb.more`. A dictionary
 *   string is in the `locale` option, else the nearest `LocaleProvider`'s locale, else `en-US`.
 * - Links: `href` and the click are the consumer's, as React Fuse's `render` hands them to a
 *   router's link. The browser's focus order and the shared focus ring on each link apply.
 *
 * **Decided differences from React Fuse**
 *
 * - React Fuse's `Breadcrumb.Link` takes a `render` element for a router's link. Here the consumer
 *   passes its own `h.a`, with its `href` and handlers, to `link`.
 * - Siblings: give two breadcrumbs in one view their own `key`, which names the `LocaleReader`
 *   around a trail whose strings come from the provider.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import { breadcrumbVariants } from "@elmeragroup/fuse-core/components/breadcrumb/breadcrumb-variants";
import { breadcrumbStrings } from "@elmeragroup/fuse-core/components/breadcrumb/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { CaretRight, DotsThree } from "./icons";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { attributed, styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Breadcrumb");

const styles = breadcrumbVariants();

/**
 * The parts a Fuse breadcrumb gives its `view`. Each takes the consumer's builder and returns it.
 *
 * @template Msg - The message the view sends.
 */
export type BreadcrumbParts<Msg> = {
  /**
   * The consumer's `h.nav`, drawn as the navigation landmark, named unless it has an `aria-label`.
   * In a flex row or a `1fr` or `auto` grid track, the trail is at least as wide as its longest
   * word, so a sibling that can shrink gives up its room before that word splits. Where the row or
   * track is narrower than the word, the trail runs past it. Pass `h.nav.class("min-w-0")` there to
   * let the trail shrink below that word, and the word then breaks across lines.
   */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "nav">) => TagBuilder<Msg, R, "nav">;
  /** The consumer's `h.ol`, drawn as the ordered list of items and separators. */
  readonly list: <R = never>(element: TagBuilder<Msg, R, "ol">) => TagBuilder<Msg, R, "ol">;
  /**
   * The consumer's `h.li`, drawn as one entry of the trail. The list sets the end margin of an item
   * a separator follows, so an end margin class on such an item does not apply. Space a trail with a
   * gap class on the list. A width class, such as `max-w-40 truncate`, caps the item in place of the
   * list's width less the 2rem room, so in a list narrower than that width and 2rem the separator
   * after it can start a line. `max-w-[min(10rem,calc(100%-2rem))]` keeps both.
   */
  readonly item: <R = never>(element: TagBuilder<Msg, R, "li">) => TagBuilder<Msg, R, "li">;
  /** The consumer's `h.a`, with its `href`, drawn as a link to an ancestor page. */
  readonly link: <R = never>(element: TagBuilder<Msg, R, "a">) => TagBuilder<Msg, R, "a">;
  /** The consumer's `h.span`, drawn as the current page. */
  readonly page: <R = never>(element: TagBuilder<Msg, R, "span">) => TagBuilder<Msg, R, "span">;
  /**
   * The consumer's `h.li`, drawn as the mark between two items. Without children it draws a caret.
   * An `<svg>` child draws at 14px. The list sets the start margin of a separator after an item,
   * which pulls it into 2rem of room the item keeps, so a start margin class does not apply. The
   * separator's width, its end margin and the list's gap together must be at most 2rem, 32px at
   * the default text size. A wider separator, or a larger gap, can wrap alone to a line of its own
   * and draw past the list's start edge.
   */
  readonly separator: <R = never>(element: TagBuilder<Msg, R, "li">) => TagBuilder<Msg, R, "li">;
  /**
   * The consumer's `h.span`, drawn as three dots that stand for items left out of the trail, named
   * by `label`, else the dictionary's `breadcrumb.more`.
   */
  readonly ellipsis: <R = never>(
    element: TagBuilder<Msg, R, "span">,
    options?: { readonly label?: string | undefined }
  ) => TagBuilder<Msg, R, "span">;
};

/**
 * Options for `Breadcrumb`.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 */
export type BreadcrumbOptions<Msg, RV> = {
  /** Names the `LocaleReader` around a trail whose strings come from the nearest provider. */
  readonly key?: string | undefined;
  /** The landmark's name. An `aria-label` on the root's builder wins over it. */
  readonly label?: string | undefined;
  /** The locale of the dictionary's strings, over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /** Draws the trail from the parts. */
  readonly view: (parts: BreadcrumbParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
};

const parts = <Msg>(
  h: Html.H<Msg>,
  format: (key: "landmark" | "more") => string,
  label: string | undefined
) =>
  ({
    root: (element) =>
      attributed(element, { "data-slot": "breadcrumb" }).forward((node) =>
        node.elementAttrs["aria-label"] === undefined
          ? node.attr("aria-label", label ?? format("landmark"))
          : node
      ),
    list: (element) => styled(element, styles.list(), { "data-slot": "breadcrumb-list" }),
    item: (element) => styled(element, styles.item(), { "data-slot": "breadcrumb-item" }),
    link: (element) => styled(element, styles.link(), { "data-slot": "breadcrumb-link" }),
    page: (element) =>
      styled(element, styles.page(), {
        "data-slot": "breadcrumb-page",
        role: "link",
        "aria-disabled": "true",
        "aria-current": "page",
      }),
    separator: (element) =>
      styled(element, styles.separator(), {
        "data-slot": "breadcrumb-separator",
        role: "presentation",
        "aria-hidden": "true",
      }).forward((node) =>
        node.content !== undefined && node.content.length > 0 ? node : node.children(CaretRight(h))
      ),
    ellipsis: (element, options = {}) =>
      styled(element, styles.ellipsis(), { "data-slot": "breadcrumb-ellipsis" }).children(
        DotsThree(h),
        h.span.class("sr-only").children(options.label ?? format("more"))
      ),
  }) satisfies BreadcrumbParts<Msg>;

/**
 * Fuse's Breadcrumb.
 *
 * @template Msg - The message the view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The landmark's name, the locale and the `view` over the parts.
 * @returns The view's content, or the `LocaleReader` that draws it in the nearest provider's locale.
 */
export const Breadcrumb = <Msg, RV = never>(h: Html.H<Msg>, options: BreadcrumbOptions<Msg, RV>) => {
  const { key, label, locale, view } = options;
  const draw = (resolved: SupportedLocale) => {
    const formatter = new LocalizedStringFormatter(resolved, breadcrumbStrings);
    return view(parts(h, (name) => formatter.format(name), label));
  };
  return locale === undefined
    ? LocaleReader(h, { key, view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE) })
    : draw(locale);
};
