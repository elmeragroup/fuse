import { extendTailwindMerge } from "tailwind-merge";

import { twMergeConfig } from "./tw-merge-config";

/**
 * The one tailwind-merge instance in the package, built from `twMergeConfig`. `cn` merges with
 * it, and `tv` passes it to tailwind-variants, so a recipe and a `className` merge resolve
 * conflicts alike. It imports no tailwind-variants, so an entry that uses only `cn` loads none.
 */
export const twMerge = extendTailwindMerge(twMergeConfig);
