/**
 * Fuse's Card for Effect UI: a surface with a header, content and footer, or a run of stacked
 * sections.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. Every part is a
 *   view function that takes the consumer's `h` and options, and returns a builder, so the consumer
 *   chains classes, attributes and children on it. The Card keeps no state.
 * - Element: a part draws on the consumer's `element` and returns that builder's own type. Left
 *   out, it draws on `h.div`, the title on `h.h3`, the description on `h.p`, the section button on
 *   `h.button` and the section media on `h.span`, the tags React Fuse renders.
 * - Parts: `card`, `card-header`, `card-tag`, `card-title`, `card-description`, `card-action`,
 *   `card-content`, `card-footer`, `card-section`, `card-section-button` and `card-section-media`,
 *   with React Fuse's `data-direction` and `data-size`, from core's card recipes.
 * - Direction: a part takes `direction`, `vertical` when left out. Pass the same value to the root
 *   and to every part, as in React Fuse.
 * - Section button: `Card.SectionButton` draws a whole section as a `<button>` or the consumer's
 *   `h.a`. A `<button>` gets `type="button"` unless the element names its own type, so it never
 *   submits a form it sits in. A link or button marked `aria-disabled="true"` dims and cancels its
 *   own click, Enter and middle-click, as React Fuse's does.
 * - Focus: only a section button takes focus, with Fuse's ring drawn inside its own edges.
 *
 * **Decided differences from React Fuse**
 *
 * - The title's tag is the consumer's heading builder, such as `h.h2`, in place of `level`. The
 *   title's `icon` is drawn first among its children, as React Fuse draws it.
 * - Each part's `element` replaces `className`, the spread props and the section button's
 *   `render`: a class chained on it wins over the recipe's, as React Fuse's `className` does.
 * - `Card.SectionButton` is not drawn on the kit's `Button`, because it takes a link as well as a
 *   button and the kit's Button takes only a `<button>`. React Fuse's draws on `useRender`, not on
 *   Base UI's Button, for the same reason. The consumer disables a `<button>` with the native
 *   `disabled` attribute.
 * - The guard replaces the click and middle-click handlers of a disabled section button with
 *   handlers that send nothing and prevent the default. React Fuse skips them through Base UI's
 *   `preventBaseUIHandler`.
 */
import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import {
  cardDescriptionVariants,
  cardRootClass,
  cardSectionVariants,
  cardTitleVariants,
  cardVariants,
} from "@elmeragroup/fuse-core/components/card/card-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { elementPart } from "./internal/element-part";
import { guardAriaDisabled, styled, withButtonType } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

type CardRecipe = NonNullable<Parameters<typeof cardVariants>[0]>;

/** A card's layout: parts stacked, or side by side and wrapping as the container narrows. */
export type CardDirection = NonNullable<CardRecipe["direction"]>;

/** A card's surface tier: `default`, the medium tier, or `lg`, the large tier. */
export type CardSize = NonNullable<CardRecipe["size"]>;

/** A card title's type size. */
export type CardTitleSize = NonNullable<NonNullable<Parameters<typeof cardTitleVariants>[0]>["size"]>;

/** A card description's type size. */
export type CardDescriptionSize = NonNullable<
  NonNullable<Parameters<typeof cardDescriptionVariants>[0]>["size"]
>;

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * The `element` every card part takes.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type CardElementOptions<E = undefined> = {
  /** The consumer's builder, to stack the part on it. The part's own tag when left out. */
  readonly element?: E;
};

/**
 * The `element` and `direction` most card parts take.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type CardPartOptions<E = undefined> = CardElementOptions<E> & {
  /**
   * The card's layout, `vertical` when left out. `horizontal` sets the header, content and footer
   * side by side and wraps whole parts onto a new row as the container narrows. Pass the same value
   * to the root and to every part. Sections take no `direction`, so use them in a vertical card.
   */
  readonly direction?: CardDirection | undefined;
};

/**
 * Options for `Card.Root`.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type CardRootOptions<E = undefined> = CardPartOptions<E> & {
  /** The card's surface tier, `default` when left out. */
  readonly size?: CardSize | undefined;
};

/**
 * Options for `Card.Title`.
 *
 * @template Msg - The message the icon sends.
 * @template E - The element's builder, `undefined` for none.
 */
export type CardTitleOptions<Msg, E = undefined> = CardPartOptions<E> & {
  /** The title's type size. `2xl` when left out. */
  readonly size?: CardTitleSize | undefined;
  /**
   * An icon before the title text. The title becomes a flex row, and an `svg` is sized to `size-5`.
   * Mark a decorative icon `aria-hidden`.
   */
  readonly icon?: View.Input<Msg> | undefined;
};

/**
 * Options for `Card.Description`.
 *
 * @template E - The element's builder, `undefined` for none.
 */
export type CardDescriptionOptions<E = undefined> = CardPartOptions<E> & {
  /** The type size, `sm` when left out. */
  readonly size?: CardDescriptionSize | undefined;
};

/** The recipe's classes for one direction. */
const cardSlots = (options: Omit<CardPartOptions, "element"> | undefined) =>
  cardVariants({ direction: options?.direction ?? "vertical" });

const drawRoot = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardRootOptions, "element"> | undefined
): ReturnType<B["attr"]> => {
  const direction = options?.direction ?? "vertical";
  const size = options?.size ?? "default";
  return styled(element, cn(cardVariants({ direction, size }).base(), cardRootClass), {
    "data-slot": "card",
    "data-direction": direction,
    "data-size": size,
  });
};

/**
 * The Card surface. Its 1px edge is the theme's `--card-border`, and it casts Tailwind's
 * `shadow-xs` in the theme's `--card-shadow`. It states its `card` fill as `--surface`. A class
 * chained on it wins: set `--card-border` or `--card-shadow` around many cards to recolor them.
 *
 * A card with a one-line `Button` in `Card.Footer` keeps its automatic minimum width in a flex
 * row or a grid track with an `auto` minimum. A track with a zero minimum, such as the ones
 * Tailwind's `grid-cols-*` utilities make, can shrink below the button's width. Pass `wrap` to
 * the button there so its label can break onto more lines. Other cards take `min-w-0` so long
 * words break to fit in a grid or flex row. Chain `min-w-min` on a card that holds
 * fixed-width content such as a canvas.
 *
 * @template Msg - The message the card's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, the `direction` and the `size`.
 * @returns The builder, styled.
 */
const Root = elementPart((h) => h.div, drawRoot);

const drawHeader = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardPartOptions, "element"> | undefined
): ReturnType<B["attr"]> =>
  styled(element, cardSlots(options).cardHeader(), {
    "data-slot": "card-header",
    "data-direction": options?.direction ?? "vertical",
  });

/**
 * The card's header, around its title, description and action. Put a `Card.Action` last, as a
 * child of the header itself. The action sits in a column after the text, and moves to its own
 * row after the text when the header's content width, its width less its padding, is under
 * `16rem`. Keep the action to a short label, a `Badge` or an icon button, because the title's
 * column narrows by the action's width. An action with the `hidden` attribute takes no column.
 * One that a class hides, such as `hidden sm:block`, still makes the header two columns, so the
 * part after the title moves into the action's column. Below `16rem` each part then takes its own
 * row.
 *
 * @template Msg - The message the header's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, and the `direction`.
 * @returns The builder, styled.
 */
const Header = elementPart((h) => h.div, drawHeader);

const drawTag = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardPartOptions, "element"> | undefined
): ReturnType<B["attr"]> => styled(element, cardSlots(options).cardTag(), { "data-slot": "card-tag" });

/**
 * A short label above the title.
 *
 * @template Msg - The message the tag's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, and the `direction`.
 * @returns The builder, styled.
 */
const Tag = elementPart((h) => h.div, drawTag);

const drawTitle = <Msg, R, T extends Heading>(
  element: TagBuilder<Msg, R, T>,
  options: CardTitleOptions<NoInfer<Msg>, unknown>
): TagBuilder<Msg, R, T> => {
  const { icon } = options;
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  // `direction="horizontal"` pins `text-xl/snug` on the slot, so the size class comes first.
  const titled = styled(
    element,
    cn(
      cardTitleVariants({ size: options.size ?? "2xl" }),
      cardSlots(options).cardTitle({
        className: hasIcon ? "flex items-center gap-x-1.5 [&>svg]:size-5" : undefined,
      })
    ),
    { "data-slot": "card-title" }
  );
  return hasIcon ? titled.children(icon) : titled;
};

/**
 * The card's title, on a heading. Pass the heading builder whose level fits the card's place in the
 * outline, such as `h.h2`.
 *
 * @template Msg - The message the heading's handlers and icon send.
 * @template R - The heading's requirements.
 * @template T - The heading's tag.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.h3` when left out, the `direction`, the `size` and the `icon`.
 * @returns The builder, styled, with the icon as its first child.
 */
function Title<Msg>(h: Html.H<Msg>, options?: CardTitleOptions<NoInfer<Msg>>): TagBuilder<Msg, never, "h3">;
function Title<Msg, R, T extends Heading>(
  h: Html.H<Msg>,
  options: CardTitleOptions<NoInfer<Msg>, TagBuilder<Msg, R, T>> & {
    readonly element: TagBuilder<Msg, R, T>;
  }
): TagBuilder<Msg, R, T>;
function Title<Msg, R, T extends Heading>(
  h: Html.H<Msg>,
  options: CardTitleOptions<NoInfer<Msg>, TagBuilder<Msg, R, T> | undefined>
): TagBuilder<Msg, R, T> | TagBuilder<Msg, never, "h3">;
function Title<Msg, R, T extends Heading>(
  h: Html.H<Msg>,
  options: CardTitleOptions<NoInfer<Msg>, TagBuilder<Msg, R, T> | undefined> = {}
): TagBuilder<Msg, R, T> | TagBuilder<Msg, never, "h3"> {
  const { element } = options;
  return element === undefined ? drawTitle(h.h3, options) : drawTitle(element, options);
}

const drawDescription = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardDescriptionOptions, "element"> | undefined
): ReturnType<B["attr"]> =>
  styled(
    element,
    cn(cardDescriptionVariants({ size: options?.size ?? "sm" }), cardSlots(options).cardDescription()),
    { "data-slot": "card-description" }
  );

/**
 * The card's supporting text, in the muted foreground.
 *
 * @template Msg - The message the description's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.p` when left out, the `direction` and the type `size`.
 * @returns The builder, styled.
 */
const Description = elementPart((h) => h.p, drawDescription);

const drawAction = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardPartOptions, "element"> | undefined
): ReturnType<B["attr"]> => styled(element, cardSlots(options).cardAction(), { "data-slot": "card-action" });

/**
 * The header's trailing control, beside the title and the description. Put it last in
 * `Card.Header`, whose description says when it moves after the text.
 *
 * @template Msg - The message the action's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, and the `direction`.
 * @returns The builder, styled.
 */
const Action = elementPart((h) => h.div, drawAction);

const drawContent = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardPartOptions, "element"> | undefined
): ReturnType<B["attr"]> =>
  styled(element, cardSlots(options).cardContent(), {
    "data-slot": "card-content",
    "data-direction": options?.direction ?? "vertical",
  });

/**
 * A card's body. Inside a `Card.Section` it is the section's content column, beside a
 * `Card.SectionMedia`, and drops its own padding, because the section pads. In a vertical card, a
 * long word in its bare text breaks anywhere, and an element child keeps its words whole unless
 * one is wider than its line, so chain `wrap-anywhere` on a child that should break anywhere.
 *
 * @template Msg - The message the content's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, and the `direction`.
 * @returns The builder, styled.
 */
const Content = elementPart((h) => h.div, drawContent);

const drawFooter = <B extends View.PartTarget<string>>(
  element: B,
  options: Omit<CardPartOptions, "element"> | undefined
): ReturnType<B["attr"]> =>
  styled(element, cardSlots(options).cardFooter(), {
    "data-slot": "card-footer",
    "data-direction": options?.direction ?? "vertical",
  });

/**
 * The card's footer, a row of actions or notes. Its items wrap onto more rows when they do not fit
 * on one. A note narrows to the footer's width, and a word in it wider than the footer breaks.
 *
 * @template Msg - The message the footer's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out, and the `direction`.
 * @returns The builder, styled.
 */
const Footer = elementPart((h) => h.div, drawFooter);

const drawSection = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cardSectionVariants().section(), { "data-slot": "card-section" });

/**
 * One of a vertical card's stacked sections of equal weight. A section pads every side with the
 * card's tier, and a 1px line in the theme's `--card-section-divider` runs above every section that
 * has a part above it. The first and last sections round with the card's corners.
 *
 * @template Msg - The message the section's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.div` when left out.
 * @returns The builder, styled.
 */
const Section = elementPart((h) => h.div, drawSection);

const drawSectionButton = <B extends View.PartTarget<"button" | "a">>(element: B): ReturnType<B["attr"]> =>
  withButtonType(
    guardAriaDisabled(styled(element, cardSectionVariants().button(), { "data-slot": "card-section-button" }))
  );

/**
 * A whole stacked section as one button or link. It stacks, divides and rounds like a
 * `Card.Section`, and adds a hover fill, a pointer cursor, the state face and a focus ring drawn
 * inside its own edges. Hold phrasing content only, such as text, an icon and a
 * `Card.SectionMedia`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The element's tag.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.button` when left out, or `h.a` with an `href`.
 * @returns The builder, styled, with `type="button"` on a `<button>` that names no type.
 */
const SectionButton = elementPart<"button", unknown, "button" | "a">((h) => h.button, drawSectionButton);

const drawSectionMedia = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cardSectionVariants().media(), {
    "data-slot": "card-section-media",
    "data-skeleton-part": "card-section-media",
  });

/**
 * The icon column of a `Card.Section` or `Card.SectionButton`, on a `<span>` by default, so a
 * section button can hold it. Put it first. The section becomes two columns, the icon centered on
 * the section's height beside the content. The media takes at most 40% of the row, unless its
 * content has a wider minimum width. An image or a video in it narrows to fit, and keeps its
 * aspect ratio when it has a `width` attribute. A media with the `hidden` attribute takes no
 * column. One that a class such as `hidden sm:flex` hides leaves the row to the content when the
 * content is one element, the section's last child. One with `hidden="until-found"` keeps the gap
 * after it. Put the text of a `Card.SectionButton` in a `span`.
 *
 * @template Msg - The message the media's children send.
 * @template B - The consumer's builder.
 * @param h - The consumer's view helper.
 * @param options - `element`, `h.span` when left out.
 * @returns The builder, styled.
 */
const SectionMedia = elementPart((h) => h.span, drawSectionMedia);

/** The Card and its parts. */
export const Card = {
  Root,
  Header,
  Tag,
  Title,
  Description,
  Action,
  Content,
  Footer,
  Section,
  SectionButton,
  SectionMedia,
};
