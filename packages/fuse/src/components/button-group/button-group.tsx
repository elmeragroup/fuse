"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import {
  buttonGroupSeparatorClass,
  buttonGroupTextClass,
} from "@elmeragroup/fuse-core/components/button-group/button-group-classes";
import { buttonGroupVariants } from "@elmeragroup/fuse-core/components/button-group/button-group-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

import { Separator } from "../separator/separator";

/** Props for `ButtonGroup.Root`, a native `div`'s props plus the recipe's `orientation`. */
export type ButtonGroupRootProps = Omit<ComponentProps<"div">, "children"> & {
  /** The axis the segments join along. */
  orientation?: VariantProps<typeof buttonGroupVariants>["orientation"];
  /**
   * The segments: Buttons, `ButtonGroup.Text`, fields and nested groups. A child with a
   * `data-slot` joins the group, which squares its inner corners and merges the borders it shares
   * with its neighbors. A filled Button, `default` or `secondary`, shows no seam against its
   * neighbor, so put a `ButtonGroup.Separator` between filled Buttons.
   */
  children?: ReactNode;
};

/** Props for `ButtonGroup.Separator`, Separator's props with the hairline's axis. */
export type ButtonGroupSeparatorProps = Omit<
  ComponentProps<typeof Separator>,
  "orientation" | "className"
> & {
  /** Extra classes, merged after the hairline's own. */
  className?: ComponentProps<typeof Separator>["className"];
  /**
   * The hairline's axis. A horizontal group needs a vertical hairline, so set `horizontal` in a
   * vertical group.
   */
  orientation?: ComponentProps<typeof Separator>["orientation"];
};

export type ButtonGroupTextProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  /**
   * The segment's text, such as a unit or a prefix. In a horizontal group it stays on one line, so
   * keep it short, because beside a field a long text takes the field's room. Pass
   * `whitespace-normal` in `className` to let it wrap. In a vertical group it wraps.
   */
  children?: useRender.ComponentProps<"div">["children"];
};

/** A row or column of Buttons and other controls joined into one control. */
export function ButtonGroupRoot({
  className,
  orientation = "horizontal",
  ...props
}: ButtonGroupRootProps): ReactElement {
  return (
    <div
      role="group"
      data-slot="button-group"
      data-orientation={orientation}
      className={cn(buttonGroupVariants({ orientation }), className)}
      {...props}
    />
  );
}

/**
 * The hairline between two segments. It is the library's Separator with a `data-slot`, so the
 * group joins it like any other segment.
 */
export function ButtonGroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: ButtonGroupSeparatorProps): ReactElement {
  return (
    <Separator
      data-slot="button-group-separator"
      orientation={orientation}
      className={mergeClassName(className, buttonGroupSeparatorClass)}
      {...props}
    />
  );
}

/** A static text segment, such as a unit or a prefix, that sits flush with the Buttons beside it. */
export function ButtonGroupText({ className, render, ...props }: ButtonGroupTextProps): ReactElement {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(buttonGroupTextClass, className),
      },
      props
    ),
    render,
    state: {
      slot: "button-group-text",
    },
  });
}

ButtonGroupRoot.displayName = "ButtonGroup.Root";
ButtonGroupSeparator.displayName = "ButtonGroup.Separator";
ButtonGroupText.displayName = "ButtonGroup.Text";
