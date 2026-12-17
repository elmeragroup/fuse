"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { fileUploadVariants } from "@elmeragroup/fuse-core/components/file-upload/file-upload-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { definedProps } from "../../internal/defined-props";
import { useFileUploadContext } from "./file-upload-context";

const styles = fileUploadVariants();

type FileUploadDescriptionBaseProps = useRender.ComponentProps<"p">;

/** Props for `FileUpload.Description`, a `p` with Base UI's `render`. */
export type FileUploadDescriptionProps = Omit<FileUploadDescriptionBaseProps, "children"> & {
  /**
   * What the Root takes, such as "Images or PDFs, up to 3 files of 5 MB each". While it is
   * mounted, it describes every `FileUpload.Trigger` in the Root, by the id its element ends up
   * with: the consumer's `id`, one from a `render` element, or a generated one.
   */
  children?: FileUploadDescriptionBaseProps["children"];
};

/**
 * A hint about what the FileUpload takes, which describes its Triggers. Directly inside a
 * `FileUpload.Dropzone` it grows up to its text's width beside the Trigger and moves below it when
 * the room is short. To grow it past its text, such as with `flex-1`, add `max-w-none`. To give it
 * a fixed width, add `flex-none`, and to give it a height, add `max-h-none`. When it sits inside an
 * element of the consumer's own in the Dropzone, give that element `min-w-0 grow basis-40 max-w-max`
 * so it wraps beside the Trigger the same way.
 */
export function FileUploadDescription({
  className,
  render,
  ref,
  ...props
}: FileUploadDescriptionProps): ReactElement {
  const { meta } = useFileUploadContext("FileUpload.Description");
  const generatedId = useId();
  const { registerDescription } = meta;
  // A `render` element can bring its own `id`, so the Trigger points at the committed element's
  // id. Each commit reads it, and the registration changes only when that id does. It never
  // follows `render`'s identity: a parent that reads `useFileUpload()` passes a new element on
  // every render, and re-registering would loop through the Root's context.
  const [element, setElement] = useState<HTMLParagraphElement | null>(null);
  const mergedRef = useMergedRefs<HTMLParagraphElement>(ref, setElement);
  const registration = useRef<{ readonly id: string; readonly release: () => void } | null>(null);
  useLayoutEffect(() => {
    const id = element?.id ?? "";
    if (registration.current?.id === id) {
      return;
    }
    registration.current?.release();
    registration.current = id === "" ? null : { id, release: registerDescription(id) };
  });
  useLayoutEffect(
    () => () => {
      registration.current?.release();
      registration.current = null;
    },
    []
  );
  return useRender({
    defaultTagName: "p",
    render,
    ref: mergedRef,
    props: {
      "data-slot": "file-upload-description",
      ...mergeProps<"p">(
        { id: generatedId, className: cn(styles.description(), className) },
        definedProps(props)
      ),
    },
  });
}

FileUploadDescription.displayName = "FileUpload.Description";
