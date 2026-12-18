import { cn } from "@elmeragroup/fuse-core/styles/cn";
import {
  itemDefaultShellClass,
  itemShellClass,
  itemSmShellClass,
  itemXsShellClass,
} from "@elmeragroup/fuse-core/styles/inner-corner/item";
import { nativeStateFaceClass } from "@elmeragroup/fuse-core/styles/state-face";
import { tv } from "@elmeragroup/fuse-core/styles/tv";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

/**
 * The public row recipe, shipped from `@elmeragroup/fuse/item`. A link row takes the hover fill
 * behind the `enabled-hover` gate. The state face takes the `native` target with its `aria`
 * arms: a button row reads `:disabled`, and a link row, which takes no `disabled`, reads
 * `aria-disabled="true"`.
 *
 * Each direct `Item.Content` is at most the row's width. Its automatic minimum is its longest word,
 * so a column whose longest word does not fit beside the media moves below the media, and the cap
 * stops a wider word from stretching the column past the row. The cap sits in `:where()`, so a
 * consumer's `max-w-*` class on the part replaces it. It reaches only a direct child, so a
 * `display: contents` wrapper between the row and the column misses it. A selection row's content
 * sits in its control cluster, not in the row.
 */
export const itemVariants = tv({
  base: cn(
    itemShellClass,
    "group/item text-sm flex w-full flex-wrap items-center transition-colors duration-100 [a]:transition-colors [a]:enabled-hover:bg-muted",
    "[:where(&>[data-slot=item-content])]:max-w-full",
    selfFocusRingClass,
    nativeStateFaceClass
  ),
  variants: {
    variant: {
      default: "border-transparent",
      // An outline row is a bordered content box, so it rests on the `panel` fill, as the default
      // Alert and Frame.Panel do: white in every light theme, also on a tinted branded page, and
      // the page in dark. It states the fill as `--surface`, as every container fill does; see
      // `TOKEN_NAMES`. A link row's hover paints `muted` over it, so its text takes `foreground`,
      // the gated pair on `muted`, and it states `muted` as its surface. The hover arm sets only
      // `--item-foreground`, which one plain text utility reads, so a `text-*` in `className`
      // replaces that utility at rest and on hover.
      outline:
        "border-border bg-panel text-(color:--item-foreground) [--item-foreground:--theme(--color-panel-foreground)] [--surface-muted-foreground:--theme(--color-muted-foreground)] [--surface:--theme(--color-panel)] [a]:enabled-hover:[--item-foreground:--theme(--color-foreground)] [a]:enabled-hover:[--surface-muted-foreground:--theme(--color-muted-foreground)] [a]:enabled-hover:[--surface:--theme(--color-muted)]",
      muted: "border-transparent bg-muted/50",
    },
    size: {
      default: [itemDefaultShellClass, "gap-(--surface-gap-md)"],
      sm: [itemSmShellClass, "gap-(--surface-gap-sm)"],
      xs: [itemXsShellClass, "gap-(--surface-gap-sm)"],
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});

/**
 * The class that `Item.Root` and `Alert.Root` add after the row recipe in both renderers. It is
 * `wrap-break-word` at zero specificity, and the row's text inherits it, so a word wider than its
 * line breaks inside the row. It breaks a word only when the word does not fit on a line, and it
 * leaves the row's min-content width at its longest word, so a grid or flex parent sizes the row
 * as before. A consumer's `wrap-*` class on the root replaces it, and the row's text inherits that
 * class instead. `SelectionItem`'s card uses the recipe without it and keeps its control cluster's
 * `wrap-anywhere`.
 */
export const itemRootClass = cn("[:where(&)]:wrap-break-word");
