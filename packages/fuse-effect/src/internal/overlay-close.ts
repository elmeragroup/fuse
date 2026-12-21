import { LocalizedStringFormatter } from "@internationalized/string";
import type { LocalizedStringDictionary } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import { overlayCornerCloseClass } from "@elmeragroup/fuse-core/components/overlay/overlay-corner-close-class";
import { X } from "@elmeragroup/fuse-core/icons/phosphor/x";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { DEFAULT_LOCALE, makeLocaleReader } from "./locale-reader";
import type { LocaleReader as Reader } from "./locale-reader";
import { phosphorIcon } from "./phosphor-icon";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

const LocaleReader = makeLocaleReader("OverlayClose");

/** The close button's cross, Phosphor's bold `X` as React Fuse draws it. */
const cross = phosphorIcon(X);

/** The corner close button's classes after its recipe: the widened hit area and the overlay corner. */
export const cornerCloseClass = cn("hit-area-1", overlayCornerCloseClass);

/** Where an overlay's string comes from, in the order it is looked for. */
export type LocalizedLabelOptions<K extends string> = {
  /** The caller's own `LocaleReader`, so two families' labels in one view are two children. */
  readonly reader: Reader;
  /** The instance's key for its `LocaleReader`, unique among the overlay's children. */
  readonly key: string;
  /** The consumer's own text, which wins over every locale's. */
  readonly explicit: string | undefined;
  /** The overlay's `locale` option, which wins over the nearest `LocaleProvider`'s. */
  readonly locale: SupportedLocale | undefined;
  /** The dictionary that holds the string. */
  readonly strings: LocalizedStringDictionary<K, string>;
  /** The string's key in `strings`. */
  readonly name: K;
  /**
   * Whether the `LocaleReader` is drawn even when `explicit` or `locale` resolves the string, so
   * adding or dropping either keeps the leaf mounted and a focused button keeps its focus. Left
   * out, only the provider case draws the reader, so a leaf with no state needs no key.
   */
  readonly keepReader?: boolean | undefined;
};

/**
 * Draws a leaf with an overlay's localized string: `explicit` when given, else the string in
 * `locale`, else in the nearest `LocaleProvider`'s locale, else in `en-US`. The provider case, or
 * every case with `keepReader`, draws a `LocaleReader` around the leaf.
 *
 * @template Msg - The message the overlay's view sends.
 * @template K - The dictionary's keys.
 * @template Out - What `draw` returns.
 * @param h - The consumer's view helper.
 * @param options - Where the string comes from.
 * @param draw - Draws the leaf with the resolved string.
 * @returns The leaf, or a `LocaleReader` that draws it.
 */
export const localizedLabel = <Msg, K extends string, Out extends View.Content<Msg, never>>(
  h: Html.H<Msg>,
  options: LocalizedLabelOptions<K>,
  draw: (label: string) => Out
) => {
  const { reader: Reader, key, explicit, locale, strings, name, keepReader } = options;
  const formatIn = (resolved: SupportedLocale): string =>
    new LocalizedStringFormatter(resolved, strings).format(name);
  const known = explicit ?? (locale === undefined ? undefined : formatIn(locale));
  return known === undefined || keepReader === true
    ? Reader(h, { key, view: (reader) => draw(known ?? formatIn(reader.locale ?? DEFAULT_LOCALE)) })
    : draw(known);
};

/** What the corner close button takes from its overlay. */
export type CornerCloseOptions = {
  /** The button's `data-slot`, such as `dialog-close`. */
  readonly slot: string;
  /** The instance's key for its `LocaleReader`. */
  readonly key: string;
  /** The consumer's accessible name, which wins over every locale's. */
  readonly closeLabel: string | undefined;
  /** The overlay's `locale` option. */
  readonly locale: SupportedLocale | undefined;
  /**
   * The classes after the button recipe: the widened hit area and the overlay corner, 16px in from
   * each edge, when left out. Toast's close sits 8px in and keeps the recipe's hit area, as React
   * Fuse's does.
   */
  readonly class?: string | undefined;
};

/** What the corner close button draws once its name is resolved. */
export type CornerCloseLeafOptions = {
  /** The button's `data-slot`, such as `toast-close`. */
  readonly slot: string;
  /** The button's accessible name. */
  readonly label: string;
  /** The classes after the button recipe, as `CornerCloseOptions.class` takes them. */
  readonly class?: string | undefined;
};

/**
 * The corner close button with its name already resolved, and no `LocaleReader` around it, for an
 * overlay that resolves its own locale. A view may draw several for one instance, such as one
 * close button per breakpoint, because none takes a key.
 *
 * @template Msg - The message the overlay's view sends.
 * @param h - The consumer's view helper.
 * @param close - The overlay's close part, which makes a press close it.
 * @param options - The slot, the name and the classes.
 * @returns The button.
 */
export const cornerCloseLeaf = <Msg>(
  h: Html.H<Msg>,
  close: (element: TagBuilder<Msg, never, "button">) => TagBuilder<Msg, never, "button">,
  options: CornerCloseLeafOptions
) =>
  close(
    styled(
      h.button.attrs({
        "data-slot": options.slot,
        "data-size": "icon-sm",
        "data-skeleton-part": "button",
        "aria-label": options.label,
      }),
      cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), options.class ?? cornerCloseClass)
    )
  ).children(cross(h));

/**
 * The corner close button the overlays share, as React Fuse's `OverlayCloseButton` with the corner
 * class: a ghost `icon-sm` button with a widened hit area and a decorative cross, named by the
 * overlay's `close` string as `localizedLabel` resolves it.
 *
 * @template Msg - The message the overlay's view sends.
 * @param h - The consumer's view helper.
 * @param close - The overlay's close part, which makes a press close it.
 * @param options - The slot, the key and the name's sources.
 * @returns The `LocaleReader` that draws the button, so a name that arrives later keeps its focus.
 */
export const cornerCloseButton = <Msg>(
  h: Html.H<Msg>,
  close: (element: TagBuilder<Msg, never, "button">) => TagBuilder<Msg, never, "button">,
  options: CornerCloseOptions
) =>
  localizedLabel(
    h,
    {
      reader: LocaleReader,
      key: options.key,
      explicit: options.closeLabel,
      locale: options.locale,
      strings: overlayCloseStrings,
      name: "close",
      keepReader: true,
    },
    (label) => cornerCloseLeaf(h, close, { slot: options.slot, label, class: options.class })
  );

/** What the footer close button takes from its overlay. */
export type FooterCloseOptions = {
  /**
   * The key of the text's `LocaleReader`, unique among the overlay view's children. The reader, and
   * so the key, is used only when the text comes from the nearest `LocaleProvider`.
   */
  readonly key: string;
  /** The consumer's text, which wins over every locale's. */
  readonly closeLabel: string | undefined;
  /** The overlay's `locale` option. */
  readonly locale: SupportedLocale | undefined;
};

/**
 * The footer close button, as React Fuse's `OverlayFooterCloseButton`: the overlay's prepared
 * button with the overlay's `close` string as its text, as `localizedLabel` resolves it. The caller
 * draws and keys the button on its close part during the kit's render. A `LocaleReader` draws the
 * text only when it comes from the nearest `LocaleProvider`. The reader is the button's child, so a
 * reader that appears, remounts or goes away keeps the button and its focus.
 *
 * @template Msg - The message the overlay's view sends.
 * @param h - The consumer's view helper.
 * @param button - The button, already drawn on the overlay's close part.
 * @param options - The reader's key and the text's sources.
 * @returns The button, with its text or the reader that draws it.
 */
export const footerCloseButton = <Msg>(
  h: Html.H<Msg>,
  button: TagBuilder<Msg, never, "button">,
  options: FooterCloseOptions
) =>
  button.children(
    localizedLabel(
      h,
      {
        reader: LocaleReader,
        key: options.key,
        explicit: options.closeLabel,
        locale: options.locale,
        strings: overlayCloseStrings,
        name: "close",
      },
      View.text
    )
  );
