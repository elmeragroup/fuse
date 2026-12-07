/**
 * Each brand's logo, the one record both renderers' `BrandLogo` draw from: the logo's name, its
 * drawings, and the size a drawn mark falls back to, beside the classes of the span around it.
 */
import { cn } from "../styles/cn";
import type { BrandCode } from "../theme/theme-input";
import { FjordkraftForetagLogo } from "./art/fjordkraft-foretag-logo";
import { FjordkraftLogo } from "./art/fjordkraft-logo";
import { GudbrandsdalEnergiLogo } from "./art/gudbrandsdal-energi-logo";
import { NordicGreenEnergyLogo } from "./art/nordic-green-energy-logo";
import { TelinetLogo } from "./art/telinet-logo";
import { TrondelagkraftLogo } from "./art/trondelagkraft-logo";
import type { LogoName } from "./roster";
import type { SvgArt } from "./svg-art";

/** A brand's logo: its public name, its full and mark drawings, and a drawn mark's fallback size. */
export type BrandLogoArt = {
  readonly name: LogoName;
  readonly art: { readonly full: SvgArt; readonly mark: SvgArt };
  /**
   * The size a drawn mark takes when nothing sizes its span. The ngfi and fkse drawings have a view
   * box but no width or height, so the clamp would collapse them to 0 by 0 in an unsized span; they
   * fall back to their view box's extent.
   */
  readonly markSize: { readonly width: string; readonly height: string } | null;
};

/** Each brand's logo, or `null` for a brand without artwork, which draws its display name. */
export const BRAND_LOGOS = {
  fkas: { name: "FjordkraftLogo", art: FjordkraftLogo, markSize: null },
  fkab: { name: "FjordkraftForetagLogo", art: FjordkraftForetagLogo, markSize: null },
  tkas: { name: "TrondelagkraftLogo", art: TrondelagkraftLogo, markSize: null },
  guen: { name: "GudbrandsdalEnergiLogo", art: GudbrandsdalEnergiLogo, markSize: null },
  fkse: { name: "TelinetLogo", art: TelinetLogo, markSize: { width: "83.397", height: "64.796" } },
  elma: null,
  ngfi: {
    name: "NordicGreenEnergyLogo",
    art: NordicGreenEnergyLogo,
    markSize: { width: "203", height: "199" },
  },
} as const satisfies Record<BrandCode, BrandLogoArt | null>;

/**
 * The classes of a drawn mark's span. The mark's `<svg>` is clamped to the span in both directions,
 * so a caller who sizes the span sizes the artwork. `shrink-0` keeps Firefox and WebKit from
 * shrinking the span to 0px wide in a cramped row, because the clamped `<svg>` adds no min-content
 * width. Without preflight, `inline-flex` would beat the user agent's `[hidden]` rule, so the span
 * applies it again.
 */
export const BRAND_MARK_SPAN_CLASS = cn("inline-flex shrink-0 [&[hidden]:not([hidden=until-found])]:hidden");

/** The classes that clamp a drawn mark's `<svg>` to its span. */
export const BRAND_MARK_CLAMP_CLASS = cn("max-h-full min-h-full max-w-full min-w-full");
