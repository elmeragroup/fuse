import { createTV } from "tailwind-variants/lite";

import { twMerge } from "./tw-merge";

/**
 * Creates Fuse recipes with the tailwind-merge instance `cn` uses, so a recipe merges a consumer's
 * `rounded-*` class over `rounded-inner` as `cn` does. Every recipe in the package imports it in
 * place of tailwind-variants' default `tv`. It comes from the lite tailwind-variants, which bundles
 * no merge engine of its own.
 */
export const tv = createTV({ twMerge });
