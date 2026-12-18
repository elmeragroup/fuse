import { tv } from "@elmeragroup/fuse-core/styles/tv";

/**
 * Module-private recipes. The public entry does not export them, since there is no proven
 * recipe-borrowing use.
 *
 * `emptyVariants` has a slot for every part except Media. Its `variant` is Root's frame, and
 * `empty.tsx` resolves the other slots once at module scope. `emptyMediaVariants` is Media's own recipe, whose
 * `variant` is the icon or illustration box. Neither axis is a control size.
 */
import { emptyBorderedShellClass, emptyShellClass } from "../../styles/inner-corner/empty";

export const emptyVariants = tv({
  slots: {
    root: [
      emptyShellClass,
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-6 text-center text-balance",
    ],
    // Capped at the root's width as `content` is, with `wrap-anywhere`, so a word wider than the
    // Empty, such as a URL or a search term, breaks inside it and stays centered.
    header: "max-w-sm flex w-full flex-col items-center gap-2 text-center wrap-anywhere",
    title: "text-lg font-medium tracking-tight",
    description:
      "text-sm/relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
    content: "max-w-sm text-sm flex w-full min-w-0 flex-col items-center gap-4 text-balance",
  },
  variants: {
    variant: {
      default: {},
      outline: { root: [emptyBorderedShellClass, "border border-border"] },
      "outline-dashed": { root: [emptyBorderedShellClass, "border border-dashed border-border"] },
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export const emptyMediaVariants = tv({
  base: "mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  variants: {
    variant: {
      default: "bg-transparent",
      icon: "size-10 rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-6",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
