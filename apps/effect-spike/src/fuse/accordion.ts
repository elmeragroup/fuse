// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import { Accordion, AccordionItem } from "@effect/ui-kit";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type * as View from "@effect/ui/View";

import { accordionVariants } from "@elmeragroup/fuse/recipe-catalog";

import { caretDown } from "./icons";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

/** The item style and corner Fuse's Accordion takes on its root and passes to every item. */
export type FuseAccordionVariants = {
  /** `default`, `card` or `infodropdown`, as Fuse's Accordion draws them. */
  readonly variant?: "default" | "card" | "infodropdown" | undefined;
  /** `none`, `lg` or `xl`, as Fuse's Accordion draws them. */
  readonly radius?: "none" | "lg" | "xl" | undefined;
};

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitItemParts = Component.Headless.Parts<typeof AccordionItem>;

/**
 * The parts a Fuse accordion item gives its `view`: the kit item's state, and its parts drawn from
 * Fuse's accordion recipe.
 *
 * @template Msg - The message the item's view sends.
 */
export type FuseAccordionItemParts<Msg> = Omit<KitItemParts, "root" | "header" | "trigger" | "panel"> & {
  /** The consumer's `h.div`, drawn as the item. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's heading, drawn as the header around the trigger. */
  readonly header: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.button`, drawn as the trigger, with the caret after every child. */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.div`, drawn as the panel around an inner `<div>` that holds `body`, or
   * `undefined` once the panel has closed. A class on the element goes on the panel, where React
   * Fuse puts a consumer's class on the inner `<div>`.
   */
  readonly panel: <R = never, const C extends ReadonlyArray<View.Input<Msg, unknown>> = []>(
    element: TagBuilder<Msg, R, "div">,
    ...body: C
  ) => TagBuilder<Msg, R | View.Requirements<C[number]>, "div"> | undefined;
};

/**
 * The parts a Fuse accordion gives its `view`: the kit accordion's state, its root drawn from
 * Fuse's accordion recipe, and `item`, the kit's `AccordionItem` with the root's variant and radius.
 *
 * @template Msg - The message the accordion's view sends.
 */
export type FuseAccordionParts<Msg> = Omit<Component.Headless.Parts<typeof Accordion>, "root"> & {
  /** The consumer's `h.div`, drawn as the accordion around its items. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** One item, the kit's `AccordionItem` call, with its parts drawn in the root's variant and radius. */
  readonly item: <RV = never, RF = never>(
    h: Html.H<Msg>,
    options: Omit<Parameters<typeof AccordionItem<Msg, RV, RF>>[1], "view"> & {
      readonly view: (parts: FuseAccordionItemParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
    }
  ) => ReturnType<typeof AccordionItem<Msg, RV, RF>>;
};

const itemParts = <Msg>(
  h: Html.H<Msg>,
  parts: KitItemParts,
  variants: FuseAccordionVariants
): FuseAccordionItemParts<Msg> => {
  const slots = accordionVariants(variants);
  return {
    ...parts,
    root: (element) => parts.root(styled(element.attr("data-slot", "accordion-item"), slots.item())),
    header: (element) => parts.header(styled(element.attr("data-slot", "accordion-header"), slots.header())),
    trigger: (element) =>
      parts.trigger(
        styled(element.attr("data-slot", "accordion-trigger"), slots.trigger()).forward((node) =>
          node.children(caretDown(h, slots.icon()))
        )
      ),
    panel: (element, ...body) =>
      parts
        .panel(styled(element.attr("data-slot", "accordion-content"), slots.content()))
        ?.children(h.div.class(slots.contentInner()).children(...body)),
  };
};

/**
 * Fuse's Accordion drawn on the kit's accordion. It returns the kit call's own result, and its
 * `item` part returns the kit's `AccordionItem` call, which the kit's root finds by identity.
 *
 * @template Msg - The message the accordion's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, Fuse's `variant` and `radius`, and a `view` over the styled parts.
 * @returns The kit accordion.
 */
export const FuseAccordion = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof Accordion<Msg, RV, RF>>[1], "view"> &
    FuseAccordionVariants & {
      readonly view: (parts: FuseAccordionParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
    }
) => {
  const { variant = "default", radius = "none", view, ...kit } = options;
  const variants = { variant, radius };
  const { base } = accordionVariants(variants);
  return Accordion<Msg, RV, RF>(h, {
    ...kit,
    view: (parts) =>
      view({
        ...parts,
        root: (element) => parts.root(styled(element.attr("data-slot", "accordion"), base())),
        item: (itemH, { view: itemView, ...itemKit }) =>
          AccordionItem(itemH, { ...itemKit, view: (item) => itemView(itemParts(itemH, item, variants)) }),
      }),
  });
};
