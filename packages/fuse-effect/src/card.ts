/**
 * Fuse's Card for Effect UI: a surface with a header, content and footer, or a run of stacked
 * sections.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Effect UI's `Html` as the kit builds its own. Every part
 *   keeps no state, takes the consumer's builder and returns it, so the consumer chains classes,
 *   attributes and children on it.
 * - Parts: `card`, `card-header`, `card-tag`, `card-title`, `card-description`, `card-action`,
 *   `card-content`, `card-footer`, `card-section`, `card-section-button` and `card-section-media`,
 *   with React Fuse's `data-direction` and `data-size`, from core's card recipes.
 * - Direction: a part takes `direction`, `vertical` when left out. Pass the same value to the root
 *   and to every part, as in React Fuse.
 * - Section button: `Card.SectionButton` draws a whole section as the consumer's `h.button` or
 *   `h.a`. A `<button>` gets `type="button"` unless the element names its own type, so it never
 *   submits a form it sits in. A link or button marked `aria-disabled="true"` dims and cancels its
 *   own click, Enter and middle-click, as React Fuse's does.
 * - Focus: only a section button takes focus, with Fuse's ring drawn inside its own edges.
 *
 * **Decided differences from React Fuse**
 *
 * - The title's tag is the consumer's heading builder, such as `h.h3`, in place of `level`. The
 *   title's `icon` is drawn first among its children, as React Fuse draws it.
 * - Each part's element replaces `className`, the spread props and the section button's `render`:
 *   a class chained on it wins over the recipe's, as React Fuse's `className` does.
 * - `Card.SectionButton` is not drawn on the kit's `Button`, because it takes a link as well as a
 *   button and the kit's Button takes only a `<button>`. React Fuse's draws on `useRender`, not on
 *   Base UI's Button, for the same reason. The consumer disables a `<button>` with the native
 *   `disabled` attribute.
 * - The guard replaces the click and middle-click handlers of a disabled section button, as the
 *   kit's focusable disabled Button does. React Fuse skips them through Base UI's
 *   `preventBaseUIHandler`.
 */
import type * as View from "effect/ui/View";

import {
  cardDescriptionVariants,
  cardSectionVariants,
  cardTitleVariants,
  cardVariants,
} from "@elmeragroup/fuse-core/components/card/card-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { guardAriaDisabled } from "./internal/aria-disabled-guard";
import { styled } from "./internal/styled";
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

/** The `direction` every card part takes. */
export type CardPartOptions = {
  /**
   * The card's layout, `vertical` when left out. `horizontal` sets the header, content and footer
   * side by side and wraps whole parts onto a new row as the container narrows. Pass the same value
   * to the root and to every part. Sections take no `direction`, so use them in a vertical card.
   */
  readonly direction?: CardDirection | undefined;
};

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

/**
 * The Card surface. Its 1px edge is the theme's `--card-border`, and it casts Tailwind's
 * `shadow-xs` in the theme's `--card-shadow`. It states its `card` fill as `--surface`. A class
 * chained on it wins: set `--card-border` or `--card-shadow` around many cards to recolor them.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`, and the `size`, the card's surface tier, `default` when left out.
 * @returns The builder, styled.
 */
const Root = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions & { readonly size?: CardSize | undefined } = {}
): ReturnType<B["attr"]> => {
  const direction = options.direction ?? "vertical";
  const size = options.size ?? "default";
  return styled(element, cardVariants({ direction, size }).base(), {
    "data-slot": "card",
    "data-direction": direction,
    "data-size": size,
  });
};

/**
 * The card's header, around its title, description and action.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`.
 * @returns The builder, styled.
 */
const Header = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions = {}
): ReturnType<B["attr"]> => {
  const direction = options.direction ?? "vertical";
  return styled(element, cardVariants({ direction }).cardHeader(), {
    "data-slot": "card-header",
    "data-direction": direction,
  });
};

/**
 * A short label above the title.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`.
 * @returns The builder, styled.
 */
const Tag = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions = {}
): ReturnType<B["attr"]> =>
  styled(element, cardVariants({ direction: options.direction ?? "vertical" }).cardTag(), {
    "data-slot": "card-tag",
  });

/** Options for `Card.Title`. */
export type CardTitleOptions<Msg> = CardPartOptions & {
  /** The title's type size. `2xl` when left out. */
  readonly size?: CardTitleSize | undefined;
  /**
   * An icon before the title text. The title becomes a flex row, and an `svg` is sized to `size-5`.
   * Mark a decorative icon `aria-hidden`.
   */
  readonly icon?: View.Input<Msg> | undefined;
};

/**
 * The card's title, on the consumer's heading builder, such as `h.h3`. Set the level that fits the
 * card's place in the outline.
 *
 * @template Msg - The message the heading's handlers send.
 * @template R - The heading's requirements.
 * @template T - The heading's tag.
 * @param element - The consumer's heading builder.
 * @param options - The `direction`, `size` and `icon`.
 * @returns The builder, styled, with the icon as its first child.
 */
const Title = <Msg, R, T extends Heading>(
  element: TagBuilder<Msg, R, T>,
  options: CardTitleOptions<NoInfer<Msg>> = {}
): TagBuilder<Msg, R, T> => {
  const { icon } = options;
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  const { cardTitle } = cardVariants({ direction: options.direction ?? "vertical" });
  // `direction="horizontal"` pins `text-xl/snug` on the slot, so the size class comes first.
  const titled = styled(
    element,
    cn(
      cardTitleVariants({ size: options.size ?? "2xl" }),
      cardTitle({ className: hasIcon ? "flex items-center gap-x-1.5 [&>svg]:size-5" : undefined })
    ),
    { "data-slot": "card-title" }
  );
  return hasIcon ? titled.children(icon) : titled;
};

/**
 * The card's supporting text, in the muted foreground.
 *
 * @param element - The consumer's builder, such as `h.p`.
 * @param options - The `direction`, and the type `size`, `sm` when left out.
 * @returns The builder, styled.
 */
const Description = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions & { readonly size?: CardDescriptionSize | undefined } = {}
): ReturnType<B["attr"]> =>
  styled(
    element,
    cn(
      cardDescriptionVariants({ size: options.size ?? "sm" }),
      cardVariants({ direction: options.direction ?? "vertical" }).cardDescription()
    ),
    { "data-slot": "card-description" }
  );

/**
 * The header's trailing control, beside the title and the description.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`.
 * @returns The builder, styled.
 */
const Action = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions = {}
): ReturnType<B["attr"]> =>
  styled(element, cardVariants({ direction: options.direction ?? "vertical" }).cardAction(), {
    "data-slot": "card-action",
  });

/**
 * A card's body. Inside a `Card.Section` it is the section's content column, beside a
 * `Card.SectionMedia`, and drops its own padding, because the section pads.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`.
 * @returns The builder, styled.
 */
const Content = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions = {}
): ReturnType<B["attr"]> => {
  const direction = options.direction ?? "vertical";
  return styled(element, cardVariants({ direction }).cardContent(), {
    "data-slot": "card-content",
    "data-direction": direction,
  });
};

/**
 * The card's footer, a row of actions or notes.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @param options - The `direction`.
 * @returns The builder, styled.
 */
const Footer = <B extends View.PartTarget<string>>(
  element: B,
  options: CardPartOptions = {}
): ReturnType<B["attr"]> => {
  const direction = options.direction ?? "vertical";
  return styled(element, cardVariants({ direction }).cardFooter(), {
    "data-slot": "card-footer",
    "data-direction": direction,
  });
};

/**
 * One of a vertical card's stacked sections of equal weight. A section pads every side with the
 * card's tier, and a 1px line in the theme's `--card-section-divider` runs above every section that
 * has a part above it. The first and last sections round with the card's corners.
 *
 * @param element - The consumer's builder, such as `h.div`.
 * @returns The builder, styled.
 */
const Section = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cardSectionVariants().section(), { "data-slot": "card-section" });

/**
 * A whole stacked section as one button or link, on the consumer's `h.button` or `h.a`. It stacks,
 * divides and rounds like a `Card.Section`, and adds a hover fill, a pointer cursor, the state face
 * and a focus ring drawn inside its own edges. Hold phrasing content only, such as text, an icon
 * and a `Card.SectionMedia`.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 * @template T - The element's tag.
 * @param element - The consumer's `h.button`, or `h.a` with an `href`.
 * @returns The builder, styled, with `type="button"` on a `<button>` that names no type.
 */
const SectionButton = <Msg, R, T extends "button" | "a">(
  element: TagBuilder<Msg, R, T>
): TagBuilder<Msg, R, T> =>
  guardAriaDisabled(
    styled(element, cardSectionVariants().button(), { "data-slot": "card-section-button" })
  ).forward((node) =>
    node.tag === "button" && node.elementAttrs.type === undefined ? node.attr("type", "button") : node
  );

/**
 * The icon column of a `Card.Section` or `Card.SectionButton`, on the consumer's `h.span`, so a
 * section button can hold it. Put it first. The section becomes two columns, the icon centered on
 * the section's height beside the content.
 *
 * @param element - The consumer's builder, such as `h.span`.
 * @returns The builder, styled.
 */
const SectionMedia = <B extends View.PartTarget<string>>(element: B): ReturnType<B["attr"]> =>
  styled(element, cardSectionVariants().media(), {
    "data-slot": "card-section-media",
    "data-skeleton-part": "card-section-media",
  });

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
