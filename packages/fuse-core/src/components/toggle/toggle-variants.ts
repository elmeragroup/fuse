import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { controlSize } from "@elmeragroup/fuse-core/styles/control-size";
import { compactCornerClass } from "@elmeragroup/fuse-core/styles/corner-radius";
import { dataStateFaceClass, nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

// This recipe is runtime-free, so ToggleGroup.Item can use it without Toggle's client graph.
// The state face composes the `native` and `data` targets, like Button's, and the
// hover and press faces sit behind the `enabled-hover:` and `enabled-active:` gates from
// fuse.css. A disabled toggle keeps pointer events, so a Tooltip on it still opens, and it
// never repaints or scales under the pointer. A pressed toggle fills with the theme's
// `toggle-pressed` pair. Neutral themes keep the quiet `muted` face on their neutral page.
// Branded themes fill with `primary`, since `muted` barely clears their tinted brand pages
// and would match the hover tint. `enabled-hover:` adds no specificity, so the pressed face
// outranks the hover tint and a pressed toggle keeps its face under the pointer. Each size is
// the control-size recipe's `min-square`, so a toggle is never narrower than it is tall.
//
// A toggle has Button's two line modes, keyed on `data-wrap` alone through fuse.css's
// `toggle-wrap` and `toggle-one-line`. Each size swaps the fit's height for `h-toggle` and sets
// `--toggle-h` to that height. One-line mode keeps the height and `nowrap`. Wrap mode grows from
// that height as the label wraps, pads its block axis by `--_toggle-py`, centers its lines,
// breaks inside a word wider than the toggle and is never wider than its container. An icon takes
// a negative block margin of half the gap between `--toggle-h` and one line, so an icon no taller
// than `--toggle-h` does not make a one-line toggle taller.
const lineModeClass = cn(
  "py-[var(--_toggle-py,0px)] whitespace-toggle",
  "toggle-wrap:max-w-full toggle-wrap:text-center toggle-wrap:wrap-anywhere",
  "toggle-wrap:[&>:where(svg)]:-my-[max(0px,calc((var(--toggle-h)-1lh)/2))]"
);

/**
 * A toggle size: `controlSize`'s `min-square` fit with `h-toggle` and `--toggle-h`, the size's
 * height, merged over it, as Button's `labelSize` does with `h-button`.
 */
function toggleSize(size: "xs" | "sm" | "md" | "lg", height: `[--toggle-h:${string}]`): string {
  // oxlint-disable-next-line elmera/no-hardcoded-density-metrics -- `h-toggle` reads `--toggle-h`, which each size sets from `--control-h-*`
  return controlSize({ size, fit: "min-square", class: cn("h-toggle", height) });
}

export const toggleVariants = tv({
  base: cn(
    "group/toggle font-medium inline-flex items-center justify-center rounded-md transition-[color,background-color,box-shadow,scale] aria-pressed:forced-highlight aria-pressed:bg-toggle-pressed aria-pressed:text-toggle-pressed-foreground data-pressed:forced-highlight data-pressed:bg-toggle-pressed data-pressed:text-toggle-pressed-foreground enabled-hover:bg-muted enabled-hover:text-foreground enabled-active:scale-[0.96] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    lineModeClass,
    selfFocusRingClass,
    nativeStateFaceClass,
    dataStateFaceClass
  ),
  variants: {
    variant: {
      default: "bg-transparent",
      // `--_toggle-border` repeats the border width, which `h-toggle`'s wrap padding subtracts.
      outline: "shadow-xs border border-input bg-transparent [--_toggle-border:1px] enabled-hover:bg-muted",
    },
    size: {
      xs: cn(
        toggleSize("xs", "[--toggle-h:max(var(--control-h-xs),24px)]"),
        "[&_svg:not([class*='size-'])]:size-3",
        compactCornerClass
      ),
      sm: toggleSize("sm", "[--toggle-h:var(--control-h-sm)]"),
      default: toggleSize("md", "[--toggle-h:var(--control-h-md)]"),
      lg: toggleSize("lg", "[--toggle-h:var(--control-h-lg)]"),
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});
