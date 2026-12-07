/**
 * Fuse's Accordion for Effect UI: the kit's `Accordion` and `AccordionItem`, drawn from Fuse's
 * accordion recipe with Fuse's caret.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component. Its `item` part is the kit's `AccordionItem` call, which the
 *   kit's root finds by identity, with the root's `variant` and `radius`. Give each item a `key`.
 * - Parts: `accordion`, `accordion-item`, `accordion-header`, `accordion-trigger` and
 *   `accordion-content`, as React Fuse writes them, and the caret after the trigger's label. Base UI
 *   also writes `data-hidden` on a closed item's root, header and trigger; the kit writes
 *   `data-closed` only, as both do.
 * - Panel: a class on the panel's element goes on the panel. React Fuse puts a consumer's class on
 *   the inner `<div>`.
 * - Keyboard and focus: the kit's, which toggles from click, Enter and Space, as Base UI does.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Accordion as KitAccordion, AccordionItem } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { accordionVariants } from "@elmeragroup/fuse-core/components/accordion/accordion-variants";
import { CaretDown } from "@elmeragroup/fuse-core/icons/phosphor/caret-down";

import { phosphorIcon } from "./internal/phosphor-icon";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The caret after a trigger's label, Phosphor's bold `CaretDown` as React Fuse draws it. */
const caretDown = phosphorIcon(CaretDown);

/** The item style and corner Fuse's Accordion takes on its root and passes to every item. */
export type AccordionVariants = {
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
export type AccordionItemParts<Msg> = Omit<KitItemParts, "root" | "header" | "trigger" | "panel"> & {
  /** The consumer's `h.div`, drawn as the item. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's heading, drawn as the header around the trigger. */
  readonly header: <R = never, T extends Heading = Heading>(
    element: TagBuilder<Msg, R, T>
  ) => TagBuilder<Msg, R, T>;
  /** The consumer's `h.button`, drawn as the trigger, with the caret after every child. */
  readonly trigger: <R = never>(element: TagBuilder<Msg, R, "button">) => TagBuilder<Msg, R, "button">;
  /**
   * The consumer's `h.div`, drawn as the panel, or `undefined` once the panel has closed. Every
   * child, given before or after the part, as in `item.panel(h.div)?.children("…")`, lands in an
   * inner `<div>` that holds the gap below the trigger. A class on the element goes on the panel,
   * where React Fuse puts a consumer's class on the inner `<div>`.
   */
  readonly panel: <B extends View.PartTarget<"div">>(element: B) => ReturnType<B["attr"]> | undefined;
};

/**
 * The parts a Fuse accordion gives its `view`: the kit accordion's state, its root drawn from
 * Fuse's accordion recipe, and `item`, the kit's `AccordionItem` with the root's variant and radius.
 *
 * @template Msg - The message the accordion's view sends.
 */
export type AccordionParts<Msg> = Omit<Component.Headless.Parts<typeof KitAccordion>, "root"> & {
  /** The consumer's `h.div`, drawn as the accordion around its items. */
  readonly root: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** One item, the kit's `AccordionItem` call, with its parts drawn in the root's variant and radius. */
  readonly item: <RV = never, RF = never>(
    h: Html.H<Msg>,
    options: Omit<Parameters<typeof AccordionItem<Msg, RV, RF>>[1], "view"> & {
      readonly view: (parts: AccordionItemParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
    }
  ) => ReturnType<typeof AccordionItem<Msg, RV, RF>>;
};

/**
 * `root` with the children of the element that carries `layer`, the panel's, replaced by `wrap` of
 * them. Without a layer the root itself is the panel.
 */
const intoInner = <Msg, R>(
  root: View.Element<Msg, R>,
  layer: View.Owned | undefined,
  wrap: (children: ReadonlyArray<View.Node<Msg, R>>) => View.Element<Msg, R>
): View.Element<Msg, R> => {
  if (layer === undefined || root.owned?.includes(layer) === true)
    return { ...root, children: [wrap(root.children)] };
  return {
    ...root,
    children: root.children.map((child) =>
      child._tag === "Element" ? intoInner(child, layer, wrap) : child
    ),
  };
};

const itemParts = <Msg>(
  h: Html.H<Msg>,
  parts: KitItemParts,
  variants: AccordionVariants
): AccordionItemParts<Msg> => {
  const slots = accordionVariants(variants);
  return {
    ...parts,
    root: (element) => parts.root(styled(element.attrs({ "data-slot": "accordion-item" }), slots.item())),
    header: (element) =>
      parts.header(styled(element.attrs({ "data-slot": "accordion-header" }), slots.header())),
    trigger: (element) =>
      parts.trigger(
        styled(element.attrs({ "data-slot": "accordion-trigger" }), slots.trigger()).forward((node) =>
          node.children(caretDown(h, { element: h.svg.class(slots.icon()) }))
        )
      ),
    panel: View.wrapPart(
      parts.panel,
      <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> | undefined => {
        const panel: unknown = parts.panel(
          styled(element, slots.content(), { "data-slot": "accordion-content" })
        );
        if (panel === undefined) return undefined;
        if (!(panel instanceof View.ElementBuilder))
          throw new Error("Accordion: the panel part returned no builder");
        // Set after the kit's part, so it runs outermost: it builds the panel with every child it
        // holds, finds the panel's element by the kit's layer, which a consumer `forward` that wraps
        // the panel in more markup leaves on it, and moves that element's children into the inner
        // `<div>`.
        // SAFETY: the kit's part returns the builder it was given, a `div` builder of this view's
        // messages, as `PartTarget<"div">` requires.
        const builder = panel as Html.Element<Msg, never, Html.EventsOf<"div">, HTMLDivElement, "div">;
        const out = builder.forward((node) =>
          intoInner(View.build(node, []), node.owned.at(-1), (children) =>
            View.build(h.div.class(slots.contentInner()), children)
          )
        );
        // SAFETY: `forward` returns a copy of the builder the kit's part returned, which is the
        // builder given with the part's attributes, of the type its `attr` returns.
        return out as ReturnType<B["attr"]>;
      }
    ),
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
    view: (parts) =>
      view({
        ...parts,
        root: (element) => parts.root(styled(element.attrs({ "data-slot": "accordion" }), base())),
        item: (itemH, { view: itemView, ...itemKit }) =>
          AccordionItem(itemH, { ...itemKit, view: (item) => itemView(itemParts(itemH, item, variants)) }),
      }),
  });
};
