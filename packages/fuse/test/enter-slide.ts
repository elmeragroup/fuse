// React-free, so the Effect UI suites can read a popup's enter slide too.

import { vi } from "vitest";

/**
 * Runs `open` and returns the horizontal offset, in pixels, that the `translate` transition of the
 * first element `matches` accepts starts from as it enters: negative when the element slides in
 * from the left, positive from the right. It reads the transition's first keyframe when the
 * transition starts, so a transition that ends before a poll still counts.
 *
 * @template Opened - What `open` resolves to, which this ignores.
 */
export async function enterSlideX<Opened>(
  matches: (element: Element) => boolean,
  open: () => Promise<Opened>
): Promise<number> {
  let start: string | undefined;
  const record = (event: TransitionEvent) => {
    const { target } = event;
    if (start !== undefined || event.propertyName !== "translate") return;
    if (!(target instanceof Element) || !matches(target)) return;
    const transition = target
      .getAnimations()
      .find(
        (animation) => animation instanceof CSSTransition && animation.transitionProperty === "translate"
      );
    const effect = transition?.effect;
    if (effect instanceof KeyframeEffect) start = String(effect.getKeyframes()[0]?.translate);
  };
  document.addEventListener("transitionrun", record, { capture: true });
  try {
    await open();
    await vi.waitFor(() => {
      if (start === undefined) throw new Error("expected the element to start a translate transition");
    });
  } finally {
    document.removeEventListener("transitionrun", record, { capture: true });
  }
  const x = Number.parseFloat(start ?? "");
  if (Number.isNaN(x)) throw new Error(`expected a length to start the slide from, got ${start}`);
  return x;
}
