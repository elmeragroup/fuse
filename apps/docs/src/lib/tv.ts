import { twMerge } from "tailwind-merge";
import { createCN, createTV } from "tailwind-variants/lite";

/**
 * Creates docs recipes with tailwind-merge's default `twMerge`. It is the lite tailwind-variants,
 * which bundles no merge engine. The docs app imports it in place of the package root's `tv`, which
 * ships tailwind-variants' own merge engine beside the tailwind-merge that Fuse loads.
 */
export const tv = createTV({ twMerge });

/** The docs app's `cn`, which joins class values and merges them with tailwind-merge's default `twMerge`. */
export const cn = createCN({ twMerge });
