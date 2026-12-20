import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import {
  cardDefaultTierClass,
  cardHorizontalShellClass,
  cardLargeTierClass,
  cardSectionShellClass,
  cardShellClass,
  cardStackedSectionShellClass,
} from "../../styles/inner-corner/card";

/**
 * The public slot recipe. `text-field`'s `card` variant and
 * `CheckboxCard` compose it, so it ships from `@elmeragroup/fuse/card`.
 * The base draws its edge in `--card-border` and casts a `shadow-xs` in `--card-shadow`, both of
 * which branded themes make transparent. Both composers pin `border-border` and `shadow-xs` over
 * them, because a field box and a control keep a visible edge and elevation. The shadow is one
 * utility, so a consumer shadow size class replaces it whole, and a shadow color class tints it.
 * Horizontal cards keep their header text in a grid and wrap whole sections when
 * the container cannot fit them side by side.
 * `size` sets the card's surface tier on the base as `--card-pad`: the medium tier,
 * `--surface-pad-md`, by default and the large tier, `--surface-pad-lg`, at `lg`. Sections pad
 * with it, and a content or footer below another section drops its top padding, so the tier is
 * also the gap between sections. A content or footer that opens the card keeps it. A horizontal
 * card pads and gaps its sections with the same tier.
 * The title is `leading-snug` in both directions, as `Heading` and `Item.Title` are, so a title
 * that wraps keeps space between its lines.
 * A vertical header takes `wrap-anywhere`, so a word wider than the card, such as a URL or an ID,
 * breaks inside it. The vertical content and footer and the sections take it too, and set
 * `wrap-break-word` on their element children at zero specificity, as a menu row does. Bare text
 * then breaks anywhere, and a nested component keeps its words whole unless one is wider than its
 * line, so a nested Item still moves its actions below a title that does not fit beside them. The
 * footer is a row that wraps its items, and its children also take `min-w-0`, so a note shrinks to
 * the footer's width. `Card.Root` adds `cardRootClass` to set its minimum width. `base` leaves it
 * out, so a composer's root, such as TextField's card, keeps the automatic minimum.
 * A header with a `Card.Action` child that has no `hidden` attribute puts the text in a
 * `minmax(0,1fr)` column beside the action. An action that a class hides keeps the two columns,
 * and the part after the title takes the action's column.
 * Below 16rem of the header's content width the action moves to its own row after the text, in
 * document order. The width is in `rem`, so the action moves at a wider header when the root font
 * size grows.
 */
export const cardVariants = tv({
  slots: {
    base: [
      cardShellClass,
      "flex flex-col border-card-border bg-card text-card-foreground shadow-[0_1px_2px_0_--theme(--color-card-shadow)] [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-card)]",
    ],
    cardHeader: [
      "@container/card-header grid auto-rows-min items-start gap-1.5 has-[>[data-slot=card-action]:not([hidden])]:grid-cols-[minmax(0,1fr)_auto]",
      // A container cannot query itself, so the rule sits on the header's children. Each spans
      // both columns, and auto-placement keeps document order, so the action takes its own row
      // after the text and the visual order matches the reading order. It applies only beside an
      // action that is a shown child of the header, as the two columns do, so a header without
      // one, or with one hidden or inside a nested card, keeps a consumer's columns. An action
      // nested in a child of the header keeps its place there.
      "has-[>[data-slot=card-action]:not([hidden])]:@max-[16rem]/card-header:*:col-span-full",
      "has-[>[data-slot=card-action]:not([hidden])]:@max-[16rem]/card-header:[&>[data-slot=card-action]]:row-auto has-[>[data-slot=card-action]:not([hidden])]:@max-[16rem]/card-header:[&>[data-slot=card-action]]:justify-self-start",
    ],
    cardTag: "text-sm font-semibold text-muted-foreground",
    cardTitle: "font-semibold leading-snug",
    cardDescription: "text-muted-foreground",
    cardAction: "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
    cardContent: "",
    cardFooter: "flex flex-wrap items-center",
  },
  variants: {
    direction: {
      vertical: {
        cardHeader: [cardSectionShellClass, "wrap-anywhere"],
        // Inside a `Card.Section` the content is the section's column and the section pads, so
        // the content drops its own tier there.
        cardContent: [
          cardSectionShellClass,
          "wrap-anywhere [:where(&>*)]:wrap-break-word",
          "not-first:pt-0",
          "[:where([data-slot=card-section])>&]:p-0",
        ],
        cardFooter: [
          cardSectionShellClass,
          "not-first:pt-0",
          // The percentage resolves to zero during intrinsic sizing, so a one-line action can
          // use the end padding before it widens the card. Once the width is known, the footer
          // lays out its rows with the full padding. A consumer's padding replaces the plain pe.
          "pe-(--_card-footer-end) [--_card-footer-end:var(--card-pad,var(--surface-pad-md))]",
          "has-[[data-slot=button]:not([data-wrap])]:[--_card-footer-end:clamp(--spacing(0.5),100%,var(--card-pad,var(--surface-pad-md)))]",
          "wrap-anywhere [:where(&>*)]:min-w-0 [:where(&>*)]:wrap-break-word",
        ],
      },
      horizontal: {
        base: [
          cardHorizontalShellClass,
          "flex-row flex-wrap items-start gap-[var(--card-pad,var(--surface-pad-md))]",
        ],
        cardHeader: "min-w-0 flex-[2_1_16rem] wrap-anywhere",
        cardContent: "min-w-0 flex-[1_1_12rem] wrap-anywhere",
        cardFooter: "min-w-0 flex-[1_1_8rem] wrap-anywhere",
        cardTitle: "text-xl/snug",
      },
    },
    size: {
      default: { base: cardDefaultTierClass },
      lg: { base: cardLargeTierClass },
    },
  },
  defaultVariants: {
    direction: "vertical",
    size: "default",
  },
});

/**
 * Both renderers let a grid or flex item shrink past a long word. A one-line Button in the
 * card's own footer needs the automatic minimum instead, or the next card can cover its target.
 * The rule has zero specificity so a consumer's minimum width wins.
 */
export const cardRootClass = cn(
  "[:where(&:not(:has(>[data-slot=card-footer]_[data-slot=button]:not([data-wrap]))))]:min-w-0"
);

// A `Card.SectionMedia` child makes a section a two-column grid, the media centered beside the
// content. The media's column is at most 40% of the row, so a wide image narrows to it, and the
// content keeps the rest. Media content with a wider minimum width, such as `min-width: 180px`,
// widens the column to it. A grid, unlike a row that wraps, keeps bare text beside the media too.
// A hidden media takes no column, as the media's own rule hides it, so the text gets the row.
// When the media is the first child and one element follows it, that element sits in the second
// column, and the gap is the media's inline-end margin, so a media that a consumer class hides,
// such as `hidden sm:flex`, leaves an empty first column with no gap. Any other element keeps
// auto-placement, so a consumer's own section grid places its cells. Bare text after the media is
// an anonymous item that no selector can place, so it still fills the first column. The first
// column adds the margin to its 40% cap.
const sectionMediaGridClass = cn(
  "has-[>[data-slot=card-section-media]:not([hidden]:not([hidden=until-found]))]:grid has-[>[data-slot=card-section-media]:not([hidden]:not([hidden=until-found]))]:grid-cols-[fit-content(calc(40%+var(--surface-gap-md)))_minmax(0,1fr)] has-[>[data-slot=card-section-media]:not([hidden]:not([hidden=until-found]))]:items-center",
  "[:where(&>[data-slot=card-section-media]:first-child:not([hidden]:not([hidden=until-found]))+:last-child)]:col-start-2"
);

/**
 * Module-private recipe for the stacked section parts, kept off the public `cardVariants`.
 * `section` is the static `Card.Section` and `button` the interactive `Card.SectionButton`; both
 * take the stacked shell, and a `Card.SectionMedia` child makes either a two-column grid. Both
 * break text as the vertical content does, so a URL in a section breaks inside the card. An image
 * or a video in the media is no wider than the media's column, and one with a `width` attribute
 * keeps its aspect ratio, at zero specificity, so a consumer's `h-*` or `max-w-*` class on it
 * wins. One with only a `height` attribute keeps that height, unless a reset such as Tailwind's
 * preflight gives every image `height: auto`.
 * Fuse ships no preflight, so `button` resets a native button's face, font and alignment itself.
 * The typed `*-[…:inherit]` font utilities, as on Button's `icon-inline`, let tailwind-merge
 * replace them with a consumer's `text-*`, `font-*` or `leading-*` class. The button takes Item's
 * anchor hover fill, a pointer cursor, the state face and the self focus ring drawn inset, which
 * the sections around it cannot paint over.
 */
export const cardSectionVariants = tv({
  slots: {
    section: [
      cardStackedSectionShellClass,
      sectionMediaGridClass,
      "wrap-anywhere [:where(&>*)]:wrap-break-word",
    ],
    button: [
      cardStackedSectionShellClass,
      sectionMediaGridClass,
      "wrap-anywhere [:where(&>*)]:wrap-break-word",
      "box-border block w-full cursor-pointer bg-transparent text-start text-inherit no-underline transition-colors duration-100 enabled-hover:bg-muted",
      "font-[family-name:inherit] text-[length:inherit] leading-[inherit] font-[weight:inherit]",
      // oxlint-disable-next-line elmera/no-local-focus-ring -- the shared self ring, drawn inset
      cn(selfFocusRingClass, "focus-visible:ring-inset"),
      nativeStateFaceClass,
    ],
    // Without preflight the media's own `flex` beats the user-agent `[hidden]` rule.
    media:
      "me-(--surface-gap-md) flex max-w-full shrink-0 items-center justify-center [&>svg]:size-5 [&[hidden]:not([hidden=until-found])]:hidden [:where(&_img,&_video)]:max-w-full [:where(&_img[width],&_video[width])]:h-auto",
  },
});

/**
 * Module-private type-scale recipes for `Card.Title` and `Card.Description`.
 * `@elmeragroup/fuse/card` does not export them, because no other component borrows them.
 * They stay off `cardVariants` because `direction="horizontal"` already sets
 * `cardTitle: "text-xl/snug"`, and a second `size` axis on that slot would conflict in
 * tailwind-merge. `size` is a type-scale axis, not a control size. It does not read `--control-*`.
 */
export const cardTitleVariants = tv({
  variants: {
    size: {
      default: "text-base",
      sm: "text-sm",
      lg: "text-lg",
      xl: "text-xl",
      "2xl": "text-2xl",
      "3xl": "text-3xl",
      "4xl": "text-4xl",
      "5xl": "text-5xl",
      "6xl": "text-6xl",
    },
  },
  defaultVariants: {
    size: "2xl",
  },
});

export const cardDescriptionVariants = tv({
  variants: {
    size: {
      xs: "text-xs",
      sm: "text-sm",
      default: "text-base",
      lg: "text-lg",
      xl: "text-xl",
      "2xl": "text-2xl",
    },
  },
  defaultVariants: {
    size: "sm",
  },
});
