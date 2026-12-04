"use client";

import { useLayoutEffect, useRef } from "react";

import { glideTourPopup } from "@elmeragroup/fuse-core/dom/tour/tour-glide";

/**
 * Glides the popup from the last step's place to the next one, through core's `glideTourPopup`,
 * when the step changes while the popup stays open.
 *
 * @param popup - The popup element, or `null` before it mounts.
 * @param stepKey - The shown step's key, which changes with the step.
 * @param reducedMotion - Whether the user asks for reduced motion, which turns the glide off.
 */
export function useTourGlide(popup: HTMLElement | null, stepKey: string, reducedMotion: boolean): void {
  const seen = useRef<{ readonly popup: HTMLElement | null; readonly key: string }>({ popup: null, key: "" });

  useLayoutEffect(() => {
    const previous = seen.current;
    seen.current = { popup, key: stepKey };
    const positioner = popup?.parentElement ?? null;
    // A new popup element is an opening, not a step change, and an ending clears the key.
    if (
      popup === null ||
      positioner === null ||
      previous.popup !== popup ||
      previous.key === stepKey ||
      stepKey === "" ||
      reducedMotion
    ) {
      return;
    }
    return glideTourPopup(popup);
  }, [popup, stepKey, reducedMotion]);
}
