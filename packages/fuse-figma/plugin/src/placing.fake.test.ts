/**
 * The layers a file the plugin applied the whole kit to places by their distances to their parent's
 * edges, on the in-memory file in `fake-figma.ts`. Unit under test: `planLeaving` and `planPlace`
 * through Apply and Plan. Oracles, written by hand from Tabs.Trigger's CSS: the underline,
 * `after:absolute after:inset-x-0 after:bottom-[-5px] after:h-0.5`, takes the trigger's padding box
 * as its containing block (CSS 2.1 §10.1), inside the trigger's 1px border, so it sits 1px in from
 * each side of the trigger's frame, STRETCH across, and 4px past its bottom edge, MAX down, 2px
 * tall.
 * Dialog's and Sheet's corner closes keep 16px from their popup's right and top in every preview,
 * Toast's close 8px from the toast's, and a placement wrapper still hugs its height after Apply;
 * their oracles sit beside them.
 *
 * The item kit at the end adds two cases (#1157): a placed layer whose end lies past its parent's
 * edge, and a reorder that has to move both absolute layers, where the dot starts under the
 * `::before` it overlaps. Its oracles come by hand from the CSS of `<li class="relative h-[120px]
 * w-[200px] before:absolute before:top-8 before:left-[4px] before:h-full before:w-px before:bg-black">
 * <span class="absolute top-8 left-0 size-2.5 bg-white"></span><p class="relative">Label</p></li>`,
 * and sit beside the tests.
 */
import { describe, expect, it } from "vitest";

import type { ChildLayerSpec, FrameLayerSpec, KitSpec } from "../../src/components/kit-spec.ts";
import {
  applyTo,
  buttonVariant,
  fixedSize,
  fixture,
  frame,
  LABEL,
  literal,
  nestedKit,
} from "./button-kit-fixture.ts";
import { createFakeFigma, paintsAbove } from "./fake-figma.ts";
import type { FakeFigma } from "./fake-figma.ts";
import { childNamed } from "./fake-fixtures.ts";
import { keyOf } from "./identity.ts";
import { appliedFile, kitFixture, kitPage, setOn } from "./kit-fixture.ts";
import { reconcileKit } from "./reconcile.ts";

/** A layer below a node by its keys, one level at a time. */
function below(node: BaseNode, ...keys: readonly string[]): FrameNode {
  let found: BaseNode = node;
  for (const key of keys) {
    const next = "children" in found ? found.children.find((child) => keyOf(child) === key) : undefined;
    if (next === undefined) {
      throw new Error(`${found.name} holds no layer ${key}`);
    }
    found = next;
  }
  if (found.type !== "FRAME") {
    throw new Error(`${found.name} is no frame`);
  }
  return found;
}

describe("a tab trigger's underline", () => {
  const VARIANT = "tabs-trigger/variant=default,state=rest";

  /** The default trigger's variant, the underline's parent. */
  const triggerOf = (set: BaseNode): ComponentNode => {
    const variant = "children" in set ? set.children.find((child) => keyOf(child) === VARIANT) : undefined;
    if (variant?.type !== "COMPONENT") {
      throw new Error(`${set.name} holds no component ${VARIANT}`);
    }
    return variant;
  };

  it("sits where its distances to the trigger's edges put it, absolute and constrained", async () => {
    const file = await appliedFile();
    const set = setOn(await kitPage(file, "page/tabs"), "Tabs trigger");
    const trigger = triggerOf(set);
    const line = below(trigger, "::after");
    expect([line.layoutPositioning, line.constraints, line.x, line.width, line.height]).toEqual([
      "ABSOLUTE",
      { horizontal: "STRETCH", vertical: "MAX" },
      1,
      trigger.width - 2,
      2,
    ]);
    expect(line.y).toBe(trigger.height + 4 - 2);
  });

  it("takes the trigger's width again where a designer resized it", async () => {
    const { kit } = await kitFixture();
    const file = await appliedFile();
    const set = setOn(await kitPage(file, "page/tabs"), "Tabs trigger");
    const trigger = triggerOf(set);
    below(trigger, "::after").resize(5, 2);
    file.reopen();
    await reconcileKit(file.figma, kit, true);
    file.reopen();
    expect(below(trigger, "::after").width).toBe(trigger.width - 2);
    expect((await reconcileKit(file.figma, kit, false)).changes).toEqual([]);
  });

  it("goes back where it sits when a designer moves it", async () => {
    const { kit } = await kitFixture();
    const file = await appliedFile();
    const set = setOn(await kitPage(file, "page/tabs"), "Tabs trigger");
    const trigger = triggerOf(set);
    const line = below(trigger, "::after");
    line.x = 0;
    line.y = 0;
    file.reopen();
    const changes = (await reconcileKit(file.figma, kit, false)).changes;
    expect(changes.filter((change) => change.includes("::after"))).toHaveLength(1);
    await reconcileKit(file.figma, kit, true);
    file.reopen();
    // Back at the offsets the first test derives from the CSS: 1px in from the left, 4px past the
    // bottom edge, 2px tall.
    const restored = below(trigger, "::after");
    expect([restored.x, restored.y]).toEqual([1, trigger.height + 4 - 2]);
    expect((await reconcileKit(file.figma, kit, false)).changes).toEqual([]);
  });
});

/** Every layer at or below a node, depth first. */
function layersOf(node: BaseNode): readonly BaseNode[] {
  return [node, ...("children" in node ? node.children.flatMap(layersOf) : [])];
}

/** Whether a layer and every layer above it, up to its page, is visible. */
function shown(node: BaseNode): boolean {
  for (let each: BaseNode | null = node; each !== null && each.type !== "PAGE"; each = each.parent) {
    if ("visible" in each && !each.visible) {
      return false;
    }
  }
  return true;
}

/**
 * Each shown instance below a page's preview frames whose key is `key`, with the box it is placed in: the
 * nearest layer above it that sits in its own parent's flow, so a placement wrapper is passed over.
 */
function placedInPreviews(page: PageNode, key: string): readonly { part: SceneNode; holder: SceneNode }[] {
  const previews = page.children.filter((node) => keyOf(node).startsWith("preview/"));
  return previews.flatMap(layersOf).flatMap((part) => {
    if (keyOf(part) !== key || part.type !== "INSTANCE" || !part.visible) {
      return [];
    }
    let holder = part.parent;
    while (holder !== null && "layoutPositioning" in holder && holder.layoutPositioning === "ABSOLUTE") {
      holder = holder.parent;
    }
    return holder !== null && holder.type !== "PAGE" && holder.type !== "DOCUMENT" ? [{ part, holder }] : [];
  });
}

/** A layer's distances to the right and top edges of a box above it, read through each layer's place. */
function insets(part: SceneNode, holder: SceneNode) {
  let x = 0;
  let y = 0;
  for (let node: BaseNode | null = part; node !== null && node !== holder; node = node.parent) {
    if (!("x" in node)) {
      throw new Error(`${part.name} sits in no box below ${holder.name}`);
    }
    x += node.x;
    y += node.y;
  }
  return { right: holder.width - x - part.width, top: y };
}

describe("an overlay's corner close", () => {
  // Oracle: CSS 2.1 §10.3.7 keeps a box's declared `right` whatever its width, so Dialog's and
  // Sheet's `absolute top-4 right-4` closes sit 16px inside the popup's right and top edges in every
  // density. The fake reads a placed layer in an instance as PG14b found it and a placement wrapper's
  // layer as PG16 found it (rules 63 and 64). The branded previews pin Comfortable, where the close's
  // `control-h-sm` is longer than in the mains' Dense.
  it.each([
    ["page/dialog", "close"],
    ["page/sheet", "corner-close"],
  ])("on %s sits 16px from the popup's right and top in every preview", async (page, key) => {
    const file = await appliedFile();
    const placed = placedInPreviews(await kitPage(file, page), key);
    expect(placed.length).toBeGreaterThan(0);
    const widths = new Set(placed.map(({ part }) => part.width));
    expect(widths.size).toBeGreaterThan(1);
    expect(placed.map(({ part, holder }) => insets(part, holder))).toEqual(
      placed.map(() => ({ right: 16, top: 16 }))
    );
  });

  // Oracle: Toast's `absolute top-2 right-2` close takes the toast's root as its containing block
  // (CSS 2.1 §10.1), so it sits 8px inside the root's right and top edges in every density, however
  // the frames between draw. The toast is the instance of a status variant that each preview holds,
  // and it shows one close.
  it("on page/toast sits 8px from the toast's right and top in every preview", async () => {
    const file = await appliedFile();
    const page = await kitPage(file, "page/toast");
    const toasts = page.children
      .filter((node) => keyOf(node).startsWith("preview/"))
      .flatMap(layersOf)
      .flatMap((node) =>
        node.type === "INSTANCE" && /\/toast\/status=[a-z]+$/.test(keyOf(node)) ? [node] : []
      );
    const held = toasts.map((toast) => ({
      toast,
      closes: layersOf(toast).flatMap((part) =>
        keyOf(part) === "close" && part.type === "INSTANCE" && shown(part) ? [part] : []
      ),
    }));
    expect([held.length > 0, held.map(({ closes }) => closes.length)]).toEqual([true, held.map(() => 1)]);
    const placed = held.flatMap(({ toast, closes: [part] }) => (part === undefined ? [] : [{ part, toast }]));
    expect(new Set(placed.map(({ part }) => part.width)).size).toBeGreaterThan(1);
    expect(placed.map(({ part, toast }) => insets(part, toast))).toEqual(
      placed.map(() => ({ right: 8, top: 8 }))
    );
  });
});

/** The layers with each `close placement` wrapper's width left to its place. */
function unsized(layers: readonly ChildLayerSpec[]): readonly ChildLayerSpec[] {
  return layers.map((layer) => {
    if (layer.kind !== "frame") {
      return layer;
    }
    return layer.key === "close placement"
      ? { ...layer, sizing: { ...layer.sizing, horizontal: { kind: "placed" } } }
      : { ...layer, children: unsized(layer.children) };
  });
}

/** The kit with Dialog's close wrappers leaving their width to their place. */
function placedWidth(kit: KitSpec): KitSpec {
  return {
    ...kit,
    componentSets: kit.componentSets.map((set) => ({
      ...set,
      variants: set.variants.map((variant) => ({
        ...variant,
        root: { ...variant.root, children: unsized(variant.root.children) },
      })),
    })),
  };
}

describe("a placement wrapper whose length its place sets", () => {
  // Oracle: PG16's wrapper hugs its height around the close, and a Plan right after an Apply lists
  // nothing. Dialog's popup is 448px wide, so the kit gives its wrapper that width; this case leaves
  // the width to the place, as the build does where it reads no literal width for the parent, so
  // Apply resizes the wrapper, which turns its height FIXED (fake rule 5).
  it("still hugs its height after Apply, and the next Plan lists nothing", async () => {
    const { kit, collections } = await kitFixture();
    const placed = placedWidth(kit);
    const file = createFakeFigma({ collections });
    await reconcileKit(file.figma, placed, true);
    file.reopen();
    const set = setOn(await kitPage(file, "page/dialog"), "Dialog content");
    const wrapper = below(set, "dialog-content/content=basic", "close placement");
    expect([wrapper.width, wrapper.layoutSizingHorizontal, wrapper.layoutSizingVertical]).toEqual([
      448,
      "FIXED",
      "HUG",
    ]);
    expect((await reconcileKit(file.figma, placed, false)).changes).toEqual([]);
  });
});

/** The item's `::before`. */
const CONNECTOR: FrameLayerSpec = {
  ...frame("button/item/::before", "::before", []),
  fill: { kind: "literal", color: { r: 0, g: 0, b: 0, a: 1 } },
  sizing: { horizontal: { kind: "fixed", length: literal(1) }, vertical: { kind: "placed" } },
  placement: {
    kind: "edges",
    within: "parent",
    horizontal: { kind: "start", start: 4 },
    vertical: { kind: "stretch", start: 32, end: -32 },
  },
};

/** The item's dot, which covers the top of the `::before`. */
const DOT: FrameLayerSpec = {
  ...frame("button/item/dot", "Dot", []),
  fill: { kind: "literal", color: { r: 1, g: 1, b: 1, a: 1 } },
  sizing: fixedSize(10, 10),
  placement: {
    kind: "edges",
    within: "parent",
    horizontal: { kind: "start", start: 0 },
    vertical: { kind: "start", start: 32 },
  },
};

/** The item's height, which differs from the 100px a new frame starts at in the fake. */
const ITEM_HEIGHT = 120;

/** A kit whose variant holds the item, its layers in paint order. */
const ITEM_KIT = nestedKit([
  {
    ...frame("button/item", "Item", [CONNECTOR, DOT, LABEL]),
    direction: "VERTICAL",
    sizing: fixedSize(200, ITEM_HEIGHT),
  },
]);

/** The item a file the kit was applied to holds. */
async function itemOf(file: FakeFigma): Promise<FrameNode> {
  return childNamed(await buttonVariant(file), "FRAME", "Item");
}

// Unit under test: `planPlace`'s `stretch` with a negative end inset, through Apply and Plan. Oracle:
// the `::before` takes the item's padding box as its containing block (CSS 2.1 §10.1). `top: 32px`
// puts its top 32px below the item's top, and `height: 100%` makes it as tall as that box (§10.5),
// so its bottom lies 32px past the item's bottom (§10.6.4): MIN across, STRETCH down.
describe("a `::before` at `top: 32px` and `height: 100%`", () => {
  it("sits 32px below the item's top as tall as the item, and takes that height again after a resize", async () => {
    const file = await applyTo(fixture("Roboto").file, ITEM_KIT);
    const placed = childNamed(await itemOf(file), "FRAME", "::before");
    expect([
      placed.layoutPositioning,
      placed.constraints,
      placed.x,
      placed.y,
      placed.width,
      placed.height,
    ]).toEqual(["ABSOLUTE", { horizontal: "MIN", vertical: "STRETCH" }, 4, 32, 1, ITEM_HEIGHT]);
    expect(await reconcileKit(file.figma, ITEM_KIT, false)).toEqual({ changes: [], warnings: [] });

    placed.resize(1, 5);
    file.reopen();
    expect((await reconcileKit(file.figma, ITEM_KIT, false)).changes).toContain(
      "Button / size=md / Item / ::before: place → 4px from the left, 32px from the top to -32px from the bottom"
    );
    const repaired = childNamed(await itemOf(await applyTo(file, ITEM_KIT)), "FRAME", "::before");
    expect([repaired.y, repaired.height]).toEqual([32, ITEM_HEIGHT]);
    expect(await reconcileKit(file.figma, ITEM_KIT, false)).toEqual({ changes: [], warnings: [] });
  });
});

// Unit under test: `planReorder` in `identity.ts`, through Apply and Plan. Oracle: CSS paints the
// item's positioned boxes in tree order, the `::before`, the dot and the relatively positioned label
// (CSS 2.1 Appendix E, step 8). Figma paints a later layer over an earlier one, so the item's layers
// stand as `::before`, Dot, Label. The dot's `top: 32px`, `left: 0` and 10px size put it at 0,32
// (§10.3.7, §10.6.4), over the `::before`'s top at 4,32, so the white dot hides the black line there.
// The test starts the layers as Label, Dot, `::before`, so Apply has to move the `::before` and then
// the dot, and the label reaches its place only as they move.
describe("a pseudo-element's paint order against its siblings", () => {
  it("puts the layers back in paint order, the dot over the `::before`, where both started above the label and the dot under the `::before`", async () => {
    const file = await applyTo(fixture("Roboto").file, ITEM_KIT);
    const item = await itemOf(file);
    item.insertChild(0, childNamed(item, "FRAME", "Dot"));
    item.insertChild(0, childNamed(item, "TEXT", "Label"));
    file.reopen();
    expect((await reconcileKit(file.figma, ITEM_KIT, false)).changes).toContain(
      "Button / size=md / Item: reorder the layers"
    );
    const reordered = await itemOf(await applyTo(file, ITEM_KIT));
    expect(reordered.children.map((child) => child.name)).toEqual(["::before", "Dot", "Label"]);
    const dot = childNamed(reordered, "FRAME", "Dot");
    expect([dot.x, dot.y, dot.width, dot.height]).toEqual([0, 32, 10, 10]);
    expect(paintsAbove(dot, childNamed(reordered, "FRAME", "::before"))).toBe(true);
    expect(await reconcileKit(file.figma, ITEM_KIT, false)).toEqual({ changes: [], warnings: [] });
  });
});
