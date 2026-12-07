/**
 * The resize input of one drawn DataTable, which every resize handle in the table shares. A handle's
 * message reaches the State a render later, so the owner orders the handles' input by the widths it
 * changes:
 *
 * - A pointer drag holds its widths from its press to its end. Other input on them is ignored, as
 *   React Fuse's handle ignores it during a drag.
 * - A drag's end that moved, a key's commit and a reset hold their widths until the render they
 *   cause. Other input on them waits for that render, so it starts from the widths the State holds
 *   then, as each of React Fuse's inputs renders before the next. A weighted drag's preview stays
 *   until then, and no other drag of the table measures it or loses its own preview to its cleanup.
 *
 * Input on a pixel table changes only its own column, so handles of other columns resize at the same
 * time. Input on a weighted table changes every shown column, and so does a reset that gives its
 * column back a weight. A render may turn a weighted table into a pixel table or back, so input that
 * waits names its widths again each time the owner checks it.
 */

/** The widths an input changes: one column's, by id, or every shown column's, `null`. */
export type ResizeScope = string | null;

/**
 * What holds a scope: a pointer drag until it ends, then the render its end or a commit causes.
 * `stage` moves from `"drag"` to `"render"` once.
 */
export type ResizeClaim = { readonly scope: ResizeScope; stage: "drag" | "render" };

/** Input that waits for its scope, which it reads from the table's latest render. */
type Wait = { readonly scope: () => ResizeScope; readonly run: () => void; readonly drop: () => void };

/** Whether two inputs change a width in common. */
const overlaps = (left: ResizeScope, right: ResizeScope): boolean =>
  left === null || right === null || left === right;

/**
 * The input of one drawn table.
 *
 * @template Reading - What the table's last render gave its handles, such as its layout and saved
 * widths, which input that waited reads in place of a handle's own props.
 */
export type ResizeOwner<Reading> = {
  /** The table as its last render gave it to any of its handles. */
  readonly reading: () => Reading;
  /** Records what a render gave a handle. Every handle of a table gets the same from one render. */
  readonly read: (reading: Reading) => void;
  /** What holds `scope`: a drag, else a render, else nothing. */
  readonly heldBy: (scope: ResizeScope) => ResizeClaim["stage"] | undefined;
  /** Holds `scope` at `stage` until `release`. */
  readonly claim: (scope: ResizeScope, stage: ResizeClaim["stage"]) => ResizeClaim;
  /** Frees a claim's scope, and runs the input that waited for it, in order. */
  readonly release: (claim: ResizeClaim) => void;
  /**
   * Runs `run` once no render holds the scope `scope` reads, or `drop` when a drag holds it by then.
   * The owner reads `scope` each time it checks the wait, from the table's latest render.
   *
   * @returns A function that ends the wait, calling neither.
   */
  readonly whenFree: (scope: () => ResizeScope, run: () => void, drop: () => void) => () => void;
};

/**
 * A table's input owner, which no claim holds yet.
 *
 * @template Reading - What a render gives the table's handles.
 * @param first - What the first render gave the handle that made the owner.
 * @returns The owner.
 */
export const makeResizeOwner = <Reading>(first: Reading): ResizeOwner<Reading> => {
  let reading = first;
  const claims = new Set<ResizeClaim>();
  const waits: Array<Wait> = [];
  let draining = false;

  const heldBy = (scope: ResizeScope): ResizeClaim["stage"] | undefined => {
    let held: ResizeClaim["stage"] | undefined;
    for (const claim of claims) {
      if (!overlaps(claim.scope, scope)) continue;
      if (claim.stage === "drag") return "drag";
      held = "render";
    }
    return held;
  };

  /**
   * Runs or drops each wait that no render holds, oldest first. A wait that runs may claim a scope,
   * so the scan starts again after it, and a wait that a later render holds keeps its place.
   */
  const drain = (): void => {
    if (draining) return;
    draining = true;
    try {
      let index = 0;
      while (index < waits.length) {
        const wait = waits[index];
        const held = wait === undefined ? "render" : heldBy(wait.scope());
        if (wait === undefined || held === "render") {
          index += 1;
          continue;
        }
        waits.splice(index, 1);
        if (held === "drag") wait.drop();
        else wait.run();
        index = 0;
      }
    } finally {
      draining = false;
    }
  };

  return {
    reading: () => reading,
    read: (next) => {
      reading = next;
    },
    heldBy,
    claim: (scope, stage) => {
      const claim: ResizeClaim = { scope, stage };
      claims.add(claim);
      return claim;
    },
    release: (claim) => {
      if (claims.delete(claim)) drain();
    },
    whenFree: (scope, run, drop) => {
      const wait: Wait = { scope, run, drop };
      waits.push(wait);
      return () => {
        const index = waits.indexOf(wait);
        if (index !== -1) waits.splice(index, 1);
      };
    },
  };
};
