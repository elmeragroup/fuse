import type { ComponentProps } from "react";

import type { Check as PhosphorCheck } from "@phosphor-icons/react/dist/ssr/Check";
import { expectTypeOf, test } from "vitest";

import type { BrandLogoProps, ElmeraIconProps } from "../icons";
import type * as Icons from "../icons";
import type { BrandCode } from "../theme";

test("public adapters accept regular, bold and fill, reject other weights, and are named by title, not Phosphor's alt", () => {
  expectTypeOf<ElmeraIconProps["weight"]>().toEqualTypeOf<"regular" | "bold" | "fill" | undefined>();
  expectTypeOf<ComponentProps<(typeof Icons)["Check"]>["weight"]>().toEqualTypeOf<
    "regular" | "bold" | "fill" | undefined
  >();
  expectTypeOf<ComponentProps<(typeof Icons)["Check"]>>().toEqualTypeOf<
    ComponentProps<(typeof Icons)["X"]>
  >();
  expectTypeOf<ComponentProps<(typeof Icons)["SlidersHorizontal"]>>().toEqualTypeOf<ElmeraIconProps>();

  const _regular: ElmeraIconProps = { weight: "regular" };
  const _bold: ElmeraIconProps = { weight: "bold" };
  const _fill: ElmeraIconProps = { weight: "fill" };
  const _default: ElmeraIconProps = {};

  // @ts-expect-error thin is not a public icon weight
  const _thin: ElmeraIconProps = { weight: "thin" };
  // @ts-expect-error light is not a public icon weight
  const _light: ElmeraIconProps = { weight: "light" };
  // @ts-expect-error duotone is not a public icon weight
  const _duotone: ElmeraIconProps = { weight: "duotone" };

  expectTypeOf<ElmeraIconProps["title"]>().toEqualTypeOf<string | undefined>();
  // @ts-expect-error alt is not a public icon prop; use title
  const _alt: ElmeraIconProps = { alt: "Done" };
});

test("BrandLogo accepts every brand code including elma, and its other props are the fallback host, not SVG", () => {
  expectTypeOf<BrandLogoProps["brand"]>().toEqualTypeOf<BrandCode>();
  expectTypeOf<BrandLogoProps["variant"]>().toEqualTypeOf<"full" | "mark" | undefined>();

  const _elma: BrandLogoProps = { brand: "elma", variant: "mark" };
  const _full: BrandLogoProps = { brand: "elma", variant: "full" };

  // @ts-expect-error steddi is outside this theme set
  const _steddi: BrandLogoProps = { brand: "steddi" };

  expectTypeOf<BrandLogoProps>().toHaveProperty("id");
  expectTypeOf<BrandLogoProps>().toHaveProperty("className");
  expectTypeOf<BrandLogoProps>().toHaveProperty("style");
  expectTypeOf<BrandLogoProps>().toHaveProperty("lang");
  expectTypeOf<BrandLogoProps>().toHaveProperty("hidden");
  expectTypeOf<BrandLogoProps>().toHaveProperty("title");
  expectTypeOf<BrandLogoProps>().not.toHaveProperty("viewBox");
  expectTypeOf<BrandLogoProps>().not.toHaveProperty("xmlns");
  expectTypeOf<BrandLogoProps>().not.toHaveProperty("preserveAspectRatio");
  expectTypeOf<BrandLogoProps>().not.toHaveProperty("children");

  const _host: BrandLogoProps = {
    brand: "elma",
    id: "brand-logo",
    className: "logo",
    lang: "nb",
    hidden: true,
    style: { color: "red" },
    title: "Elmera Group",
  };

  const _viewBox: BrandLogoProps = {
    brand: "elma",
    // @ts-expect-error viewBox is not a fallback-host prop
    viewBox: "0 0 24 24",
  };
  const _xmlns: BrandLogoProps = {
    brand: "elma",
    // @ts-expect-error xmlns is not a fallback-host prop
    xmlns: "http://www.w3.org/2000/svg",
  };
  void _host;
  void _viewBox;
  void _xmlns;
});

test("declares the props Phosphor's component gave the icons, in both directions", () => {
  // Oracle: the type `ElmeraIconProps` had when it derived from Phosphor's component, `ref` included.
  type PhosphorDerivedIconProps = Omit<ComponentProps<typeof PhosphorCheck>, "alt" | "weight"> & {
    title?: string;
    weight?: "regular" | "bold" | "fill";
  };
  expectTypeOf<ElmeraIconProps>().toExtend<PhosphorDerivedIconProps>();
  expectTypeOf<PhosphorDerivedIconProps>().toExtend<ElmeraIconProps>();
  // Assignability alone admits a missing optional prop, so the keys and each Phosphor prop's type
  // are held equal too.
  expectTypeOf<keyof ElmeraIconProps>().toEqualTypeOf<keyof PhosphorDerivedIconProps>();
  expectTypeOf<ElmeraIconProps["ref"]>().toEqualTypeOf<PhosphorDerivedIconProps["ref"]>();
  expectTypeOf<ElmeraIconProps["size"]>().toEqualTypeOf<PhosphorDerivedIconProps["size"]>();
  expectTypeOf<ElmeraIconProps["color"]>().toEqualTypeOf<PhosphorDerivedIconProps["color"]>();
  expectTypeOf<ElmeraIconProps["mirrored"]>().toEqualTypeOf<PhosphorDerivedIconProps["mirrored"]>();
});
