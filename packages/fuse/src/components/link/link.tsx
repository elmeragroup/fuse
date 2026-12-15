"use client";

import type { ReactElement, ReactNode } from "react";
import { cloneElement, isValidElement } from "react";

import { unwrapLazyRenderProp } from "@base-ui/react/internals/useRenderElement";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import { linkVariants } from "@elmeragroup/fuse-core/components/link/link-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import type { TextColorProps } from "@elmeragroup/fuse-core/styles/typography-fragments";

import { ariaDisabledGuard } from "../../internal/aria-disabled-guard";

type LinkVariantProps = VariantProps<typeof linkVariants>;

/** `Link` takes a native `a` element's props, the recipe's axes and a `render` element. */
export type LinkProps = Omit<
  useRender.ComponentProps<"a">,
  "href" | "target" | "render" | "children" | "aria-disabled"
> &
  TextColorProps<LinkVariantProps["variant"]> & {
    /**
     * The destination: another page, a section of this page, or a file. For an action, such as
     * opening a dialog or saving a form, use a Button. A screen reader announces a link as a link,
     * and Space does not activate it. For an action inside a sentence, omit `href`.
     */
    href?: useRender.ComponentProps<"a">["href"];
    /**
     * Set `_blank`, with `rel="noreferrer"`, to open another site in a new tab. Say that the link
     * opens a new tab in text a screen reader reads, such as an `sr-only` span in `children`.
     */
    target?: useRender.ComponentProps<"a">["target"];
    /**
     * The link text. Name the destination, as in "Read the invoice help articles", not "click
     * here". An inline SVG after the text, marked `data-icon="inline-end"`, draws one `em` square in
     * the link's color and stays on the last word's line. Mark one before the text
     * `data-icon="inline-start"`.
     */
    children?: ReactNode;
    /**
     * The router's link element, with its own destination prop, such as
     * `<NextLink href="/invoices/1042" />` or React Router's `<RouterLink to="/invoices/1042" />`.
     * Link merges its classes, `data-slot` and props onto it, and the router handles the click. A
     * `className` on the element, a string or a state callback, merges after Link's classes and
     * wins a conflict. For an action inside a sentence, pass `<button type="button" />`. Link draws
     * the button as text in the sentence's type, and a screen reader announces a button. The button
     * is one box that moves to the next line whole, so keep its label to a few words. Set
     * `disabled` on the button to dim it and keep it still on hover.
     */
    render?: useRender.ComponentProps<"a">["render"];
    /**
     * Whether the link is unavailable. A link takes no `disabled`, so set `aria-disabled="true"` on
     * Link or on its `render` element. The link dims and keeps still on hover. A click or Enter
     * neither follows the link nor runs Link's `onClick`, and a middle-click neither opens a new tab
     * nor runs Link's `onAuxClick`. A handler on the `render` element itself still runs.
     */
    "aria-disabled"?: useRender.ComponentProps<"a">["aria-disabled"];
    /**
     * How a user tells the link from its sentence. `"always"` underlines at rest in the text's
     * color and doubles the line's thickness on hover. Keep it in running text, where nothing else
     * marks the link. Some themes set the `"primary"` variant to the text color, so keep the underline
     * wherever color is the only other difference. `"hover"` underlines only on hover, for a place
     * that already reads as links, such as a row of footer links. `"none"` draws no underline at
     * rest or on hover and keeps the text at full opacity on hover. Use it for a link its place
     * marks at rest, such as a card title or a nav item.
     */
    underline?: LinkVariantProps["underline"];
    /**
     * The link's own weight. Unset, the link takes the weight of its sentence, as it always takes
     * the sentence's font, size and line height.
     */
    weight?: LinkVariantProps["weight"];
    /**
     * Cuts a long link to its container's width with an ellipsis. Give the link a box to fit, such
     * as a flex row with a set width, and keep the full text in reach, such as on the page it opens.
     */
    truncate?: LinkVariantProps["truncate"];
  };

/**
 * A render element's `className`, a string or a state callback such as React Router's `NavLink`
 * takes. Link never calls the callback. The element calls it with its own state, so the state is
 * `never` here.
 */
type RenderElementClassName = string | ((state: never) => string | undefined) | undefined;

type RenderElement = ReactElement<{ className?: RenderElementClassName }>;

/**
 * The element a `render` value holds, or `undefined` for a render function or no `render`. A
 * Server Component's element reaches a client component as React Flight's lazy node, which is no
 * valid element until Base UI's `unwrapLazyRenderProp` unwraps it, as `useRender` does.
 */
function renderElementOf(render: LinkProps["render"]): RenderElement | undefined {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Base UI's public render prop accepts an element or a render function.
  if (render === undefined || typeof render === "function") {
    return undefined;
  }
  const element = unwrapLazyRenderProp(render);
  return isValidElement<RenderElement["props"]>(element) ? element : undefined;
}

/**
 * Hands Link's classes to a render element that sets its own `className`, merged ahead of it.
 *
 * `useRender` would join the two with `mergeProps`, which concatenates. It stringifies a state
 * callback into the class attribute, and it lets Link's classes win a Tailwind conflict.
 * `mergeClassName` keeps the callback a callback, run by the element it belongs to, and merges
 * the element's classes last. Returns `undefined` when the element sets no `className`.
 */
function renderWithClassName(render: LinkProps["render"], classes: string): ReactElement | undefined {
  const element = renderElementOf(render);
  const own = element?.props.className;
  return element === undefined || own === undefined
    ? undefined
    : cloneElement(element, { className: mergeClassName(own, classes) });
}

/** A text link, underlined by default, that sits in a sentence and takes its type. */
export function Link({
  className,
  // Restates the recipe's defaults so the API extractor records them, until it reads recipe
  // defaults itself (elmeragroup/internal#39).
  variant = "default",
  underline = "always",
  weight,
  truncate = false,
  render,
  ...props
}: LinkProps): ReactElement {
  const classes = cn(linkVariants({ variant, underline, weight, truncate }), className);
  const classedRender = renderWithClassName(render, classes);
  return useRender({
    defaultTagName: "a",
    props: {
      "data-slot": "link",
      ...mergeProps<"a">(classedRender === undefined ? { className: classes } : {}, props, ariaDisabledGuard),
    },
    render: classedRender ?? render,
  });
}

Link.displayName = "Link";
