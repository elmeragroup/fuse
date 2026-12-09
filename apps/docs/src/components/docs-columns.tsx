"use client";

import type { ReactElement, ReactNode } from "react";

import { usePathname } from "next/navigation";

import { guidanceAt } from "../lib/nav";
import { isWidePage } from "../lib/pages";
import { tv } from "../lib/tv";

const docsColumns = tv({
  base: "group/columns mx-auto grid grid-cols-1 min-[45rem]:grid-cols-[240px_minmax(0,1fr)]",
  variants: {
    layout: {
      // The side nav, the page and the On this page column. The page's track fits a guidance page's
      // 780px column, the design's measure, so the side columns stand where they stand on every
      // page, and a page with the prose measure leaves the rest of the track empty.
      standard: "max-w-[1296px] min-[60rem]:grid-cols-[240px_minmax(0,1fr)_180px]",
      // The side nav and the page, which takes the room a block's live preview needs.
      wide: "max-w-[1600px]",
    },
  },
});

type DocsColumnsProps = {
  children: ReactNode;
};

/**
 * The shell's columns, laid out for the route on screen. The layout comes from the pathname, not
 * from the page's content: Next keeps visited pages mounted in hidden Activity boundaries, so a
 * marker in a page's markup outlives the page. The main column and QuickNav read the same flag,
 * through `data-layout` and `isWidePage`. The main column reads its measure from `data-measure`:
 * a guidance page takes the design's wider column, so a Do and its Don't sit side by side.
 */
export function DocsColumns({ children }: DocsColumnsProps): ReactElement {
  const pathname = usePathname();
  const layout = isWidePage(pathname) ? "wide" : "standard";
  const measure = guidanceAt(pathname) === undefined ? "prose" : "guidance";
  return (
    <div className={docsColumns({ layout })} data-layout={layout} data-measure={measure}>
      {children}
    </div>
  );
}
