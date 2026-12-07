"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { createPortal } from "react-dom";

import { measurePane, watchPane } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane";
import type { PaneWatch, SkeletonPaneElements } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane";
import { BONES_ATTRIBUTE, GHOST_ATTRIBUTE } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";

import { PaneExclusion } from "./skeleton-reveal-exclusion";

const GHOST_MARKER = { [GHOST_ATTRIBUTE]: "" } as const;
const BONES_MARKER = { [BONES_ATTRIBUTE]: "" } as const;

/**
 * Resets an element's own properties inline and drops its box, so it passes on what its parent
 * inherits and nothing a host's rule gives it. `all` leaves out `direction` and `unicode-bidi`, so
 * they are reset on their own.
 */
const resetWithoutBox = (element: HTMLElement): void => {
  element.style.setProperty("all", "unset");
  element.style.setProperty("display", "contents");
  element.style.setProperty("direction", "inherit");
  element.style.setProperty("unicode-bidi", "normal");
};

/** A private form around a ghost, and the element inside it that the ghost's content renders into. */
type PrivateForm = { readonly form: HTMLFormElement; readonly container: HTMLDivElement };

/**
 * A form and an element in it, made outside React, for a ghost to render its content into. A
 * radio's group is the radios of its form owner that share its name, so the ghost's radios join no
 * live group. React inserts the content into the inner element while it is detached, and the
 * ghost's ref attaches the form before the content's layout effects run, so a checked copy is in
 * its own group as it connects. The inner element keeps React's check of nested forms out of the
 * content, which may hold forms of its own.
 *
 * Each resets its own properties and drops its box, inline, which outranks a host's own rule for
 * its forms, such as `.checkout form`. Such a rule's padding, overflow, line height or direction
 * would otherwise change the ghost the bones are measured from. A custom property, a `::before` or
 * `::after`, or an `!important` declaration in such a rule still applies, as does a rule for what a
 * form holds, such as `.checkout form p`. The form cancels a submit the content asks of it, through
 * `requestSubmit()` or `submit()`, so neither navigates the page.
 *
 * @returns The form and its inner element, neither taking a box.
 */
const makePrivateForm = (): PrivateForm => {
  const form = document.createElement("form");
  resetWithoutBox(form);
  form.addEventListener("submit", (event) => event.preventDefault());
  // `submit()` fires no event, so the form's own method does nothing.
  form.submit = () => undefined;
  const container = document.createElement("div");
  resetWithoutBox(container);
  form.append(container);
  return { form, container };
};

/**
 * The skeleton pane, which is package-private. It holds the content rendered unseen in the
 * normal flow, so it takes exactly the content's space, and a layer of bones measured from it.
 * Neither is exposed to assistive technology or reachable by keyboard, and the ghost is excluded
 * from forms and overlays.
 * The bones follow the ghost through each commit, a resize, a change inside the ghost that leaves
 * its size alone, an image loading and the document's fonts changing.
 *
 * A pane the client renders draws its ghost in a private form, so a checked radio in it never
 * unchecks a live radio of its name. A pane rendered on the server, or hydrated from server HTML,
 * draws its ghost in place, because the HTML parser drops a nested form.
 *
 * @param props - The stand-in content to draw, the ref the reveal tracks its panes with, whether
 *   the pane is on its way out, in which case it is not measured again, and whether the render is
 *   on the server or hydrates its markup.
 * @returns The skeleton pane, with `data-slot="skeleton-reveal-skeleton"`.
 */
export function SkeletonPane({
  standIn,
  paneRef,
  leaving,
  served,
}: {
  standIn: ReactNode;
  paneRef: (element: HTMLDivElement | null) => void;
  leaving: boolean;
  served: boolean;
}): ReactElement {
  // Fixed for the pane's life, so a hydrated pane never moves its content into a form later.
  const [ownForm] = useState(() => (served ? null : makePrivateForm()));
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

  const ghost = <PaneExclusion excluded="ghost">{standIn}</PaneExclusion>;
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
      <div
        ref={(element) => {
          ghostRef.current = element;
          if (element !== null && ownForm !== null && ownForm.form.parentNode !== element) {
            element.append(ownForm.form);
          }
        }}
        data-slot="skeleton-reveal-ghost"
        {...GHOST_MARKER}
        className="contents">
        {ownForm === null ? ghost : null}
      </div>
      <div ref={layerRef} data-slot="skeleton-reveal-bones" {...BONES_MARKER} className="absolute inset-0" />
      {/* After the ghost, so the ghost's ref has attached the form before the content's layout
          effects run. */}
      {ownForm === null ? null : createPortal(ghost, ownForm.container)}
    </div>
  );
}
