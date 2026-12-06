/**
 * Fuse's Loader for Effect UI: a spinner in a polite status region, for a pending state.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.div` in the shape of the kit's
 *   `Separator`. It is a view function that returns the `<div>` builder with the spinner and the
 *   hidden label inside. Loader draws its own children.
 * - Parts: `loader`, with `role="status"`, as React Fuse writes it, around Phosphor's bold
 *   `SpinnerGap`, hidden from screen readers, and a visually hidden label.
 * - Label: `label`, else the element's `aria-label`, else "Loading" in the `locale` option's
 *   language, else the nearest `LocaleProvider`'s, else `en-US`. React Fuse reads the provider
 *   only, and throws without one. Only the provider case draws a `LocaleReader` in the region, and
 *   two such Loaders in one view each need a `key`, an element key or an `id`, as every reader
 *   does.
 * - Skeleton: the region writes `data-skeleton-part="loader"` over the consumer's, as React Fuse
 *   does. It is not focusable.
 */
import type * as Html from "effect/ui/html/Html";

import { loaderStrings } from "@elmeragroup/fuse-core/components/loader/intl/index";
import { loaderVariants } from "@elmeragroup/fuse-core/components/loader/loader-variants";
import { SpinnerGap } from "@elmeragroup/fuse-core/icons/phosphor/spinner-gap";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { makeLocaleReader } from "./internal/locale-reader";
import { localizedLabel } from "./internal/overlay-close";
import { phosphorIcon } from "./internal/phosphor-icon";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const LocaleReader = makeLocaleReader("Loader");

const spinner = phosphorIcon(SpinnerGap);

/** The default label's reader key, scoped to Loader so it cannot meet another component's. */
const readerKey = (instance: string | undefined): string =>
  instance === undefined ? "loader-label" : `loader-label:${instance}`;

type LoaderRecipe = NonNullable<Parameters<typeof loaderVariants>[0]>;

/**
 * A `<div>` builder: what `Loader` accepts as `element`, from the consumer's `h.div`, and what it
 * returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type LoaderElement<Msg, R = never> = TagBuilder<Msg, R, "div">;

/**
 * Options for `Loader`: the recipe axes, the label and its locale, and the element.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type LoaderOptions<Msg, R> = {
  /** The consumer's `h.div`, to stack a part on it. `h.div` when left out. */
  readonly element?: LoaderElement<Msg, R> | undefined;
  /** The color. `default` is the only value. */
  readonly variant?: LoaderRecipe["variant"];
  /** The spinner's size. The padding around it stays the same. */
  readonly size?: LoaderRecipe["size"];
  /**
   * The text the status region announces, visually hidden. Without it, the region reads the
   * element's `aria-label`, then "Loading" in the reader's locale. A live region announces only a
   * change to its text, so keep the Loader drawn while loading runs, or draw it inside a live
   * region that is already drawn.
   */
  readonly label?: string | undefined;
  /** The language of the default "Loading", which wins over the nearest `LocaleProvider`'s. */
  readonly locale?: SupportedLocale | undefined;
  /**
   * The key of the `LocaleReader` that draws the default label, unique among the Loaders that draw
   * one in the same view. The element's own key, then its `id`, when left out. One such Loader in
   * a view needs none.
   */
  readonly key?: string | undefined;
};

/**
 * Fuse's Loader. It returns the `<div>` builder of the status region, with the spinner and the
 * label inside.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The recipe axes, `label`, `locale` and `element`.
 * @returns The `<div>` builder.
 */
export const Loader = <Msg, R = never>(
  h: Html.H<Msg>,
  options: LoaderOptions<Msg, R> = {}
): LoaderElement<Msg, R> => {
  const { element, variant = "default", size = "default", label, locale, key } = options;
  const { base, icon } = loaderVariants({ variant, size });
  const region: LoaderElement<Msg, R> = element ?? h.div;
  // A forward hook gets the finished builder without its key, so the reader key reads it here.
  const instance = key ?? region.elementKey;
  return styled(region.attrs({ "data-slot": "loader", role: "status" }), base()).forward((node) =>
    node.attr("data-skeleton-part", "loader").children(
      spinner(h, { element: h.svg.class(icon()) }),
      localizedLabel(
        h,
        {
          reader: LocaleReader,
          key: readerKey(instance ?? node.elementAttrs.id),
          explicit: label ?? node.elementAttrs["aria-label"],
          locale,
          strings: loaderStrings,
          name: "loading",
        },
        (text) => h.span.class("sr-only").children(text)
      )
    )
  );
};
