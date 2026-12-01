import { tv } from "tailwind-variants";
import type { VariantProps } from "tailwind-variants";

/**
 * Packed recipe type cases. `scripts/package-check-recipe-types.ts` compiles them against the
 * tarball in a consumer that installs the tailwind-variants Fuse depends on and in one that
 * installs tailwind-variants 3 itself. A recipe's `.d.ts` names Fuse's own tailwind-variants, and
 * these cases hold in both consumers.
 */
import { accordionVariants } from "@elmeragroup/fuse/accordion";
import { buttonVariants } from "@elmeragroup/fuse/button";
import { cardVariants } from "@elmeragroup/fuse/card";

type ButtonProps = VariantProps<typeof buttonVariants>;

export const buttonProps: ButtonProps = { variant: "outline", size: "icon-sm" };
export const omitted: ButtonProps = {};

// @ts-expect-error a value outside the recipe's variant fails
export const unknownVariant: ButtonProps = { variant: "outlined" };

export const buttonClass: string = buttonVariants({ variant: "ghost", size: "lg", className: "w-full" });
export const buttonClassProp: string = buttonVariants({ class: "w-full" });

const card = cardVariants({ direction: "horizontal", size: "lg" });
export const cardBase: string = card.base({ className: "shadow-none" });
export const cardTitle: string = card.cardTitle();

// @ts-expect-error a slot the recipe does not have fails
export type UnknownSlot = ReturnType<typeof cardVariants>["cardHeading"];

export const accordionContent: string = accordionVariants({ variant: "card" }).content({
  class: "rounded-none",
});

const brandButton = tv({
  extend: buttonVariants,
  variants: { tone: { loud: "font-bold uppercase" } },
});

export const brandClass: string = brandButton({ variant: "secondary", tone: "loud", className: "px-6" });
export const brandProps: VariantProps<typeof brandButton> = { size: "sm", tone: "loud" };

// @ts-expect-error a value outside the inherited size variant fails on the extended recipe
export const unknownInherited = brandButton({ size: "huge" });

// @ts-expect-error a value outside the added variant fails
export const unknownAdded = brandButton({ tone: "quiet" });
