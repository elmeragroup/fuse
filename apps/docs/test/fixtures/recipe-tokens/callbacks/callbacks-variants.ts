import { tv } from "tailwind-variants/lite";

import { callbackHeight } from "../styles/callback-height";

type FlagState = { readonly on: boolean };

function byFlag<T>(map: (flag: "open" | "pressed") => T) {
  return { open: map("open"), pressed: map("pressed") };
}

/** Attribute writers that need a state argument, beside the recipe below. */
export const FLAG_ATTRIBUTES = byFlag(
  (flag) => (state: FlagState) => (state.on ? { [`data-${flag}`]: "" } : null)
);

/** The recipe whose tokens the component lists. */
export const callbackVariants = tv({ base: callbackHeight.height });
