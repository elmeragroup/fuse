"use client";

import type { ComponentProps, ReactElement } from "react";

import { textareaVariants } from "@elmeragroup/fuse-core/components/textarea/textarea-class";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useEarlyInputRef } from "../../hooks/use-early-input-ref";

/** Props for {@link Textarea}. */
export type TextareaProps = Omit<ComponentProps<"textarea">, "aria-label" | "rows" | "autoComplete"> & {
  /**
   * The `<textarea>`'s `rows` attribute. By default Fuse sizes the textarea to its content with
   * `field-sizing: content`, so `rows` does not set its height in a browser that supports
   * `field-sizing`.
   */
  rows?: ComponentProps<"textarea">["rows"];
  /** The `<textarea>`'s autofill hint, such as `"street-address"`. */
  autoComplete?: ComponentProps<"textarea">["autoComplete"];
  /**
   * The control size, which the textarea also writes as `data-size`. `default` is the md control
   * size, and `sm` the sm one. The size sets the inline inset and the text size. At both sizes the
   * box is at least 64px tall and grows with its text.
   */
  size?: "sm" | "default";
  /**
   * The textarea's name when no visible label names it. For a visible label, put it in a
   * `Field.Root` with a `Field.Label` and pass it to `Field.Control`'s `render`, as in
   * `<Field.Control render={<Textarea />} />`. Field does not wire a bare `Textarea` in a root.
   */
  "aria-label"?: ComponentProps<"textarea">["aria-label"];
};

/** A multiline text input in a field box. */
export function Textarea({ className, size = "default", ref, ...props }: TextareaProps): ReactElement {
  const textareaRef = useEarlyInputRef(ref);
  return (
    <textarea
      data-slot="textarea"
      data-size={size}
      className={cn(textareaVariants({ size }), className)}
      {...props}
      ref={textareaRef}
    />
  );
}

Textarea.displayName = "Textarea";
