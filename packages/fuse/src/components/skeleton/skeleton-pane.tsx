"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactElement, ReactNode } from "react";

import { measurePane, watchPane } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane";
import type { PaneWatch, SkeletonPaneElements } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane";
import { BONES_ATTRIBUTE, GHOST_ATTRIBUTE } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";

import { PaneExclusion } from "./skeleton-reveal-exclusion";

const GHOST_MARKER = { [GHOST_ATTRIBUTE]: "" } as const;
const BONES_MARKER = { [BONES_ATTRIBUTE]: "" } as const;

/**
 * The skeleton pane, which is package-private. It holds the content rendered unseen in the
 * normal flow, so it takes exactly the content's space, and a layer of bones measured from it.
 * Neither is exposed to assistive technology or reachable by keyboard, and the ghost is excluded
 * from forms and overlays.
 * The bones follow the ghost through each commit, a resize, a change inside the ghost that leaves
 * its size alone, an image loading and the document's fonts changing.
 *
 * @param props - The stand-in content to draw, the ref the reveal tracks its panes with, and
 *   whether the pane is on its way out, in which case it is not measured again.
 * @returns The skeleton pane, with `data-slot="skeleton-reveal-skeleton"`.
 */
export function SkeletonPane({
  standIn,
  paneRef,
  leaving,
}: {
  standIn: ReactNode;
  paneRef: (element: HTMLDivElement | null) => void;
  leaving: boolean;
}): ReactElement {
  const skeletonRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const watchRef = useRef<PaneWatch | null>(null);

  const elements = (): SkeletonPaneElements | null => {
    const skeleton = skeletonRef.current;
    const ghost = ghostRef.current;
    const layer = layerRef.current;
    return skeleton === null || ghost === null || layer === null ? null : { skeleton, ghost, layer };
  };

  // Every commit can change the ghost's layout, so the bones follow it before the browser paints.
  // The commit that replaces the skeleton runs this before the swap marks it leaving, so that one
  // is skipped by the prop: its bones are about to fade as they stand.
  useLayoutEffect(() => {
    const pane = elements();
    if (leaving || pane === null) return;
    measurePane(pane);
    // The measure has read this commit's changes to the ghost, so their records schedule no second.
    watchRef.current?.takeRecords();
  });

  // What changes the ghost without a commit of this pane: its size, a part's own state changing
  // its text, an image loading or the document's fonts changing. Each schedules one measure for
  // the next frame.
  useEffect(() => {
    const pane = elements();
    if (pane === null) return undefined;
    const watch = watchPane(pane, { measureMutationsAtOnce: false });
    watchRef.current = watch;
    return () => {
      watch.stop();
      watchRef.current = null;
    };
    // Mount only: the layout effect above covers each commit.
  }, []);

  return (
    <div
      ref={(element) => {
        skeletonRef.current = element;
        paneRef(element);
      }}
      data-slot="skeleton-reveal-skeleton"
      aria-hidden="true"
      inert
      // Out of scroll anchoring, as the content panes are while a swap is under way: a root scrolled
      // when a pane is inserted before another keeps its scroll, so a leaving pane stays where it
      // stood.
      className="pointer-events-none relative select-none [overflow-anchor:none]">
      {/* Layout-transparent, so the content lays out right in the pane as it does in the content
          pane: a percentage height or width resolves against the same boxes in both. */}
      <div ref={ghostRef} data-slot="skeleton-reveal-ghost" {...GHOST_MARKER} className="contents">
        <PaneExclusion excluded="ghost">{standIn}</PaneExclusion>
      </div>
      <div ref={layerRef} data-slot="skeleton-reveal-bones" {...BONES_MARKER} className="absolute inset-0" />
    </div>
  );
}
