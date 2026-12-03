import { twMerge } from "tailwind-merge";
import { createTV } from "tailwind-variants/lite";

/** A `tv` that merges classes as Fuse's does, so a later `leading-*` drops an earlier one. */
export const tv = createTV({ twMerge });
