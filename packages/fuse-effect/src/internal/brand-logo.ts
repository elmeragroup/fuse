import type * as Html from "effect/ui/html/Html";

import {
  BRAND_LOGOS,
  BRAND_MARK_CLAMP_CLASS,
  BRAND_MARK_SPAN_CLASS,
} from "@elmeragroup/fuse-core/icons/brand-logos";
import { BRANDS } from "@elmeragroup/fuse-core/theme/theme-input";
import type { BrandCode } from "@elmeragroup/fuse-core/theme/theme-input";

import { logo } from "./logo";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

/** What {@link BrandLogo} takes: the brand, the logo's form, its name, and the caller's `<span>`. */
export type BrandLogoOptions<Msg, R = never> = {
  /** The brand whose logo to draw. */
  readonly brand: BrandCode;
  /** `"full"` draws the whole logo, and `"mark"` the symbol alone. `"full"` when left out. */
  readonly variant?: "full" | "mark" | undefined;
  /** The accessible name. The brand's display name when left out; the span's own `aria-label` wins. */
  readonly title?: string | undefined;
  /** The `<span>` the logo sits in. `h.span` when left out. */
  readonly element?: TagBuilder<Msg, R, "span"> | undefined;
};

/** Each brand's logo function, drawn from core's brand record. */
const LOGOS = Object.fromEntries(
  Object.entries(BRAND_LOGOS).map(([brand, record]) => [brand, record === null ? null : logo(record.art)])
);

/**
 * A brand's logo in a span named as an image, as React Fuse's `BrandLogo` draws it. A brand without
 * artwork shows its display name. A drawn mark's `<svg>` is clamped to its span in both directions,
 * so a caller who sizes the span sizes the artwork.
 *
 * @param h - The consumer's view helper.
 * @param options - The brand, the form, the name and the span.
 * @returns The span.
 */
export function BrandLogo<Msg, R = never>(h: Html.H<Msg>, options: BrandLogoOptions<Msg, R>) {
  const { brand, variant = "full", title } = options;
  const element: TagBuilder<Msg, R, "span"> = options.element ?? h.span;
  const displayName = BRANDS[brand].displayName;
  const record = BRAND_LOGOS[brand];
  const drawn = LOGOS[brand] ?? null;
  const drawsMark = record !== null && variant === "mark";
  const inner = drawsMark ? h.svg.class(BRAND_MARK_CLAMP_CLASS).attrs(record.markSize ?? {}) : h.svg;
  return styled(
    element.forward((node) =>
      node.attrs({
        "aria-label": title ?? displayName,
        ...node.elementAttrs,
        "data-variant": variant,
        role: "img",
      })
    ),
    drawsMark ? BRAND_MARK_SPAN_CLASS : ""
  ).children(
    // The span's key is the drawing's, so two logos of one brand in a view stay apart when keyed.
    drawn === null ? displayName : drawn(h, { variant, element: inner, key: element.elementKey })
  );
}
