/** The density roles, in the order CONTEXT.md defines them. */
export const DENSITY_ROLES = [
  "control",
  "row",
  "surface",
  "label",
  "body",
  "heading",
  "layout",
  "fixed",
] as const;

/** The metrics a part reads, or `layout` and `fixed` for a part that reads none. */
export type DensityRole = (typeof DENSITY_ROLES)[number];

/**
 * One component's share of `PART_DENSITY`, which `density-roles/<component>.ts` exports as
 * `density`. `generate:density-roles` writes every module's parts into `density-roles.ts`, in
 * ascending `order` and then by file name, each module's keys in their own order. Order decides
 * which override key matches first and how the docs list the parts, so a new component takes an
 * unused `order` where its parts belong.
 */
export type DensityRoleModule = {
  /** Where this module's parts sit in `PART_DENSITY`. */
  readonly order: number;
  /** Each part's role, keyed by `data-slot` or by an override key. */
  readonly parts: Readonly<Record<string, DensityRole>>;
};
