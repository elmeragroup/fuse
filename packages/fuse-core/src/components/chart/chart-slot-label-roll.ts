// The rolling form of SlotLabel's labels, which both renderers draw: each part of a label, such as
// a day or a month, keeps a stack of its consecutive distinct values, so a part that keeps its
// value from one slot to the next stays still while the parts that change roll.

/** Above this many labels the pill prints one label, written at once, as a compact ticker. */
export const ROLLING_LABELS = 60;

/** A run of letters or digits, or a run of anything else, so `30. sep.` rolls `30` and `sep` apart. */
const PART = /[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu;

/**
 * The rolling form of a run of labels. Each part of a label keeps a stack of the part's
 * consecutive distinct values, and `at[label][part]` is the value's place in its stack, so a part
 * that keeps its value from one label to the next keeps its place.
 */
export type Rolling = {
  readonly stacks: readonly (readonly string[])[];
  readonly at: readonly (readonly number[])[];
};

/**
 * The rolling form of a window's labels.
 *
 * @param labels - Each slot's label, in window order.
 * @returns Each part's stack and each label's place in every stack.
 */
export function rollingOf(labels: readonly string[]): Rolling {
  const split = labels.map((label) => label.match(PART) ?? []);
  const count = Math.max(0, ...split.map((parts) => parts.length));
  const stacks = Array.from({ length: count }, (): string[] => []);
  const at = split.map((parts) =>
    stacks.map((stack, part) => {
      const value = parts[part] ?? "";
      if (stack.at(-1) !== value) stack.push(value);
      return stack.length - 1;
    })
  );
  return { stacks, at };
}
