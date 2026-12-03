/**
 * A flex row built from a hand-built capture of a one-cell `chip` set and laid out in Chromium, shared
 * by the suites that check how the build places a row's parts across it against what Chromium draws.
 * Each element is styled inline with the declarations its classes compile to, the ones the fixture's
 * capture records.
 */
import * as Result from "effect/Result";
import type { Browser, Page } from "playwright";
import { chromium } from "playwright";
import { afterAll, beforeAll } from "vitest";

import type { MeasuredFacts } from "../src/capture/capture-format.ts";
import type { IconManifest, InstanceManifest, PartManifest, SetManifest } from "../src/capture/manifest.ts";
import type { CoverageRow } from "../src/components/coverage.ts";
import { checkKitSpec } from "../src/components/kit-check.ts";
import type { BoxSpec, ChildLayerSpec, ComponentSetSpec } from "../src/components/kit-spec.ts";
import { buildCaptured, chip, ICON, instanceOf, kitAround, part, rest } from "./capture-fixtures.ts";
import type { FixtureElement, Written } from "./capture-fixtures.ts";
import { compileUtilityRules } from "./utility-rules.ts";

/**
 * An element below the row: its slot, which is also its layer's key, its classes and its children,
 * and whether it is the root of a set of its own that the row shows as an instance part.
 */
export type RowElement = {
  readonly slot: string;
  readonly classes: string;
  readonly children?: readonly RowElement[];
  readonly instance?: true;
  /** What the capture measured of the element, as the side its ratio sets. */
  readonly measured?: MeasuredFacts;
  /**
   * The classes of each icon the element holds as an `<svg>` of its own, at most two: the first
   * before its children, the second after them. Each icon's key is {@link iconKey}'s.
   */
  readonly icons?: readonly string[];
  /** Classes the element carries that win it no declaration, as `space-y-2`, whose rule styles its children. */
  readonly carried?: string;
  /** Declarations a parent's rule puts on the element, as `space-y-2` puts its margins on each child but the last. */
  readonly writtenFromParent?: readonly Written[];
};

/**
 * The key of an element's icon.
 *
 * @param slot - The element's slot.
 * @param place - The icon's place among the element's icons.
 * @returns The key.
 */
export function iconKey(slot: string, place: number): string {
  return `${slot}-icon-${place}`;
}

/** An element's icons, each on its side of the element's children. */
function iconsOf({ slot, icons = [] }: RowElement): readonly IconManifest[] {
  return icons.map((_, place) => ({
    ...ICON,
    key: iconKey(slot, place),
    name: iconKey(slot, place),
    side: place === 0 ? "start" : "end",
  }));
}

/** A row as the build draws it and as Chromium lays it out. */
export type LaidOutRow = {
  /** The top of each layer the keys name below the row's top, and its height, in Chromium. */
  readonly browser: readonly (readonly [number, number] | undefined)[];
  /** The built variant's root. */
  readonly root: BoxSpec;
  /** The built set's coverage. */
  readonly coverage: readonly CoverageRow[];
  /** The built set. */
  readonly componentSet: Omit<ComponentSetSpec, "page">;
};

/**
 * Lay out a row: build it, and lay it out in Chromium.
 *
 * @param row - The row's classes.
 * @param parts - The row's parts.
 * @param measured - What the capture measured of the row.
 * @param keys - The layers whose top and height Chromium gives back.
 * @param icon - The classes of the row's icon, after its parts, or undefined for none.
 */
export type LayOutRow = (
  row: string,
  parts: readonly RowElement[],
  measured: MeasuredFacts,
  keys: readonly string[],
  icon?: string
) => Promise<LaidOutRow>;

/**
 * Open a Chromium page for the suite that calls it, before its tests and closed after them, and lay
 * rows out on it.
 *
 * @returns What lays a row out on the suite's page.
 */
export function rowLayout(): LayOutRow {
  let browser: Browser | undefined;
  let page: Page | undefined;
  beforeAll(async () => {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 400, height: 200 } });
  });
  afterAll(async () => {
    await browser?.close();
  });
  return (row, parts, measured, keys, icon) => {
    if (page === undefined) {
      throw new Error("the suite's page is not open");
    }
    return layOut(page, row, parts, measured, keys, icon);
  };
}

/** The one-cell set an instance element roots, named by its slot. */
function setOf({ slot, children }: RowElement): SetManifest {
  const set = chip({ key: slot, name: `Set ${slot}`, api: { page: slot, parts: [slot] }, slot });
  return children === undefined ? set : { ...set, parts: children.map(partOf) };
}

/** An element's part in the set's manifest. */
function partOf(element: RowElement): PartManifest | InstanceManifest {
  const { slot, children } = element;
  if (element.instance === true) {
    return instanceOf(slot, setOf(element));
  }
  const icons = iconsOf(element);
  const fields = { key: slot, slot, iconsFor: () => icons };
  return part(children === undefined ? fields : { ...fields, parts: children.map(partOf) });
}

/** An element in the fixture's capture. */
function fixtureOf(element: RowElement): FixtureElement {
  const { slot, classes, children = [], measured, icons = [], carried, writtenFromParent } = element;
  const svgs = icons.map((each): FixtureElement => ({ tag: "svg", classes: each }));
  const held = [...svgs.slice(0, 1), ...children.map(fixtureOf), ...svgs.slice(1)];
  let fixture: FixtureElement = { slot, classes };
  if (held.length > 0) {
    fixture = { ...fixture, children: held };
  }
  if (measured !== undefined) {
    fixture = { ...fixture, measured };
  }
  if (carried !== undefined) {
    fixture = { ...fixture, carried };
  }
  if (writtenFromParent !== undefined) {
    fixture = { ...fixture, writtenFromParent };
  }
  return fixture;
}

/** Every class an element and the elements below it name. */
function classesOf({ classes, children = [], icons = [] }: RowElement): readonly string[] {
  return [...classes.split(" "), ...icons.flatMap((each) => each.split(" ")), ...children.flatMap(classesOf)];
}

async function layOut(
  page: Page,
  row: string,
  parts: readonly RowElement[],
  measured: MeasuredFacts,
  keys: readonly string[],
  icon: string | undefined
): Promise<LaidOutRow> {
  const { componentSet, variant, coverage } = await buildCaptured(
    chip({ parts: parts.map(partOf), iconsFor: () => (icon === undefined ? [] : [ICON]) }),
    rest({
      slot: "chip",
      classes: row,
      measured,
      children: [...parts.map(fixtureOf), ...(icon === undefined ? [] : [{ tag: "svg", classes: icon }])],
    }),
    {
      inner: parts
        .filter((element) => element.instance === true)
        .map((element) => ({ manifest: setOf(element), cells: rest(fixtureOf(element)) })),
    }
  );
  if (variant === undefined) {
    throw new Error("the build drew no variant");
  }
  const rules = await compileUtilityRules([
    ...row.split(" "),
    ...parts.flatMap(classesOf),
    ...(icon?.split(" ") ?? []),
  ]);
  const style = (classes: string) =>
    classes
      .split(" ")
      .flatMap((className) => rules.get(className) ?? [])
      .map(({ property, value }) => `${property}:${value}`)
      .join(";");
  const markup = ({
    slot,
    classes,
    children = [],
    icons = [],
    writtenFromParent = [],
  }: RowElement): string => {
    const svgs = icons.map(
      (each, place) => `<svg data-key="${iconKey(slot, place)}" style="${style(each)}"></svg>`
    );
    const held = [...svgs.slice(0, 1), ...children.map(markup), ...svgs.slice(1)];
    const fromParent = writtenFromParent.map(({ property, value }) => `;${property}:${value}`).join("");
    return `<div data-key="${slot}" style="${style(classes)}${fromParent}">${held.join("")}</div>`;
  };
  const svg = icon === undefined ? "" : `<svg data-key="${ICON.key}" style="${style(icon)}"></svg>`;
  await page.setContent(
    `<body style="margin:0"><div id="row" style="${style(row)}">${parts.map(markup).join("")}${svg}</div></body>`
  );
  const laidOut = await page.evaluate((wanted) => {
    const box = document.querySelector("#row");
    if (box === null) {
      throw new Error("the page holds no row");
    }
    const { top } = box.getBoundingClientRect();
    return wanted.map((key) => {
      const layer = box.querySelector(`[data-key="${key}"]`)?.getBoundingClientRect();
      return layer === undefined ? undefined : ([layer.top - top, layer.height] as const);
    });
  }, keys);
  return { browser: laidOut, root: variant.root, coverage, componentSet };
}

/**
 * What the kit check says of a kit that holds the row's set alone: `accepted`, or why it refuses. A
 * row that shows an instance part refuses, since the kit holds no set for the instance.
 *
 * @param row - The row.
 * @returns The check's verdict.
 */
export function kitCheckOf({ componentSet }: LaidOutRow): string {
  const checked = checkKitSpec(kitAround(componentSet), (text) => Buffer.from(text, "base64"));
  return Result.isSuccess(checked) ? "accepted" : checked.failure.message;
}

/**
 * The layer the key names, among a box's layers or inside a frame among them.
 *
 * @param box - The box.
 * @param key - The layer's key.
 * @returns The layer, or undefined where the box holds none by the key.
 */
export function layerOf(box: BoxSpec, key: string): ChildLayerSpec | undefined {
  for (const child of box.children) {
    const found = child.key === key ? child : child.kind === "frame" ? layerOf(child, key) : undefined;
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/**
 * How the layer the key names sizes down.
 *
 * @param root - The row's root.
 * @param key - The layer's key.
 * @returns The kind of its vertical sizing, or undefined where it is no frame.
 */
export function downOf(root: BoxSpec, key: string): string | undefined {
  const layer = layerOf(root, key);
  return layer?.kind === "frame" ? layer.sizing.vertical.kind : undefined;
}

/**
 * Three parts of the given classes, `a`, `b` and `c`.
 *
 * @returns The parts.
 */
export function three(a: string, b: string, c: string): readonly RowElement[] {
  return [
    { slot: "a", classes: a },
    { slot: "b", classes: b },
    { slot: "c", classes: c },
  ];
}

/** The keys of {@link three}'s parts. */
export const THREE = ["a", "b", "c"] as const;

/** The facts of a row whose capture measured room along it for an auto margin. */
export const FREE: MeasuredFacts = { freeAlongMain: true };
