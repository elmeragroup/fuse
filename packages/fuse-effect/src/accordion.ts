/**
 * Fuse's Accordion for Effect UI: the kit's `Accordion` and `AccordionItem`, drawn from Fuse's
 * accordion recipe with Fuse's caret.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. Its `item` part is the kit's `AccordionItem` call, which the
 *   kit's root finds by identity, with the root's `variant` and `radius`. Give each item a `key`.
 * - Parts: `accordion`, `accordion-item`, `accordion-header`, `accordion-trigger`,
 *   `accordion-indicator` and `accordion-content`, as React Fuse writes them, and the caret after
 *   the trigger's label. Base UI also writes `data-hidden` on a closed item's root, header and
 *   trigger; the kit writes `data-closed` only, as both do. The item's parts keep the kit item's
 *   names and signatures, and `trigger` also takes React Fuse's `indicator`.
 * - Panel: the item's `content` part is React Fuse's inner `<div>`, which holds the gap below the
 *   trigger. Draw it as the panel's child, `item.panel(h.div)?.children(item.content(h.div))`, so a
 *   class on the content's element goes on the inner `<div>`, as React Fuse puts a consumer's class
 *   there.
 * - Keyboard and focus: the kit's, which toggles from click, Enter and Space, as Base UI does.
 * - Find in page: Fuse takes `hidden` back off an item panel the kit hides again after a
 *   find-in-page open has rendered (#1538).
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Accordion as KitAccordion, AccordionItem } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { accordionVariants } from "@elmeragroup/fuse-core/components/accordion/accordion-variants";
import { CaretDown } from "@elmeragroup/fuse-core/icons/phosphor/caret-down";

import { failureBoundary } from "./internal/failure-boundary";
import { FoundPanel } from "./internal/found-panel";
import { decorativeIcon } from "./internal/phosphor-icon";
import { decorativeElement, styled, withForward } from "./internal/styled";

/** The caret after a trigger's label, Phosphor's bold `CaretDown` as React Fuse draws it. */
const caretDown = decorativeIcon(CaretDown);

/** The item style and corner Fuse's Accordion takes on its root and passes to every item. */
export type AccordionVariants = {
  /** `default`, `card` or `infodropdown`, as Fuse's Accordion draws them. */
  readonly variant?: "default" | "card" | "infodropdown" | undefined;
  /** `none`, `lg` or `xl`, as Fuse's Accordion draws them. */
  readonly radius?: "none" | "lg" | "xl" | undefined;
};

type Heading = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type KitItemParts = Component.Headless.Parts<typeof AccordionItem>;

/** What an accordion item's trigger draws after its label. */
export type AccordionTriggerOptions = {
  /**
   * The indicator after the label, drawn in a `<span>` that places it where the caret sits. The
   * caret when left out. `null` draws none and moves the label to the start. It is decorative, so
   * it sends no message. It takes at most half the trigger's width and wraps inside it, between
   * words where it can. One that cannot wrap, such as a fixed-width image, keeps its width, and the
   * label wraps in the room left beside it.
   */
  readonly indicator?: View.Input<never, never> | null | undefined;
};

/**
 * The parts a Fuse accordion item gives its `view`: the kit item's, under its names and signatures,
 * drawn from Fuse's accordion recipe, and `content`, the inner `<div>` of the panel.
 */
export type AccordionItemParts = Omit<KitItemParts, "trigger"> & {
  /**
   * The consumer's `h.button`, drawn as the trigger, with the caret after every child. Its second
   * argument sets the indicator in place of the caret.
   */
  readonly trigger: (<B extends View.PartTarget<"button">>(
    element: B,
    options?: AccordionTriggerOptions
  ) => ReturnType<B["attr"]>) &
    Pick<KitItemParts["trigger"], "~R">;
  /**
   * The consumer's `h.div`, drawn as the panel's inner `<div>`, which holds the gap below the
   * trigger. Draw it as the panel's only child, as in
   * `item.panel(h.div)?.children(item.content(h.div).children("…"))`. A class on its element goes
   * on the inner `<div>`, as React Fuse puts a consumer's class there.
   */
  readonly content: <B extends View.PartTarget<"div">>(element: B) => ReturnType<B["attr"]>;
};

/**
 * The parts a Fuse accordion gives its `view`: the kit accordion's, under its names and
 * signatures, with its root drawn from Fuse's accordion recipe, and `item`, the kit's
 * `AccordionItem` with the root's variant and radius.
 *
 * @template Msg - The message the accordion's view sends.
 */
export type AccordionParts<Msg> = Component.Headless.Parts<typeof KitAccordion> & {
  /** One item, the kit's `AccordionItem` call, with its parts drawn in the root's variant and radius. */
  readonly item: <RV = never, RF = never>(
    h: Html.H<Msg>,
    options: Omit<Parameters<typeof AccordionItem<Msg, RV, RF>>[1], "view"> & {
      readonly view: (parts: AccordionItemParts) => View.Content<NoInfer<Msg>, RV>;
    }
  ) => ReturnType<typeof AccordionItem<Msg, RV, RF>>;
};

type FoundPanelParts = Component.Headless.Parts<typeof FoundPanel>;

const itemParts = (
  parts: KitItemParts,
  variants: AccordionVariants,
  found: FoundPanelParts
): AccordionItemParts => {
  const slots = accordionVariants(variants);
  const root: KitItemParts["root"] = View.wrapPart(
    parts.root,
    <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
      parts.root(styled(element, slots.item(), { "data-slot": "accordion-item" }))
  );
  const header: KitItemParts["header"] = View.wrapPart(
    parts.header,
    <B extends View.PartTarget<Heading>>(element: B): ReturnType<B["attr"]> =>
      parts.header(styled(element, slots.header(), { "data-slot": "accordion-header" }))
  );
  const trigger: AccordionItemParts["trigger"] = View.wrapPart(
    parts.trigger,
    <B extends View.PartTarget<"button">>(
      element: B,
      { indicator }: AccordionTriggerOptions = {}
    ): ReturnType<B["attr"]> => {
      const recipe = accordionVariants({ ...variants, hasIndicator: indicator !== null });
      const styledTrigger = styled(element, recipe.trigger(), { "data-slot": "accordion-trigger" });
      if (indicator === null) return parts.trigger(styledTrigger);
      const marker =
        indicator === undefined
          ? caretDown(recipe.icon())
          : decorativeElement("span")
              .attr("data-slot", "accordion-indicator")
              .class(recipe.indicator())
              .children(indicator);
      return parts.trigger(withForward(styledTrigger, () => ({ append: [marker] })));
    }
  );
  const panel: KitItemParts["panel"] = View.wrapPart(
    parts.panel,
    <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> | undefined =>
      parts.panel(
        styled(found.root(element, parts.open), slots.content(), { "data-slot": "accordion-content" })
      )
  );
  const content = <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
    styled(element, slots.contentInner());
  return { ...parts, root, header, trigger, panel, content };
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
export const Accordion = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof KitAccordion<Msg, RV, RF>>[1], "view"> &
    AccordionVariants & {
      readonly view: (parts: AccordionParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
    }
) => {
  const { variant = "default", radius = "none", view, ...kit } = options;
  const variants = { variant, radius };
  const { base } = accordionVariants(variants);
  return KitAccordion<Msg, RV, RF>(h, {
    ...kit,
    view: (parts) => {
      const root: Component.Headless.Parts<typeof KitAccordion>["root"] = View.wrapPart(
        parts.root,
        <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> =>
          parts.root(styled(element, base(), { "data-slot": "accordion" }))
      );
      return view({
        ...parts,
        root,
        item: (itemH, { view: itemView, ...itemKit }) =>
          AccordionItem(itemH, {
            ...itemKit,
            view: (item) =>
              FoundPanel(itemH, {
                ...failureBoundary(itemKit),
                view: (found) => itemView(itemParts(item, variants, found)),
              }),
          }),
      });
    },
  });
};
