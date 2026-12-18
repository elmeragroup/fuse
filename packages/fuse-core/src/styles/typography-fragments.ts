/**
 * Package-private typography fragments shared by Heading, Text and Link. Nothing here is
 * exported through `package.json#exports`. The recipes stay public from their own entries as
 * `headingVariants`, `textVariants` and `linkVariants`.
 *
 * Size, font, weight, leading, prose, truncate and descendant size selectors
 * stay on the recipes, because those axes differ on purpose.
 *
 * Heading and Text compose this recipe with `tv({ extend: typographyFragments, … })`
 * so they inherit `variant` and `align` without restating the class strings. Text
 * then adds `success` and `justify`. Link does not extend, because `extend` would merge
 * every arm into `LinkProps["variant"]`. Instead it reads
 * `typographyFragments.variants.variant`, leaves out `secondary` and `inherit`, and
 * re-keys the `destructive` class as `error`.
 *
 * `destructive` keeps the ref value name; the class is `text-error`.
 *
 * `brand` sets `text-brand-ink`, not `text-brand`. `--brand` fills brand shapes and falls under
 * 4.5:1 on the page in some themes, and `--brand-ink` is the brand stepped to 4.5:1 on the page
 * and on a Card.
 *
 * `secondary` is an identity alias of `foreground`, kept for consumer compatibility and
 * deprecated: `--secondary` is a surface token, never a text role. See the arm itself.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * The `variant` prop of `Heading`, `Text`, `Span` and `Link`, over each one's own variant union.
 * It is package-private.
 *
 * @template Variant - The component's variant union.
 */
export type TextColorProps<Variant> = {
  /**
   * The text color. `default` takes the color of the text around it, so text in an error message
   * is the error color. The others set a text role. `brand` sets the brand color as text at 4.5:1
   * or more on the page and on a Card in every theme. On another surface, such as a filled panel
   * or the Sidebar, check its contrast. To recolor brand text, override `--brand-ink`, not
   * `--brand`, on the element that carries the theme attributes. Some themes declare
   * `--brand-ink` as its own color, and a `--brand` override leaves that color unchanged.
   */
  variant?: Variant;
};

/**
 * The overflow wrap a block Heading or Text sets on its own box, `break-word` at zero specificity.
 * A URL, a path, an email or a long compound wider than the box breaks inside the word instead of
 * running past it. A word breaks only when it does not fit on a line by itself, so the min-content
 * width keeps the longest word and a parent that sizes to its content sizes as before.
 *
 * At zero specificity a `wrap-*` utility or an unlayered `overflow-wrap` declaration wins: a
 * consumer's class, a part's slot class such as `Timeline.Title`'s, and a part's rule for its
 * children such as DropdownMenu's `wrap-anywhere` on a label's Text. A class in
 * `@layer components` loses, because Fuse's utilities come in a later layer.
 *
 * The class applies only to the block elements Heading and Text render: `h1` to `h6`, `p`, `div`
 * and `li`. A Heading or Text rendered as a phrasing element, such as `span`, `strong` or `a`, sets
 * none, as Span sets none, and inherits `overflow-wrap` from the text around it. That is a Text's
 * `break-word`, or `anywhere` inside a part whose box sizes to its content and must shrink, such
 * as a RadioGroup option, `Field.Label`, a Dialog title or a menu row. A declared wrap on an inline
 * element would replace the part's inherited one, and the part would stop shrinking below the word.
 */
export const breakWordClass = "[:where(&:is(h1,h2,h3,h4,h5,h6,p,div,li))]:wrap-break-word";

export const typographyFragments = tv({
  variants: {
    variant: {
      default: "text-inherit",
      foreground: "text-foreground",
      primary: "text-primary",
      /**
       * @deprecated Identity alias of `foreground`. `--secondary` is a surface token, not
       * a text role, and a `muted-foreground` remap fails 4.5:1 at `xs` in several themes.
       * Use `foreground`, or `muted` where a softer tone is wanted; the arm is kept for
       * consumer compatibility and can only be removed in a major.
       */
      secondary: "text-foreground",
      brand: "text-brand-ink",
      muted: "text-muted-foreground",
      inherit: "text-inherit",
      destructive: "text-error",
    },
    align: {
      left: "text-left",
      center: "text-center",
      right: "text-right",
    },
  },
});
