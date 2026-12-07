/**
 * What row F compares on each part: its tag, its `data-slot`, its `data-*` attributes, its role and
 * its ARIA attributes. An attribute the vocabulary lists in `idReferences` is compared by what its
 * ids name, since the two renderers generate different ids, and every other attribute by its text.
 * An element under the described roots is named by its `data-slot` and its place among the elements
 * of that slot, such as `tabs-content #2`, and one without a `data-slot` by its nearest part, its tag
 * and its place among that part's elements of that tag that have an id, such as
 * `calendar-month-heading #2 > span`, or `fixture > span` under no part. An element elsewhere in the
 * document is named by its `data-slot` or tag and marked as outside the fixture.
 *
 * Row F gates only on what Fuse owns: each `data-slot` element's presence, tag, role, ARIA, and the
 * `data-*` attributes in the vocabulary's `gatedData`. Base UI's and the kit's own markers, and the elements without
 * a `data-slot` inside a part, go to the record ungated, so an update that keeps the behavior passes.
 */

/** An element under the described roots, as an id reference names it. */
type InsideTarget = {
  readonly _tag: "Inside";
  /**
   * The nearest part of an element without a `data-slot`, or nothing for one that has a `data-slot`
   * or sits under no part.
   */
  readonly owner: InsideTarget | undefined;
  /** Its `data-slot`, or its tag when it has none. */
  readonly name: string;
  /** Whether `name` is a `data-slot`. */
  readonly slotted: boolean;
  /**
   * Its place, from 1, among the elements of its series: the same owner, name and kind. An element
   * without a `data-slot` counts only among those with an id, the only ones a reference can name.
   */
  readonly place: number;
  /** How many elements its series holds on its side. */
  readonly of: number;
};

/** What an id reference names: an element under the roots, one elsewhere in the document, or none. */
export type Target =
  | InsideTarget
  | { readonly _tag: "Outside"; readonly name: string }
  | { readonly _tag: "Missing" };

/** An attribute's value as row F compares it: its text, or what each of its ids names. */
export type AttributeValue =
  | { readonly _tag: "Text"; readonly text: string }
  | { readonly _tag: "Targets"; readonly targets: ReadonlyArray<Target> };

/** One part as row F compares it: its key, its tag and the attributes it compares. */
export type PartDescription = {
  readonly key: string;
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, AttributeValue>;
};

/** The attributes row F reads on each part, and which of them it gates on. */
export type Vocabulary = {
  /**
   * The attributes that name elements by id, or carry a generated key that no element has as its
   * id, compared by what they name so the mounts' generated ids drop out.
   */
  readonly idReferences: ReadonlySet<string>;
  /** The `data-*` attributes Fuse writes on its parts, or that its classes select, which row F gates on. */
  readonly gatedData: ReadonlySet<string>;
};

/**
 * What every component shares: the ARIA and `for` id references, and the attributes Fuse writes on
 * its parts and the generic state attributes its classes select. A component's own markers and
 * state attributes come from its parity case module, as `idReferences` and `gatedData`.
 */
export const BASE_VOCABULARY: Vocabulary = {
  idReferences: new Set([
    "aria-labelledby",
    "aria-describedby",
    "aria-controls",
    "aria-owns",
    "aria-activedescendant",
    "for",
  ]),
  gatedData: new Set([
    "data-slot",
    "data-size",
    "data-skeleton-part",
    "data-orientation",
    "data-field-heading",
    "data-side",
    "data-checked",
    "data-unchecked",
    "data-disabled",
    "data-invalid",
    "data-panel-open",
    "data-starting-style",
    "data-ending-style",
    "data-variant",
    "data-inset",
    "data-highlighted",
    "data-popup-open",
    "data-active",
  ]),
};

const gatedAttribute = (name: string, gatedData: ReadonlySet<string>): boolean =>
  name === "role" || name.startsWith("aria-") || gatedData.has(name);

/** One difference between React Fuse's parts and Fuse's for Effect UI, and whether row F gates on it. */
export type PartDifference = {
  readonly line: string;
  readonly gated: boolean;
};

const compared = (name: string): boolean =>
  name === "role" || name.startsWith("aria-") || name.startsWith("data-") || name === "for";

/** A target's series, without its place: what two targets share when only their place tells them apart. */
const seriesOf = (target: Pick<InsideTarget, "owner" | "name" | "slotted">): string =>
  JSON.stringify([target.owner === undefined ? null : identityOf(target.owner), target.name, target.slotted]);

/** A target as the comparison tells it apart: everything but how many its series holds. */
function identityOf(target: Target): string {
  switch (target._tag) {
    case "Inside":
      return `${seriesOf(target)}#${String(target.place)}`;
    case "Outside":
      return `outside ${target.name}`;
    case "Missing":
      return "missing";
  }
}

/** The text an attribute's value compares by. */
const comparable = (value: AttributeValue): string =>
  value._tag === "Text" ? `text ${value.text}` : JSON.stringify(value.targets.map(identityOf));

/** The target an id names, from the elements under the roots, named by `inside`. */
function targetOf(id: string, document: Document, inside: ReadonlyMap<Element, InsideTarget>): Target {
  const element = document.getElementById(id);
  if (element === null) return { _tag: "Missing" };
  return (
    inside.get(element) ?? { _tag: "Outside", name: element.getAttribute("data-slot") ?? element.localName }
  );
}

function describe(
  element: Element,
  key: string,
  idReferences: ReadonlySet<string>,
  inside: ReadonlyMap<Element, InsideTarget>
): PartDescription {
  const attributes = new Map<string, AttributeValue>();
  const document = element.ownerDocument;
  for (const { name, value } of element.attributes) {
    if (!compared(name)) continue;
    attributes.set(
      name,
      idReferences.has(name)
        ? {
            _tag: "Targets",
            targets: value
              .split(/\s+/)
              .filter((token) => token !== "")
              .map((id) => targetOf(id, document, inside)),
          }
        : { _tag: "Text", text: value }
    );
  }
  return { key, tag: element.localName, attributes };
}

/**
 * Describes every part under `roots`: each element with a `data-slot`, and each element without one
 * inside a part, keyed by its nearest part, such as `switch > input`.
 *
 * @param roots - The elements whose subtrees hold the component, such as its container and its portal.
 * @param slots - The `data-slot` values that belong to the component.
 * @param vocabulary - The attributes to read, `BASE_VOCABULARY` when left out.
 * @returns The descriptions in document order.
 */
export function describeParts(
  roots: ReadonlyArray<Element>,
  slots: ReadonlySet<string>,
  vocabulary: Vocabulary = BASE_VOCABULARY
): Array<PartDescription> {
  const found: Array<{ readonly element: Element; readonly key: string }> = [];
  const named: Array<{ readonly element: Element; readonly target: InsideTarget }> = [];
  const places = new Map<string, number>();
  const seen = new Set<Element>();
  const placed = (series: Omit<InsideTarget, "place" | "of">): InsideTarget => {
    const place = (places.get(seriesOf(series)) ?? 0) + 1;
    places.set(seriesOf(series), place);
    // Each series' count is filled in once every root is visited.
    return { ...series, place, of: 0 };
  };
  const visit = (element: Element, owner: string | null, ownerTarget: InsideTarget | undefined): void => {
    if (seen.has(element)) return;
    seen.add(element);
    const slot = element.getAttribute("data-slot");
    const part = slot !== null && slots.has(slot) ? slot : null;
    if (part !== null) found.push({ element, key: part });
    else if (owner !== null) found.push({ element, key: `${owner} > ${element.localName}` });
    const series = {
      _tag: "Inside" as const,
      owner: slot === null ? ownerTarget : undefined,
      name: slot ?? element.localName,
      slotted: slot !== null,
    };
    // An element without a slot or an id cannot be named, so it takes no place from one that can.
    const target = slot === null && element.id === "" ? undefined : placed(series);
    if (target !== undefined) named.push({ element, target });
    // A part's elements name it as their owner.
    for (const child of element.children) visit(child, part ?? owner, part === null ? ownerTarget : target);
  };
  for (const root of roots) visit(root, null, undefined);
  const inside = new Map<Element, InsideTarget>();
  const counted = (target: InsideTarget): InsideTarget => ({
    ...target,
    owner: target.owner === undefined ? undefined : counted(target.owner),
    of: places.get(seriesOf(target)) ?? 0,
  });
  for (const { element, target } of named) inside.set(element, counted(target));
  return found.map(({ element, key }) => describe(element, key, vocabulary.idReferences, inside));
}

function group(parts: ReadonlyArray<PartDescription>): Map<string, Array<PartDescription>> {
  const out = new Map<string, Array<PartDescription>>();
  for (const part of parts) out.set(part.key, [...(out.get(part.key) ?? []), part]);
  return out;
}

/**
 * The differences between React Fuse's parts and Fuse's for Effect UI, one line each, such as
 * `switch: tag span (React) / button (Effect)` or `switch: data-unchecked only in React`. A part that
 * shares its key with others is numbered by its place among them in document order, such as
 * `dropdown-menu-item #2`.
 *
 * @param react - React Fuse's parts.
 * @param effect - Fuse's parts for Effect UI.
 * @param vocabulary - The attributes to gate on, `BASE_VOCABULARY` when left out.
 * @returns The differences, sorted by line, each marked gated when Fuse owns what differs.
 */
export function partDifferences(
  react: ReadonlyArray<PartDescription>,
  effect: ReadonlyArray<PartDescription>,
  vocabulary: Vocabulary = BASE_VOCABULARY
): Array<PartDifference> {
  const found = new Map<string, boolean>();
  const add = (line: string, gated: boolean): void => {
    found.set(line, gated);
  };
  const left = group(react);
  const right = group(effect);
  const repeatedKey = (key: string): boolean =>
    Math.max(left.get(key)?.length ?? 0, right.get(key)?.length ?? 0) > 1;
  // How many elements each named series holds, on the side that holds more, so a target is
  // numbered when either side has more than one, as a part itself is below.
  const sizes = new Map<string, number>();
  const count = (target: Target): void => {
    if (target._tag !== "Inside") return;
    const series = seriesOf(target);
    sizes.set(series, Math.max(sizes.get(series) ?? 0, target.of));
    if (target.owner !== undefined) count(target.owner);
  };
  for (const part of [...react, ...effect])
    for (const value of part.attributes.values())
      if (value._tag === "Targets") for (const target of value.targets) count(target);
  const named = (target: InsideTarget): string => {
    const name = target.slotted
      ? target.name
      : `${target.owner === undefined ? "fixture" : named(target.owner)} > ${target.name}`;
    const series = seriesOf(target);
    const repeated =
      (sizes.get(series) ?? 0) > 1 ||
      (target.slotted && target.owner === undefined && repeatedKey(target.name));
    return repeated ? `${name} #${String(target.place)}` : name;
  };
  const shownTarget = (target: Target): string => {
    switch (target._tag) {
      case "Inside":
        return `→${named(target)}`;
      case "Outside":
        return `→${target.name} (outside the fixture)`;
      case "Missing":
        return "→?";
    }
  };
  const shown = (value: AttributeValue): string =>
    value._tag === "Text" ? value.text : value.targets.map(shownTarget).join(" ");
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    // A key such as `switch > input` names an element without a slot, which Fuse does not own.
    const slotted = !key.includes(" > ");
    const ours = left.get(key) ?? [];
    const theirs = right.get(key) ?? [];
    if (ours.length !== theirs.length)
      add(`${key}: ${ours.length} in React, ${theirs.length} in Effect`, slotted);
    // Two parts under one key, such as two triggers, are told apart by their place among them, so
    // a difference on one cannot fold into the same line from the other.
    const repeated = repeatedKey(key);
    for (let index = 0; index < Math.min(ours.length, theirs.length); index += 1) {
      const a = ours[index];
      const b = theirs[index];
      if (a === undefined || b === undefined) continue;
      const part = repeated ? `${key} #${String(index + 1)}` : key;
      if (a.tag !== b.tag) add(`${part}: tag ${a.tag} (React) / ${b.tag} (Effect)`, slotted);
      for (const name of new Set([...a.attributes.keys(), ...b.attributes.keys()])) {
        const x = a.attributes.get(name);
        const y = b.attributes.get(name);
        const gated = slotted && gatedAttribute(name, vocabulary.gatedData);
        if (x === undefined) {
          if (y !== undefined) add(`${part}: ${name}="${shown(y)}" only in Effect`, gated);
        } else if (y === undefined) add(`${part}: ${name}="${shown(x)}" only in React`, gated);
        else if (comparable(x) !== comparable(y))
          add(`${part}: ${name}="${shown(x)}" (React) / "${shown(y)}" (Effect)`, gated);
      }
    }
  }
  return [...found]
    .map(([line, gated]) => ({ line, gated }))
    .sort((a, b) => (a.line < b.line ? -1 : a.line > b.line ? 1 : 0));
}
