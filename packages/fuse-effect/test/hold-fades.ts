import { onTestFinished, vi } from "vitest";

/**
 * Pauses each animation the rest of the test starts where it begins, so no reading depends on time.
 * One of no length has ended already, and code that finishes the animations could not find it paused.
 */
export const holdFades = (): void => {
  // oxlint-disable-next-line typescript/unbound-method -- the spy calls it back with its element as `this`
  const original = Element.prototype.animate;
  const animate = vi.spyOn(Element.prototype, "animate").mockImplementation(function (
    this: Element,
    ...args: Parameters<Element["animate"]>
  ) {
    const animation = original.apply(this, args);
    if (Number(animation.effect?.getComputedTiming().endTime) > 0) animation.pause();
    return animation;
  });
  onTestFinished(() => {
    animate.mockRestore();
  });
};
