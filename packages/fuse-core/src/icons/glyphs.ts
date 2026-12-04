/**
 * The path data of the glyphs a renderer draws without an icon package. Each is Phosphor's bold
 * weight, the weight Fuse's icon adapter defaults to, on Phosphor's view box. Fuse draws these
 * glyphs through its Phosphor adapters; a renderer without React draws an `<svg>` with
 * {@link GLYPH_VIEW_BOX} and one `<path>` of this data.
 */

/** The view box every glyph's path data is drawn on. */
export const GLYPH_VIEW_BOX = "0 0 256 256";

/** The bold `CaretDown`, the indicator an Accordion trigger draws after its label. */
export const caretDownGlyph =
  "M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z";

/** The bold `X`, the cross an overlay's close button draws. */
export const xGlyph =
  "M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z";
