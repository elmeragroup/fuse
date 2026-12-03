import { clsx } from "clsx";
import type { ClassValue } from "clsx";

import { twMerge } from "./tw-merge";

/**
 * Joins class values with clsx and merges them with Fuse's tailwind-merge instance, so a later class
 * replaces an earlier one in the same conflict group.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
