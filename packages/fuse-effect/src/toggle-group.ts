/**
 * Fuse's ToggleGroup for Effect UI: the kit's `ToggleGroup`, a group of toggles that share one
 * value, its root and items drawn from Fuse's toggle group and toggle recipes.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component from a Schema factory, as the kit's. `makeToggleGroup({ value })`
 *   creates the group for the values the schema describes, on the kit group the kit's
 *   `makeToggleGroup` creates for that schema, and `ToggleGroup` is
 *   `makeToggleGroup({ value: Schema.String })`. The consumer owns `value` and stores what `Toggled`
 *   asks for. `items` lists every item in the order they are drawn. Each call returns the kit
 *   call's own result.
 * - Fuse's `variant`, `size` and `spacing` are options of the call, beside the kit's `props`, and
 *   reach every item through the parts, where React Fuse's `ToggleGroup.Root` shares them through a
 *   context. An item takes the look of the group that draws it, so a group nested in a segmented
 *   one keeps its own spacing, as in React Fuse.
 * - Parts and their `data-slot`: `root` is `toggle-group`, with `data-spacing`, `data-variant` and
 *   `data-size` (the last two only when the group sets them), and `--gap` written first in its
 *   inline style, so a consumer's `--gap` wins, as React Fuse's `style` does. `item` is
 *   `toggle-group-item`, with `data-variant`, `data-size`, `data-spacing` and the
 *   `toggle-group-item` skeleton part, drawn with the toggle recipe after the group's item slot and,
 *   at spacing 0, with the segmented inset. `item` keeps the kit's name and signature, at the
 *   group's look; `itemWith` draws one item at its own `variant` or `size`, as React Fuse's
 *   `ToggleGroup.Item` takes them. The kit writes `role="group"` and `data-orientation` on the
 *   root, and `aria-pressed`, `data-pressed` and `data-disabled` on each item, the attributes the
 *   recipes select.
 * - Keyboard and focus: one item holds the tab stop, the last one focused or else the first enabled
 *   one, and the arrow keys of the group's orientation move focus, wrapping unless `loopFocus` is
 *   false, as Base UI's do. Fuse's self focus ring is on each item.
 * - Forms: the items are `type="button"` and submit nothing, as in React Fuse.
 * - Toolbar: inside Fuse's `Toolbar`, the toolbar owns the tab stop and the arrow keys, as the kit
 *   documents. Each item is drawn on a toolbar button,
 *   `group.item({ element: toolbar.button({ element: h.button, value }), value })`, so it keeps its
 *   slot. `toolbar.browser.test.ts` covers it.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultValue` and no `onValueChange`: the consumer's model owns `value`, and `Toggled`
 *   stands for `onValueChange`.
 * - `items` lists every item, because the kit reads no items from the page. A `value` that is not
 *   in `items` fails the render. The value type comes from the schema given to `makeToggleGroup`.
 * - No item outside a group. React Fuse draws a lone `ToggleGroup.Item` with Toggle's defaults; the
 *   kit's item is a part of its group, so a lone toggle is `Toggle`.
 * - Per-item `variant` and `size` go through `itemWith`, because the kit-named `item` keeps the
 *   kit's signature.
 * - An enabled item carries no `aria-disabled`. Base UI's Toggle in a group writes
 *   `aria-disabled="false"`; the kit's item only removes the attribute, and the native `disabled`
 *   carries the state.
 */
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { makeToggleGroup as makeKitToggleGroup } from "effect/ui/kit";
import type {
  ToggleGroup as KitStringToggleGroup,
  ToggleGroupEvents as KitToggleGroupEvents,
  ToggleGroupProps as KitToggleGroupProps,
} from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  segmentedItemInset,
  toggleGroupVariants,
} from "@elmeragroup/fuse-core/components/toggle-group/toggle-group-variants";
import { toggleVariants } from "@elmeragroup/fuse-core/components/toggle/toggle-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled, withForward } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import type { ToggleSize, ToggleVariant } from "./toggle";

const slots = toggleGroupVariants();

/** What the root writes besides the kit's attributes. */
type RootAttributes = {
  "data-slot": "toggle-group";
  "data-spacing": string;
  "data-variant"?: ToggleVariant;
  "data-size"?: ToggleSize;
};

/** The kit toggle group for values of type `V`. */
type KitToggleGroupOf<V extends string> = ReturnType<typeof makeKitToggleGroup<V>>;

/** The look Fuse's ToggleGroup gives its items. */
export type ToggleGroupLook = {
  /** The look of every item: `default` or `outline`. Toggle's `default` when left out. */
  readonly variant?: ToggleVariant | undefined;
  /** The size of every item: `xs`, `sm`, `default` or `lg`. Toggle's `default` when left out. */
  readonly size?: ToggleSize | undefined;
};

/**
 * The parts a Fuse toggle group gives its `view`: the kit group's state and its parts drawn from
 * Fuse's recipes, with `itemWith`, which draws one item at its own look. `root` and `item` keep the
 * kit's names and signatures.
 *
 * @template Msg - The message the group's view sends.
 * @template V - The values the group holds.
 */
export type ToggleGroupParts<Msg, V extends string = string> = Component.Headless.Parts<
  KitToggleGroupOf<V>
> & {
  /**
   * The consumer's `h.button`, drawn as the item for `value` at its own `variant` and `size`, which
   * win over the group's, as React Fuse's `ToggleGroup.Item` takes them.
   */
  readonly itemWith: <R = never>(
    options: ToggleGroupLook & { readonly element: TagBuilder<Msg, R, "button">; readonly value: V }
  ) => TagBuilder<Msg, R, "button">;
};

/**
 * Options for a Fuse toggle group: the kit's, Fuse's look and spacing, and a `view` over the styled
 * parts.
 *
 * @template V - The values the group holds.
 * @template Msg - The message the group's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type ToggleGroupOptions<V extends string, Msg, RV, RF> = View.Child.Options<
  KitToggleGroupProps<V>,
  KitToggleGroupEvents<V>,
  NoInfer<Msg>
> &
  ToggleGroupLook & {
    /**
     * The space between items, in Tailwind spacing units. `0` joins the items into one segmented
     * control: they share their inner edges, and outline items share one border between neighbors.
     * Above `0`, a horizontal group wraps its items onto more rows when one row is wider than its
     * container. Put `flex-nowrap` in the root builder's `class` to keep one row, such as in a strip
     * that scrolls sideways, and `shrink-0` to keep the group's width beside a shrinking sibling in
     * a flex row. `2` when left out.
     */
    readonly spacing?: number | undefined;
    /** Shown if the group fails, until its key changes, as the kit's. It does not depend on the values. */
    readonly fallback?: Parameters<typeof KitStringToggleGroup<Msg, never, RF>>[1]["fallback"];
    readonly view: (parts: ToggleGroupParts<Msg, V>) => View.Content<NoInfer<Msg>, RV>;
  };

/**
 * Writes `--gap` before the consumer's inline style when the root is built, so a style chained after
 * the part is kept too, and a consumer's `--gap` wins, as React Fuse's `style` does.
 *
 * @param element - The consumer's builder for the root.
 * @param spacing - The group's spacing, in Tailwind spacing units.
 * @returns The builder with the hook, typed as its `attr` returns it.
 */
const withGap = <B extends View.PartTarget<"div">>(element: B, spacing: number): ReturnType<B["attr"]> => {
  const own = `--gap:${String(spacing)}`;
  return withForward(element, (node) => {
    const consumer = node.elementAttrs.style;
    return {
      attrs: { style: consumer === undefined || consumer.trim() === "" ? own : `${own};${consumer}` },
    };
  });
};

/**
 * Creates Fuse's ToggleGroup for the values a string-encoded schema describes, on the kit group
 * `makeToggleGroup` from `effect/ui/kit` creates for the same schema. Create it once at module
 * level, as the kit's: each call creates a new component.
 *
 * @template V - The values the group holds.
 * @param options - The schema of the group's values.
 * @returns The group, a function that returns the kit call's own result.
 */
export const makeToggleGroup = <V extends string>(options: { readonly value: Schema.Codec<V, string> }) => {
  const KitToggleGroup = makeKitToggleGroup(options);
  return <Msg, RV = never, RF = never>(h: Html.H<Msg>, groupOptions: ToggleGroupOptions<V, Msg, RV, RF>) => {
    const { view, variant, size, spacing = 2, ...kit } = groupOptions;
    return KitToggleGroup<Msg, RV, RF>(h, {
      ...kit,
      view: (group) => {
        type Parts = Component.Headless.Parts<KitToggleGroupOf<V>>;
        // React Fuse writes the group's `data-variant` and `data-size` only when the group sets them.
        const rootAttributes: RootAttributes = {
          "data-slot": "toggle-group",
          "data-spacing": String(spacing),
        };
        if (variant !== undefined) rootAttributes["data-variant"] = variant;
        if (size !== undefined) rootAttributes["data-size"] = size;
        const root: Parts["root"] = (element) =>
          group.root(styled(withGap(element, spacing), slots.root(), rootAttributes));
        const lookedItem = <B extends Parameters<Parts["item"]>[0]["element"]>(
          element: B,
          value: V,
          look: ToggleGroupLook
        ) => {
          const itemVariant = look.variant ?? variant;
          const itemSize = look.size ?? size;
          return group.item({
            element: styled(
              element,
              cn(
                slots.item(),
                toggleVariants({ variant: itemVariant, size: itemSize }),
                spacing === 0 && segmentedItemInset({ size: itemSize })
              ),
              {
                "data-slot": "toggle-group-item",
                "data-variant": itemVariant ?? "default",
                "data-size": itemSize ?? "default",
                "data-spacing": String(spacing),
                "data-skeleton-part": "toggle-group-item",
              }
            ),
            value,
          });
        };
        const item: Parts["item"] = ({ element, value }) => lookedItem(element, value, {});
        return view({
          ...group,
          root,
          item,
          itemWith: ({ element, value, ...look }) => lookedItem(element, value, look),
        });
      },
    });
  };
};

/** Fuse's ToggleGroup for string values: {@link makeToggleGroup} over `Schema.String`, as the kit's `ToggleGroup`. */
export const ToggleGroup = makeToggleGroup({ value: Schema.String });
