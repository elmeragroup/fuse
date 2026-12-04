/** The weights of a Phosphor glyph Fuse draws: `bold` by default, `regular` thinner, `fill` for a selected state. */
export type PhosphorWeight = "regular" | "bold" | "fill";

/**
 * One Phosphor glyph's path data in each weight Fuse draws, in Phosphor's order: an `<svg>` on
 * {@link PHOSPHOR_VIEW_BOX} draws one `<path d>` per entry.
 */
export type PhosphorGlyph = { readonly [Weight in PhosphorWeight]: readonly string[] };

/** The view box every Phosphor glyph is drawn on. */
export const PHOSPHOR_VIEW_BOX = "0 0 256 256";
