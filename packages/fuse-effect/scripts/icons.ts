/**
 * The `icons` entry's facade, `src/icons.ts`, generated from core's roster: one function per
 * Phosphor icon, bespoke icon and logo, each annotated pure so a bundler drops the ones a consumer
 * does not import, and `BrandLogo`. `test/icons.test.ts` holds the committed file to this source.
 */
import {
  BESPOKE_ICON_NAMES,
  iconModuleSlug,
  LOGO_NAMES,
  PHOSPHOR_ICON_NAMES,
} from "@elmeragroup/fuse-core/icons/roster";

/**
 * The facade's source.
 *
 * @returns The text `src/icons.ts` holds.
 */
export function iconsFacadeSource(): string {
  const lines = [
    "/**",
    " * AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY. `scripts/icons.ts` writes it from core's roster.",
    " *",
    " * Fuse's icons for Effect UI: the curated Phosphor icons, the bespoke icons and the logos, drawn",
    " * from core's data as React Fuse's `@elmeragroup/fuse/icons` draws them.",
    " */",
    ...PHOSPHOR_ICON_NAMES.map(
      (name) =>
        `import { ${name} as ${name}Glyph } from "@elmeragroup/fuse-core/icons/phosphor/${iconModuleSlug(name)}";`
    ),
    ...[...BESPOKE_ICON_NAMES, ...LOGO_NAMES].map(
      (name) =>
        `import { ${name} as ${name}Art } from "@elmeragroup/fuse-core/icons/art/${iconModuleSlug(name)}";`
    ),
    "",
    'import { bespokeSvg } from "./internal/bespoke-svg";',
    'import { logo } from "./internal/logo";',
    'import { phosphorIcon } from "./internal/phosphor-icon";',
    "",
    'export type { BespokeSvgOptions } from "./internal/bespoke-svg";',
    'export { BrandLogo } from "./internal/brand-logo";',
    'export type { BrandLogoOptions } from "./internal/brand-logo";',
    'export type { LogoOptions } from "./internal/logo";',
    'export type { IconOptions } from "./internal/phosphor-icon";',
    "",
    ...PHOSPHOR_ICON_NAMES.map(
      (name) => `export const ${name} = /* @__PURE__ */ phosphorIcon(${name}Glyph);`
    ),
    ...BESPOKE_ICON_NAMES.map((name) => `export const ${name} = /* @__PURE__ */ bespokeSvg(${name}Art);`),
    ...LOGO_NAMES.map((name) => `export const ${name} = /* @__PURE__ */ logo(${name}Art);`),
    "",
  ];
  return lines.join("\n");
}
