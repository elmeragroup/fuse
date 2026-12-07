import type { ComponentProps, ReactElement, ThHTMLAttributes, TdHTMLAttributes } from "react";

import { tv } from "../lib/tv";
import { SCROLLER_FOCUS_RING } from "./scroller-focus-ring";

const docsTable = tv({
  slots: {
    wrap: ["not-prose mb-[1.2rem] overflow-x-auto", SCROLLER_FOCUS_RING],
    root: "text-sm w-full border-collapse",
    headerCell:
      "text-xs font-medium border-b border-border py-2 pl-0 align-top text-muted-foreground normal-case",
    bodyCell: "border-b border-border py-2 pl-0 align-top",
    caption: "text-xs caption-top pb-2 text-left text-muted-foreground",
  },
  variants: {
    numeric: {
      false: {
        headerCell: "pr-3 text-left",
        bodyCell: "pr-3 text-left",
      },
      true: {
        headerCell: "pr-0 text-right font-mono whitespace-nowrap tabular-nums",
        bodyCell: "text-xs pr-0 text-right font-mono whitespace-nowrap tabular-nums",
      },
    },
  },
  defaultVariants: {
    numeric: false,
  },
});

const { wrap, root, caption } = docsTable();

/** What names the scroller for screen readers: the heading the table sits under, or a label. */
type DocsTableWrapName =
  | {
      /** The id of the heading the table sits under. */
      "aria-labelledby": string;
      "aria-label"?: never;
    }
  | {
      /** A name, for a table under no heading of its own, such as one an MDX page writes. */
      "aria-label": string;
      "aria-labelledby"?: never;
    };
type DocsTableWrapProps = Omit<ComponentProps<"div">, "aria-label" | "aria-labelledby"> & DocsTableWrapName;
type DocsTableRootProps = ComponentProps<"table">;
type DocsTableCaptionProps = ComponentProps<"caption">;
type DocsTableHeaderCellProps = ThHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
};
type DocsTableBodyCellProps = TdHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
};

function DocsTableWrap({ className, ...props }: DocsTableWrapProps): ReactElement {
  // A wide table scrolls sideways at phone width, so the wrap is a tab stop that arrow keys scroll.
  // The stop stays at every width, as on the code blocks, because the server cannot know whether
  // the table will overflow. It takes `group` rather than `region` so a page with several tables
  // gains no landmarks.
  // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the tab stop lets keyboard users scroll the table sideways
  return <div tabIndex={0} role="group" className={wrap({ className })} {...props} />;
}

function DocsTableRoot({ className, ...props }: DocsTableRootProps): ReactElement {
  return <table className={root({ className })} {...props} />;
}

function DocsTableCaption({ className, ...props }: DocsTableCaptionProps): ReactElement {
  return <caption className={caption({ className })} {...props} />;
}

function DocsTableHeaderCell({
  className,
  numeric = false,
  ...props
}: DocsTableHeaderCellProps): ReactElement {
  const { headerCell } = docsTable({ numeric });
  return <th className={headerCell({ className })} {...props} />;
}

function DocsTableBodyCell({ className, numeric = false, ...props }: DocsTableBodyCellProps): ReactElement {
  const { bodyCell } = docsTable({ numeric });
  return <td className={bodyCell({ className })} {...props} />;
}

DocsTableWrap.displayName = "DocsTable.Wrap";
DocsTableRoot.displayName = "DocsTable.Root";
DocsTableCaption.displayName = "DocsTable.Caption";
DocsTableHeaderCell.displayName = "DocsTable.HeaderCell";
DocsTableBodyCell.displayName = "DocsTable.BodyCell";

export const DocsTable = {
  Wrap: DocsTableWrap,
  Root: DocsTableRoot,
  Caption: DocsTableCaption,
  HeaderCell: DocsTableHeaderCell,
  BodyCell: DocsTableBodyCell,
};
