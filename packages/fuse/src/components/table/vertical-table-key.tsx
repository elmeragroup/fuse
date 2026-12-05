"use client";

import type { ComponentProps, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import {
  verticalTableKeyClass,
  verticalTableSkeletonClass,
} from "@elmeragroup/fuse-core/components/table/table-classes";
import { verticalTableCellText } from "@elmeragroup/fuse-core/components/table/vertical-table-cell-text";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Skeleton } from "../skeleton/skeleton";
import { TableCell } from "./table-cell";

/** Props for `VerticalTable.Key`, a native `td`'s props, its text wrapping, a loading state and `render`. */
export type VerticalTableKeyProps = ComponentProps<"td"> & {
  /** `"truncate"` clips text that overflows the cell; `"default"` wraps it. */
  text?: "default" | "truncate";
  /** Shows a skeleton in place of the children while the key loads. */
  isLoading?: boolean;
  /**
   * Replaces the `<td>`. Pass `render={<th scope="row" />}` to make the key the row's header. The
   * key's classes stay on the replacement.
   */
  render?: useRender.RenderProp;
};

/**
 * The muted key column, its text at the inline start whether it renders a `td` or a row-header
 * `th`. It is a client module because `render` goes through `useRender`; the rest of the compound
 * stays server-safe.
 */
export function VerticalTableKey({
  children,
  className,
  text = "truncate",
  isLoading = false,
  render,
  ...props
}: VerticalTableKeyProps): ReactElement {
  return useRender({
    defaultTagName: "td",
    props: {
      "data-slot": "table-cell",
      ...mergeProps<"td">(
        {
          className: cn(verticalTableKeyClass, verticalTableCellText(text), className),
        },
        props
      ),
      children: isLoading ? <Skeleton className={verticalTableSkeletonClass} /> : children,
    },
    render: render ?? <TableCell />,
  });
}

VerticalTableKey.displayName = "VerticalTable.Key";
