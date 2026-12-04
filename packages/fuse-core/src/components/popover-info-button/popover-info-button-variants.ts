import { tv } from "../../styles/tv";

/**
 * The module-private recipe for PopoverInfoButton's icon, popup and body. Neither renderer's public
 * entry re-exports it.
 */
export const popoverInfoButtonStyles = tv({
  slots: {
    icon: "size-4",
    content: "text-sm w-auto",
    // The body is one flex item in the popup's column, so a sentence with a bold word or a link
    // flows as one paragraph. It zeroes its blocks' own block margins and spaces consecutive
    // blocks by `--surface-gap-sm`. The selectors live in fuse.css.
    body: "rich-text-block:my-0 rich-text-gap:mt-(--surface-gap-sm)",
  },
  variants: {
    contentSize: {
      sm: {
        content: "max-w-sm",
      },
      default: {
        content: "max-w-md",
      },
      lg: {
        content: "max-w-lg",
      },
      xl: {
        content: "max-w-xl",
      },
      "2xl": {
        content: "max-w-2xl",
      },
      "3xl": {
        content: "max-w-3xl",
      },
      "4xl": {
        content: "max-w-4xl",
      },
      "5xl": {
        content: "max-w-5xl",
      },
      "6xl": {
        content: "max-w-6xl",
      },
      "7xl": {
        content: "max-w-7xl",
      },
    },
  },
  defaultVariants: {
    contentSize: "default",
  },
});
