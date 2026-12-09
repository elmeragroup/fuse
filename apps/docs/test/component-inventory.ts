import inventoryJson from "./fixtures/component-inventory.json";

/** One reviewed component page. */
type InventoryEntry = {
  /** The name the SideNav and the page heading show. */
  readonly title: string;
  /**
   * Exactly the `.tsx` files in the page's demos directory. Generation fails unless the page
   * renders every one.
   */
  readonly demos: readonly string[];
  /** Whether the component was reviewed with a Guidelines page at `/components/<slug>/guidelines`. */
  readonly guidelines: boolean;
};

/**
 * The hand-reviewed component inventory, keyed by slug in the order the generator globs
 * pages. Tests compare generated output against it, so nothing here is generated.
 */
export const COMPONENT_INVENTORY: ReadonlyMap<string, InventoryEntry> = new Map(
  Object.entries(inventoryJson).map(([slug, entry]) => [
    slug,
    { title: entry.title, demos: entry.demos, guidelines: "guidelines" in entry && entry.guidelines },
  ])
);

/** The reviewed components with a Guidelines page, in inventory order. */
export const GUIDELINES_INVENTORY: readonly string[] = [...COMPONENT_INVENTORY]
  .filter(([, entry]) => entry.guidelines)
  .map(([slug]) => slug);

/**
 * The chart pages that repeat `chart` whole, as aliases of `Chart`, from CONTRACT.md section 3.
 * They render one sentence in place of an API reference and have no `api.json`.
 */
export const ALIAS_PAGES: ReadonlySet<string> = new Set(["area-chart", "bar-chart", "line-chart"]);
