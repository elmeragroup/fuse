// The keys that walk a chart's points or readings one at a time, which the scatter and the live line
// surfaces share. It imports neither chart's model, so a chart that walks pulls in only its own.

/** A key step through a walk. */
export type WalkStep = "next" | "previous" | "first" | "last";

/**
 * The step a key makes through a walk. Arrow directions are physical, so the axis runs left to right
 * under RTL too.
 *
 * @param key - The `KeyboardEvent.key`.
 * @returns The step, or undefined for a key that steps nowhere.
 */
export function walkStepOf(key: string): WalkStep | undefined {
  switch (key) {
    case "ArrowRight":
      return "next";
    case "ArrowLeft":
      return "previous";
    case "Home":
      return "first";
    case "End":
      return "last";
    default:
      return undefined;
  }
}
