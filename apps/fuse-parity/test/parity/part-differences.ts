/**
 * What row F compares on each part: its tag, its `data-slot`, its `data-*` attributes, its role and
 * its ARIA attributes. An attribute that names an element by id is compared by what it names, the
 * `data-slot` or tag of that element, since the two renderers generate different ids.
 *
 * Row F gates only on what Fuse owns: each `data-slot` element's presence, tag, role, ARIA, and the
 * `data-*` attributes in `GATED_DATA`. Base UI's and the kit's own markers, and the elements without
 * a `data-slot` inside a part, go to the record ungated, so an update that keeps the behavior passes.
 */
type PartDescription = {
  readonly key: string;
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, string>;
};

const ID_REFERENCES = new Set([
  "aria-labelledby",
  "aria-describedby",
  "aria-controls",
  "aria-owns",
  "aria-activedescendant",
  "for",
  // The kit's markers that pair a dialog's trigger, portal and backdrop with its popup. While the
  // dialog is closed the popup is absent, and the raw id would carry the mount's generated key.
  "data-dialog-trigger",
  "data-dialog-portal",
  "data-dialog-backdrop",
  // The kit's marker that pairs a tooltip's trigger with its tooltip: a generated key that no element
  // carries as its id, which would otherwise print the mount's key.
  "data-tooltip-trigger",
  // Base UI's marker on a menu popup that names its root menu's generated id, which would otherwise
  // print a different id each run.
  "data-rootownerid",
  // The kit's marker that pairs a menu trigger with its popup.
  "data-menu-trigger",
  // The kit's markers that pair a drawer's popup and backdrop: a generated key that no element
  // carries as its id, which would otherwise print the mount's key.
  "data-drawer-popup",
  "data-drawer-backdrop",
  // The kit's markers that scope a navigation menu's root and the triggers and links of its list: a
  // generated key that no element carries as its id, which would otherwise print the mount's key.
  "data-navigation-menu",
  "data-navigation-item",
  // Fuse's inline navigation menu's markers that scope its list's triggers and links and its
  // viewport to one menu, the same kind of generated key.
  "data-navigation-inline-item",
  "data-navigation-inline-viewport",
  // The kit's marker that ties a toast to its provider's viewport: a generated key that no element
  // carries as its id, which would otherwise print the mount's key.
  "data-toast-root",
]);

/**
 * The `data-*` attributes Fuse writes on its parts, and the state attributes that the classes on
 * the switch, accordion, dialog, menu, navigation menu, toast and field parts select, `group-data-[panel-open]` on the
 * trigger's caret included.
 */
const GATED_DATA = new Set([
  "data-slot",
  "data-size",
  "data-skeleton-part",
  "data-orientation",
  "data-field-heading",
  "data-dialog-action-type",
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
  // Toast's: the status and placement Fuse writes, and the stack's state the root and content
  // recipes select.
  "data-status",
  "data-placement",
  "data-expanded",
  "data-behind",
  "data-limited",
  "data-swipe-direction",
]);

const gatedAttribute = (name: string): boolean =>
  name === "role" || name.startsWith("aria-") || GATED_DATA.has(name);

/** One difference between React Fuse's parts and Fuse's for Effect UI, and whether row F gates on it. */
export type PartDifference = {
  readonly line: string;
  readonly gated: boolean;
};

const compared = (name: string): boolean =>
  name === "role" || name.startsWith("aria-") || name.startsWith("data-") || name === "for";

function nameOf(element: Element): string {
  return element.getAttribute("data-slot") ?? element.localName;
}

function resolveIds(value: string, root: Document): string {
  return value
    .split(/\s+/)
    .filter((token) => token !== "")
    .map((token) => {
      const target = root.getElementById(token);
      return target === null ? "→?" : `→${nameOf(target)}`;
    })
    .join(" ");
}

function describe(element: Element, key: string): PartDescription {
  const attributes = new Map<string, string>();
  for (const { name, value } of element.attributes) {
    if (!compared(name)) continue;
    const byId = element.ownerDocument.getElementById(value);
    attributes.set(
      name,
      ID_REFERENCES.has(name)
        ? resolveIds(value, element.ownerDocument)
        : byId === null
          ? value
          : `→${nameOf(byId)}`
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
 * @returns The descriptions in document order.
 */
export function describeParts(
  roots: ReadonlyArray<Element>,
  slots: ReadonlySet<string>
): Array<PartDescription> {
  const out: Array<PartDescription> = [];
  const seen = new Set<Element>();
  const visit = (element: Element, owner: string | null): void => {
    if (seen.has(element)) return;
    seen.add(element);
    const slot = element.getAttribute("data-slot");
    const part = slot !== null && slots.has(slot) ? slot : null;
    if (part !== null) out.push(describe(element, part));
    else if (owner !== null) out.push(describe(element, `${owner} > ${element.localName}`));
    for (const child of element.children) visit(child, part ?? owner);
  };
  for (const root of roots) visit(root, null);
  return out;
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
 * @returns The differences, sorted by line, each marked gated when Fuse owns what differs.
 */
export function partDifferences(
  react: ReadonlyArray<PartDescription>,
  effect: ReadonlyArray<PartDescription>
): Array<PartDifference> {
  const found = new Map<string, boolean>();
  const add = (line: string, gated: boolean): void => {
    found.set(line, gated);
  };
  const left = group(react);
  const right = group(effect);
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    // A key such as `switch > input` names an element without a slot, which Fuse does not own.
    const slotted = !key.includes(" > ");
    const ours = left.get(key) ?? [];
    const theirs = right.get(key) ?? [];
    if (ours.length !== theirs.length)
      add(`${key}: ${ours.length} in React, ${theirs.length} in Effect`, slotted);
    // Two parts under one key, such as two triggers, are told apart by their place among them, so
    // a difference on one cannot fold into the same line from the other.
    const repeated = Math.max(ours.length, theirs.length) > 1;
    for (let index = 0; index < Math.min(ours.length, theirs.length); index += 1) {
      const a = ours[index];
      const b = theirs[index];
      if (a === undefined || b === undefined) continue;
      const part = repeated ? `${key} #${String(index + 1)}` : key;
      if (a.tag !== b.tag) add(`${part}: tag ${a.tag} (React) / ${b.tag} (Effect)`, slotted);
      for (const name of new Set([...a.attributes.keys(), ...b.attributes.keys()])) {
        const x = a.attributes.get(name);
        const y = b.attributes.get(name);
        if (x === y) continue;
        const gated = slotted && gatedAttribute(name);
        if (y === undefined) add(`${part}: ${name}="${x}" only in React`, gated);
        else if (x === undefined) add(`${part}: ${name}="${y}" only in Effect`, gated);
        else add(`${part}: ${name}="${x}" (React) / "${y}" (Effect)`, gated);
      }
    }
  }
  return [...found]
    .map(([line, gated]) => ({ line, gated }))
    .sort((a, b) => (a.line < b.line ? -1 : a.line > b.line ? 1 : 0));
}
