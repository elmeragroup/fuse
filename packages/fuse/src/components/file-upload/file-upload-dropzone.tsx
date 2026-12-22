"use client";

import { useEffect, useId, useState } from "react";
import type { DragEvent, MouseEvent, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { fileUploadVariants } from "@elmeragroup/fuse-core/components/file-upload/file-upload-variants";
import { isNode } from "@elmeragroup/fuse-core/dom/dom-node";
import { isFileDrag } from "@elmeragroup/fuse-core/dom/file-upload/document-drop-guard";
import { read } from "@elmeragroup/fuse-core/dom/file-upload/read-files";
import { pressesRegion } from "@elmeragroup/fuse-core/dom/own-click";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { dragVerdict } from "./drag-verdict";
import { useFileUploadContext } from "./file-upload-context";

const styles = fileUploadVariants();

type FileUploadDropzoneBaseProps = useRender.ComponentProps<"div">;

/** Props for `FileUpload.Dropzone`, a `div` with Base UI's `render`. */
export type FileUploadDropzoneProps = Omit<FileUploadDropzoneBaseProps, "children"> & {
  /**
   * The zone's content. Keep a `FileUpload.Trigger` inside for the keyboard: a drop and a click
   * on the zone's empty surface, which opens the picker too, work by pointer only. While a file
   * drag that could pass is over the zone, it sets `data-drop-target`, which turns its dashed
   * border solid on the soft primary fill. When the drop is certain to fail, because a single-file
   * Root gets several files whose types pass `accept` or every file's type misses `accept`, the drag
   * shows the not-allowed cursor and the zone stays as it is. Safari hides the files until the drop,
   * so there the check waits for the drop.
   */
  children?: FileUploadDropzoneBaseProps["children"];
};

/**
 * Whether an event happened in the zone's DOM. React bubbles events from portaled content, such
 * as a dialog opened from inside the zone, through the zone, though their DOM sits elsewhere.
 */
function inZone(target: EventTarget | null, zone: Element): target is Node {
  return isNode(target) && zone.contains(target);
}

/** `data-drop-target` while a drag that could drop is over the zone, and `data-disabled`. */
const stateAttributesMapping = {
  dropTarget: (value: boolean) => (value ? { "data-drop-target": "" } : null),
};

/**
 * The area files drop on. A click on its empty surface opens the picker and leaves with
 * `defaultPrevented` set, so an enclosing Dropzone or pressable `DataTable` row skips it, and it
 * still bubbles to document listeners. While the Root is disabled, it writes `data-disabled` and
 * leaves every drag to the document, which keeps a dropped file from opening in the tab.
 */
export function FileUploadDropzone({ className, render, ...props }: FileUploadDropzoneProps): ReactElement {
  const { state, actions, meta } = useFileUploadContext("FileUpload.Dropzone");
  const zoneId = useId();
  const { setDropTarget } = meta;
  // WebKit fires `dragleave` with no `relatedTarget`, so the zone tracks every element a drag
  // entered and is left only when that set empties.
  const [entered] = useState(() => new Set<EventTarget>());
  // Disabling ends the drag, and so does unmounting, which never sees its `dragleave`.
  useEffect(() => {
    if (state.disabled) {
      entered.clear();
    }
  }, [entered, state.disabled]);
  useEffect(
    () => () => {
      entered.clear();
      setDropTarget(zoneId, false);
    },
    [entered, setDropTarget, zoneId]
  );

  const leave = (target: EventTarget, zone: Element) => {
    entered.delete(target);
    // Content that changes during a drag can take an entered element out of the zone, where a
    // browser that forgets the removed element fires no `dragleave` for it.
    for (const other of entered) {
      if (!isNode(other) || !zone.contains(other)) {
        entered.delete(other);
      }
    }
    if (entered.size === 0) {
      setDropTarget(zoneId, false);
    }
  };

  // A drag over portaled content is left alone, so the document guard still answers it.
  const onDragEnterOrOver = (event: DragEvent<HTMLDivElement>) => {
    if (state.disabled || !inZone(event.target, event.currentTarget) || !isFileDrag(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const verdict = dragVerdict(event.dataTransfer.items, meta.rules);
    event.dataTransfer.dropEffect = verdict === "reject" ? "none" : "copy";
    if (event.type === "dragenter") {
      const { target, currentTarget: zone } = event;
      entered.add(target);
      // An element removed during the drag still gets its own `dragleave`, which no longer bubbles
      // to the zone.
      const onOwnLeave = (own: Event) => {
        if (own.target === target) {
          target.removeEventListener("dragleave", onOwnLeave);
          leave(target, zone);
        }
      };
      target.addEventListener("dragleave", onOwnLeave);
    }
    setDropTarget(zoneId, verdict !== "reject");
  };

  // A drag ends in `dragleave` or `drop`. Both clear the zone's tracking even while the Root is
  // disabled, so a drag that began while it was enabled never comes back on re-enable.
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!inZone(event.target, event.currentTarget) || !isFileDrag(event.dataTransfer)) {
      return;
    }
    // An element the drag entered while the Root was disabled has no listener of its own, yet the
    // zone highlights once the Root is enabled under the drag.
    leave(event.target, event.currentTarget);
    if (!state.disabled) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!inZone(event.target, event.currentTarget) || !isFileDrag(event.dataTransfer)) {
      return;
    }
    entered.clear();
    setDropTarget(zoneId, false);
    // A disabled zone lets the drop reach the document guard, which keeps the file from opening.
    if (state.disabled) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // The browser empties the `DataTransfer` once the event ends, so the items are read now.
    meta.receive(read(event.dataTransfer));
  };

  // The click that opens the picker is marked handled, so an enclosing Dropzone or pressable row
  // skips it. It still bubbles, so the consumer's document listeners see it.
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!event.defaultPrevented && !state.disabled && pressesRegion(event.target, event.currentTarget)) {
      event.preventDefault();
      actions.open();
    }
  };

  return useRender({
    defaultTagName: "div",
    render,
    state: { dropTarget: meta.dropTargets.has(zoneId), disabled: state.disabled },
    stateAttributesMapping,
    props: {
      "data-slot": "file-upload-dropzone",
      ...mergeProps<"div">(
        {
          className: cn(styles.dropzone(), className),
          onDragEnter: onDragEnterOrOver,
          onDragOver: onDragEnterOrOver,
          onDragLeave,
          onDrop,
          onClick,
        },
        props
      ),
    },
  });
}

FileUploadDropzone.displayName = "FileUpload.Dropzone";
