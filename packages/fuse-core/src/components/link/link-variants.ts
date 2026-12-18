import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { nativeDisabledStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { typographyFragments } from "@elmeragroup/fuse-core/styles/typography-fragments";
import { restUnderlineClass, selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * Text's colors minus the two arms Link leaves out, with Text's `destructive` class under
 * Link's own `error` key. `secondary` is Text's deprecated alias of `foreground` and `inherit`
 * repeats `default`, so neither would draw a distinct link. `extend: typographyFragments` would
 * merge every arm and widen `LinkProps["variant"]` with them.
 */
const {
  destructive: errorColorClass,
  secondary: _secondary,
  inherit: _inherit,
  ...linkColorClasses
} = typographyFragments.variants.variant;

/**
 * The public recipe, exported from `@elmeragroup/fuse/link` beside `Link`.
 *
 * Link is text in a sentence, so the base sets no font, size, line height or display. The anchor
 * stays `inline`, takes the surrounding text's type and wraps with it. `weight` leaves the
 * sentence's weight unless it is set. The underline offset and thickness are in `em`, so they
 * scale with whatever size the sentence is set in, with a 1px floor that keeps a small line
 * visible. The base layer's `a[data-slot]` reset in `fuse.css` clears the browser's link color
 * and underline first, and weighs nothing, so these classes and a consumer's own win.
 *
 * `underline` sets the cue that tells a link from its sentence.
 * - `always`, the default, underlines at rest in the text's own color at `max(1px,0.0625em)` and
 *   doubles the line to `max(2px,0.125em)` under the pointer. The default color is the sentence's
 *   own, and `primary` is the text color in several themes, so in a sentence the underline is the
 *   only cue that the text is a link. For why the line sets its own color and thickness, see
 *   `restUnderlineClass` in `styles/utils.ts`.
 * - `hover` underlines only under the pointer, for a link whose place already reads as a link,
 *   such as a row of footer links.
 * - `none` draws no underline at rest or under the pointer, for a link its place already marks,
 *   such as a card's title or a nav item. The text keeps full opacity under the pointer. `muted`
 *   and `brand` text sit near the 4.5:1 floor in some themes, and an 80% fade would take
 *   Fjordkraft's neutral light muted text from 4.98:1 to 3.35:1.
 *
 * The keyboard ring paints the shared self focus ring. `box-decoration-clone` gives each line
 * of a wrapped link its own whole ring, where the default slicing leaves the line ends open.
 * An inline SVG child, such as an external-link icon, draws a square `--link-icon-size` wide in
 * the link's color, and `--link-icon-size` defaults to `1em`. An unmarked one sits on the text's
 * baseline.
 *
 * A direct SVG child marked `data-icon="inline-end"` or `data-icon="inline-start"`, as on Button,
 * sits `0.25em` from the text and stays on the line of the word beside it, while the text wraps
 * like any link's. A property that breaks inside words, `overflow-wrap: anywhere`,
 * `overflow-wrap: break-word` or `word-break: break-all`, can still move the icon off its word's
 * line. The icon scrolls with its text in a scroll container in either direction, except on a
 * left-to-right link whose parent is right to left, which stays static. The recipe sets
 * `inline-block` on a link with such an icon and its own `dir` attribute, because an inline one
 * draws its icon over the text beside it when its direction differs from the text around it.
 *
 * Link renders a `<button>` for an action in a sentence, and a button can be disabled. The
 * `enabled-hover:` classes already skip a disabled link, so the base takes the state face's
 * disabled look, the 50% dim and the `not-allowed` cursor, for `:disabled` and
 * `aria-disabled="true"`. It leaves out the invalid arms, since a link has no invalid state.
 * Both cursor classes are variants, so they sort after the plain `cursor-pointer` and win.
 */
export const linkVariants = tv({
  base: cn(
    "cursor-pointer box-decoration-clone decoration-[max(1px,0.0625em)] underline-offset-[0.2em] transition-[text-decoration-thickness] [&_svg]:inline [&_svg]:align-[-0.125em] [&_svg:not([class*='size-'])]:size-[var(--link-icon-size,1em)]",
    // Browsers break a line on either side of an inline SVG, even with no space there, so an icon
    // in the flow can land alone at the start or end of a line. The edge of an out-of-flow box is
    // no break opportunity, so a marked icon leaves the flow. It keeps its static position, which
    // is the place it would take in the flow. Chromium and WebKit put the top of that position at
    // the top of the line box, and the margin moves the icon down to the middle of the line. That
    // centers it on its word when the line box is the link's own line height. A taller line, such
    // as one with a tall inline box, or a link set smaller than its paragraph, lifts the icon above
    // its word. In proportional text fonts the icon lands within `0.1em` of the in-flow icon's
    // `-0.125em` baseline offset. An inset cannot replace the margin, because a link split over
    // two lines or set `static` resolves it far from the last word. Only the two marked values
    // leave the flow, so a child with any other `data-icon` stays in it.
    "[&>:is([data-icon=inline-end],[data-icon=inline-start])]:absolute [&>:is([data-icon=inline-end],[data-icon=inline-start])]:mt-[calc((1lh-var(--link-icon-size,1em))/2)]",
    selfFocusRingClass,
    nativeDisabledStateFaceClass
  ),
  variants: {
    variant: {
      ...linkColorClasses,
      error: errorColorClass,
    },
    underline: {
      always: restUnderlineClass,
      hover: "no-underline enabled-hover:underline",
      none: "no-underline",
    },
    weight: {
      normal: "font-normal",
      bold: "font-medium",
    },
    truncate: {
      false: cn(
        // An `::after` for an end icon, or a `::before` for a start icon, keeps room as wide as the
        // icon and its gap. It is an inline box, and its edges are no break opportunity, so the room
        // stays on the word's line. A property that breaks inside words, `overflow-wrap: anywhere`,
        // `overflow-wrap: break-word` or `word-break: break-all`, lets the line break at that edge
        // too, even when the pseudo-element sets both properties back to `normal`, so the icon can
        // leave its word. The link's own padding cannot keep the room, because `box-decoration-clone`
        // repeats it on every line. The arms weigh two classes, so a host's `*::after` reset loaded
        // after Fuse's sheet cannot clear the room.
        "has-[>[data-icon=inline-end]]:after:ps-[calc(var(--link-icon-size,1em)+0.25em)] has-[>[data-icon=inline-start]]:before:pe-[calc(var(--link-icon-size,1em)+0.25em)]",
        // When the link ends its block, Chromium lets an empty `::after` and its icon run past the
        // line instead of wrapping the last word. A word joiner in the end room keeps it on the
        // word's line. The empty alternative text keeps the joiner out of the accessible name. A
        // browser without alternative text drops the declaration and keeps the empty room. Tailwind
        // emits this rule after the room's at the same weight, so its `content` wins. Tailwind's
        // scanner reads the source text, so the class keeps one backslash through `String.raw`. A
        // plain string with two backslashes builds a rule that matches no link.
        String.raw`has-[>[data-icon=inline-end]]:after:[content:'\2060'_/_'']`,
        // An end icon's static position follows the last word, and the margin keeps the gap. A
        // start icon's follows the `::before`, and the negative margin pulls it back over the room.
        "[&>[data-icon=inline-end]]:ms-[0.25em] [&>[data-icon=inline-start]]:-ms-[calc(var(--link-icon-size,1em)+0.25em)]",
        // An out-of-flow icon scrolls and clips with its containing block, so the link turns
        // `relative` to keep the icon with its text in a scroll container that is not positioned.
        // The class weighs nothing, so a consumer's own position class wins. A left-to-right link
        // whose parent is right to left stays static, as it was before the link turned relative:
        // WebKit places a relative one's icon up to a line's width off its word, and a static one
        // less far. The `:is()` forgives `:dir()`, so below Chrome 120 every icon link is relative.
        "[:where(&:has(>:is([data-icon=inline-end],[data-icon=inline-start])):not(:is(:dir(rtl)>:dir(ltr))))]:relative",
        // Right to left, WebKit misplaces the static inline position of an icon inside a positioned
        // inline box, by up to the width of the line. There the icon takes its inline position from
        // the link instead and keeps its static block position. The link's last line box ends on
        // its left edge, after the `::after` room, so `left: 0` puts an end icon in that room. The
        // first line box starts on its right edge, before the `::before` room, so `right: 0` puts a
        // start icon in that one. The arms key on `:dir()`, the link's own direction and its
        // parent's, because Tailwind's `rtl:` also matches a left-to-right block inside a
        // right-to-left page. A link with its own `dir` attribute is an `inline-block`, a block box
        // in which WebKit places the icon right, so the arms skip it. There `left: 0` would put an
        // end icon at the box's left edge, past the end of a shorter last line. Below Chrome 120
        // the arms drop, and Chromium's static position is right.
        "[:dir(rtl)>&:dir(rtl):not([dir])>[data-icon=inline-end]]:left-0 [:dir(rtl)>&:dir(rtl):not([dir])>[data-icon=inline-end]]:ms-0 [:dir(rtl)>&:dir(rtl):not([dir])>[data-icon=inline-start]]:right-0 [:dir(rtl)>&:dir(rtl):not([dir])>[data-icon=inline-start]]:ms-0",
        // An inline link whose direction differs from the text around it draws its out-of-flow icon
        // over that text, so a link with its own `dir` and an icon turns `inline-block` and lays out
        // in a line box of its own direction. The rule keys on the `dir` attribute because `:dir()`
        // also matches a direction the link inherits, and only a link that sets its own needs the
        // box. The box inherits the paragraph's `text-indent` and would indent its own first line
        // again, so `indent-0` resets it. An unbreakable word sets the box's minimum width and
        // shifts every line of the link, so `max-w-full` caps the box at the paragraph's width. The
        // classes have zero specificity, so a consumer's own display, indent and width classes win.
        // The `children` JSDoc in both renderers gives the consumer rule.
        "[:where(&[dir]:has(>:is([data-icon=inline-end],[data-icon=inline-start])))]:inline-block [:where(&[dir]:has(>:is([data-icon=inline-end],[data-icon=inline-start])))]:max-w-full [:where(&[dir]:has(>:is([data-icon=inline-end],[data-icon=inline-start])))]:indent-0"
      ),
      true: cn(
        "inline-block max-w-full truncate align-bottom",
        // A truncated link is one line in an `inline-block`, so it pads its own end or start by
        // the icon and its gap, and `end-0` or `start-0` puts the icon in that padding. The
        // ellipsis cuts only the text, and the icon sits in the padding beside it. The padding
        // weighs two classes, so neither a host's reset loaded after Fuse's sheet nor a consumer's
        // padding on that side clears it.
        "has-[>[data-icon=inline-end]]:pe-[calc(var(--link-icon-size,1em)+0.25em)] has-[>[data-icon=inline-start]]:ps-[calc(var(--link-icon-size,1em)+0.25em)] [&>[data-icon=inline-end]]:end-0 [&>[data-icon=inline-start]]:start-0",
        // The link is the icon's containing block. The class weighs nothing, so a consumer's own
        // position class wins.
        "[:where(&:has(>:is([data-icon=inline-end],[data-icon=inline-start])))]:relative"
      ),
    },
  },
  defaultVariants: {
    variant: "default",
    underline: "always",
  },
});
