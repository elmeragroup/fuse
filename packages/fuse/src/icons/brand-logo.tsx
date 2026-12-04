import type { ComponentPropsWithoutRef, ReactElement } from "react";

import {
  BRAND_LOGOS,
  BRAND_MARK_CLAMP_CLASS,
  BRAND_MARK_SPAN_CLASS,
} from "@elmeragroup/fuse-core/icons/brand-logos";
import type { LogoName } from "@elmeragroup/fuse-core/icons/roster";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { BRANDS } from "@elmeragroup/fuse-core/theme/theme-input";
import type { BrandCode } from "@elmeragroup/fuse-core/theme/theme-input";

import type { LogoProps } from "./bespoke-svg";
import { FjordkraftForetagLogo } from "./bespoke/fjordkraft-foretag-logo";
import { FjordkraftLogo } from "./bespoke/fjordkraft-logo";
import { GudbrandsdalEnergiLogo } from "./bespoke/gudbrandsdal-energi-logo";
import { NordicGreenEnergyLogo } from "./bespoke/nordic-green-energy-logo";
import { TelinetLogo } from "./bespoke/telinet-logo";
import { TrondelagkraftLogo } from "./bespoke/trondelagkraft-logo";

/** Props for {@link BrandLogo}: the brand, the variant, and props for the wrapping span. */
export type BrandLogoProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  /** The brand whose logo to draw. */
  brand: BrandCode;
  /** The logo's form: `"full"` draws the whole logo, and `"mark"` draws the symbol alone. */
  variant?: "full" | "mark";
  /** The accessible name. Defaults to the brand display name; an explicit `aria-label` wins. */
  title?: string;
};

/** The React logo for each logo name the brands use, drawn from core's brand record. */
const LOGOS = {
  FjordkraftForetagLogo,
  FjordkraftLogo,
  GudbrandsdalEnergiLogo,
  NordicGreenEnergyLogo,
  TelinetLogo,
  TrondelagkraftLogo,
} satisfies Partial<Record<LogoName, (props: LogoProps) => ReactElement>>;

/**
 * A brand's logo in a span named as an image. A brand without artwork renders its display name.
 *
 * A `size-*` class in `className` sizes a mark. An unsized mark takes the icon size of the menu
 * row or button it sits in, and its artwork size elsewhere. A full logo keeps an inline span that
 * a size class cannot reach, so size it through a class that targets its svg.
 *
 * @param props - The brand, the variant, the accessible name, and props for the span.
 * @returns The logo, named by `aria-label`, then `title`, then the brand display name.
 * @throws When a JavaScript caller passes a brand code outside {@link BrandCode}.
 */
export function BrandLogo({
  brand,
  variant = "full",
  title,
  "aria-label": ariaLabel,
  className,
  ...rest
}: BrandLogoProps): ReactElement {
  // SAFETY: BrandCode is a compile-time contract; a JS consumer can pass an unknown code.
  const displayName = (BRANDS as Record<string, (typeof BRANDS)[BrandCode] | undefined>)[brand]?.displayName;
  if (displayName === undefined) {
    throw new Error(`Unhandled brand: ${String(brand)}`);
  }
  const logo = BRAND_LOGOS[brand];
  const Mark = logo === null ? null : LOGOS[logo.name];
  const drawsMark = logo !== null && variant === "mark";
  const markProps = drawsMark ? { className: BRAND_MARK_CLAMP_CLASS, ...logo.markSize } : null;
  return (
    <span
      aria-label={ariaLabel ?? title ?? displayName}
      className={cn(drawsMark && BRAND_MARK_SPAN_CLASS, className)}
      {...rest}
      data-variant={variant}
      role="img">
      {Mark === null ? displayName : <Mark variant={variant} {...markProps} />}
    </span>
  );
}
