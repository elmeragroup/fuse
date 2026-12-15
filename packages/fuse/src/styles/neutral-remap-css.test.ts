/**
 * Unit under test: the `neutral-*` remap in `fuse.css`, as a Tailwind-source host compiles
 * `bg-neutral-<step>`. Oracle: each utility has one `background-color` declaration, which reads
 * the public `--neutral-<step>` and falls back to the step's value in the installed
 * `tailwindcss/theme.css`. Without `themes.css` the build declares no `--neutral-<step>`, so every
 * read takes its fallback. With `themes.css`, the build's `:root` rule declares `--neutral-<step>`
 * with the step's value in `PRIMITIVES`. The fallbacks are copies of Tailwind's values, so the
 * first case also fails when a Tailwind upgrade changes its neutral palette.
 */
import tailwindThemeCss from "tailwindcss/theme.css?raw";
import { describe, expect, it } from "vitest";

import { generateThemesCss } from "@elmeragroup/fuse-core/theme/generate-css";
import { PRIMITIVES } from "@elmeragroup/fuse-core/theme/tokens/primitives";

import { parseScopedDeclarations } from "../../test/css-rules";
import { consumerCss, STANDALONE_ENTRY } from "../../test/tailwind-consumer-build";

const NEUTRAL_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

type ScopedDeclarations = ReturnType<typeof parseScopedDeclarations>;

const tailwindTheme = parseScopedDeclarations(tailwindThemeCss);

/** The declarations of a host build of `entry` that spells every `bg-neutral-<step>` class. */
async function neutralBuild(entry: string): Promise<ScopedDeclarations> {
  return parseScopedDeclarations(
    await consumerCss(
      entry,
      NEUTRAL_STEPS.map((step) => `bg-neutral-${String(step)}`)
    )
  );
}

/**
 * A value without the optional CSS whitespace around its commas, which changes nothing it means. A
 * no-break space is not CSS whitespace and makes the fallback invalid, so it stays.
 */
function withoutCommaSpace(value: string): string {
  return value.replaceAll(/[ \t\r\n\f]*,[ \t\r\n\f]*/g, ",");
}

/** Every `background-color` value the build declares for each `bg-neutral-<step>` class. */
function neutralBackgrounds(build: ScopedDeclarations): Record<string, string[]> {
  return Object.fromEntries(
    NEUTRAL_STEPS.map((step) => [
      step,
      build
        .filter(
          ({ name, scope }) => name === "background-color" && scope.includes(`.bg-neutral-${String(step)}`)
        )
        .map(({ value }) => withoutCommaSpace(value)),
    ])
  );
}

/** Every value the build declares for each `--neutral-<step>`, with the scope that declares it. */
function neutralDeclarations(
  build: ScopedDeclarations
): Array<{ step: string; scope: string; value: string }> {
  const names = new Set(NEUTRAL_STEPS.map((step) => `neutral-${String(step)}`));
  return build
    .filter(({ name }) => names.has(name))
    .map(({ name, scope, value }) => ({ step: name, scope: scope.join(" "), value }));
}

/** One read of `--neutral-<step>` per step, with the step's Tailwind value as its fallback. */
function tailwindFallbackReads(): Record<string, string[]> {
  return Object.fromEntries(
    NEUTRAL_STEPS.map((step) => {
      const tailwind = tailwindTheme.filter(({ name }) => name === `color-neutral-${String(step)}`);
      expect(tailwind).toHaveLength(1);
      return [
        step,
        tailwind.map(({ value }) => withoutCommaSpace(`var(--neutral-${String(step)}, ${value})`)),
      ];
    })
  );
}

describe("the neutral palette in a host build", () => {
  it("falls back to Tailwind's palette without themes.css", async () => {
    const build = await neutralBuild(STANDALONE_ENTRY);
    expect(neutralBackgrounds(build)).toEqual(tailwindFallbackReads());
    expect(neutralDeclarations(build)).toEqual([]);
  });

  it("reads Fuse's ramp from :root with themes.css", async () => {
    const build = await neutralBuild(`${STANDALONE_ENTRY}\n${generateThemesCss()}`);
    expect(neutralBackgrounds(build)).toEqual(tailwindFallbackReads());
    const rootRamp = Object.fromEntries(
      NEUTRAL_STEPS.map((step) => [
        step,
        build
          .filter(({ name, scope }) => name === `neutral-${String(step)}` && scope.join(" ") === ":root")
          .map(({ value }) => value),
      ])
    );
    expect(rootRamp).toEqual(
      Object.fromEntries(NEUTRAL_STEPS.map((step) => [step, [PRIMITIVES[`neutral-${step}`]]]))
    );
  });
});
