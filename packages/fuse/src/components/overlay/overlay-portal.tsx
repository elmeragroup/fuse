"use client";

import type { ComponentType, ReactElement, ReactNode, RefObject } from "react";

import { useOverlayExcluded } from "../../internal/overlay-exclusion";
import { useAwaitedContainer, useResolvedPortalContainer } from "../../theme/theme-scope-container";
import type { OverlayContainerProps } from "./overlay-props";

let detachedElement: HTMLElement | undefined;

/**
 * A ref to an element outside the document, where a portal renders while its container is missing.
 * Base UI reads a container ref in a layout effect, so the server never creates the element.
 */
const outsideDocument: RefObject<HTMLElement | null> = {
  get current() {
    detachedElement ??= document.createElement("div");
    return detachedElement;
  },
};

function AwaitContainer(): null {
  useAwaitedContainer();
  return null;
}

/**
 * The package-private portal. It resolves the target, shows nothing while the target is missing,
 * and never falls back to `document.body`.
 *
 * While a container ref has never held an element, the portal renders outside the document, with a
 * timer that reads the ref. The timer runs as long as Base UI mounts the portal's children: always
 * for a toast viewport, and while any other overlay is open. A Select, and a Combobox or Autocomplete
 * without `items`, keeps them mounted from the first focus or press of its trigger, so its timer
 * also runs on after a close.
 *
 * The overlay's content renders there too, because Base UI ends a close only on a mounted popup. It
 * mounts again in the container. Until the container arrives or the overlay closes, the page
 * behaves as if the overlay showed:
 *
 * - A press on the page does not close a Dialog, Sheet or Command. Escape does, and so does its
 *   trigger.
 * - A menu or Select locks the page's scroll, as a Dialog, Sheet or Command does.
 * - A Dialog, Sheet, Command, Combobox or Autocomplete hides the rest of the page from assistive
 *   technology.
 * - Tab from the trigger of a non-modal overlay stops on invisible focus guards before the next
 *   control.
 *
 * The same holds for an overlay opened after its container has left the document.
 */
export function OverlayPortal({
  portal: Portal,
  container,
  keepMounted,
  children,
}: {
  portal: ComponentType<{
    container?: HTMLElement | RefObject<HTMLElement | null>;
    keepMounted?: boolean;
    children?: ReactNode;
  }>;
  container?: OverlayContainerProps["container"];
  /**
   * Whether the portal's node stays mounted while the popup is closed, so a close moves no node
   * after the scope's last child and restyles nothing beside the popup.
   */
  keepMounted?: boolean;
  children: ReactNode;
}): ReactElement | null {
  const resolved = useResolvedPortalContainer(container);
  const excluded = useOverlayExcluded();
  if (resolved === null) {
    if (excluded || container === undefined) {
      return null;
    }
    return (
      <Portal container={outsideDocument}>
        {children}
        <AwaitContainer />
      </Portal>
    );
  }
  // Only a portal asked to stay mounted gets the prop, so no portal sees one it doesn't take.
  if (keepMounted === true) {
    return (
      <Portal container={resolved} keepMounted>
        {children}
      </Portal>
    );
  }
  return <Portal container={resolved}>{children}</Portal>;
}
