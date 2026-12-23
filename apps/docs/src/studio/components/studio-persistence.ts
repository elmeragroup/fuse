"use client";

import { useEffect, useEffectEvent, useRef } from "react";

import { usePathname } from "next/navigation";

import { themeSlug } from "@elmeragroup/fuse/theme";
import { Toast } from "@elmeragroup/fuse/toast";

import type { EditAction, StudioDocument } from "../lib/edits";
import { hasEdits } from "../lib/edits";
import { decodeShare, encodeShare, isShareFragment } from "../lib/share-codec";
import type { ShareEncoding } from "../lib/share-codec";

/** The studio's one autosave key, versioned with the share format it holds. */
const AUTOSAVE_KEY = "fuse-studio-v1";

/** How long the hash and the autosave wait for edits to settle before they are written. */
const WRITE_DELAY_MS = 300;

/**
 * How long the hash follows the address after a navigation. The router writes its own history
 * entry in a later commit, which drops the hash or brings back an older one.
 */
const FOLLOW_MS = 1000;

/**
 * The studio's toasts. A module manager, so the persistence effects can toast before the
 * provider's viewport mounts; it queues the calls and replays them once it connects.
 */
export const studioToasts = Toast.createToastManager();

function readAutosave(): string | null {
  try {
    return window.localStorage.getItem(AUTOSAVE_KEY);
  } catch {
    return null;
  }
}

function writeAutosave(text: string | undefined): void {
  try {
    if (text === undefined) {
      window.localStorage.removeItem(AUTOSAVE_KEY);
    } else {
      window.localStorage.setItem(AUTOSAVE_KEY, text);
    }
  } catch {
    // Storage may be full, blocked or absent; the share link still carries the edits.
  }
}

/** Tells the visitor why a session has no share text: the encoder refused it. */
export function toastUnshareable(reason: Extract<ShareEncoding, { ok: false }>["reason"]): void {
  studioToasts.add({
    type: "warning",
    title: reason === "too-large" ? "Too many edits to share" : "An edit cannot be shared",
    description:
      "The link and the saved session keep your last edits that fit. Reset some edits to share again.",
  });
}

/** Makes `text` the address's hash, or drops the hash when `text` is undefined, unless it already is. */
function writeHash(text: string | undefined): void {
  if (window.location.hash.slice(1) === (text ?? "")) {
    return;
  }
  const url = new URL(window.location.href);
  url.hash = text ?? "";
  // Next's patched `replaceState` dispatches a call without its private `__NA` marker as
  // `ACTION_RESTORE`, which cancels a page link the router is still loading. Passing the entry's
  // own state carries the marker through. Next source:
  // https://github.com/vercel/next.js/blob/v16.5.0/packages/next/src/client/components/app-router.tsx#L403-L419
  // Guarded by "finishes a page link that is loading when an edit writes its share link" in
  // apps/docs/test/studio/studio.browser.test.ts.
  window.history.replaceState(window.history.state, "", url);
}

/**
 * Runs the studio error page's `retry`. With `session: "discard"`, it first discards the saved
 * session, the autosave and the address's share hash, so a session whose edits break rendering
 * cannot break every reload too.
 *
 * @param retry - The error page's retry.
 * @param session - Whether the retry keeps or discards the saved session.
 */
export function retryStudio(retry: () => void, session: "keep" | "discard"): void {
  const url = new URL(window.location.href);
  if (session === "discard") {
    writeAutosave(undefined);
    url.hash = "";
  }
  // `writeHash` leaves Next's router holding an older hash, and the retry's refresh writes the
  // router's address back. A write without the `__NA` marker makes the router adopt `url` first.
  // It writes even when the visible address matches, since the router's may not, and no page link
  // is loading on the error page for it to cancel.
  window.history.replaceState(null, "", url);
  retry();
}

/** Tells the visitor why a share link changed nothing, and what the studio shows in its place. */
function toastUnreadableLink(outcome: string): void {
  studioToasts.add({
    type: "warning",
    title: "The link's edits could not be read",
    description: `It may be damaged or from an older studio. ${outcome}`,
  });
}

/** Tells the visitor that a share link's edits took the place of theirs, and how to get those back. */
function toastReplacedEdits(): void {
  studioToasts.add({
    title: "The link's edits are open",
    description: "Undo brings back the edits they replaced.",
  });
}

/**
 * Whether the visitor opened this address, rather than reloaded it or came back to it. The share
 * hash of a page that loads again is the tab's own session, not a link someone sent.
 */
function isOpenedAddress(): boolean {
  return performance
    .getEntriesByType("navigation")
    .some((entry) => entry instanceof PerformanceNavigationTiming && entry.type === "navigate");
}

function isPristine(document: StudioDocument, opening: StudioDocument): boolean {
  return themeSlug(document.theme) === themeSlug(opening.theme) && !hasEdits(document.overrides);
}

/**
 * Restores the edit session once on mount and keeps it saved. A share hash wins over the
 * autosave. A share link the visitor opened over other saved edits is one undo step from them,
 * and a toast says so. Share text in either that the share codec cannot read is ignored with a
 * toast, never a crash. A hash that is not share text, such as the `#overview` a docs search hit
 * carries, is a section anchor and is dropped without a toast. Each settled change rewrites the
 * hash with `history.replaceState`, so the share link is always the address, and the autosave
 * with the same text. A pristine session clears both. A session the share codec refuses, such as
 * one too large to share, writes neither: both keep the last good text, and a toast says so once
 * until the session fits again.
 *
 * A share link that arrives in the open tab, pasted into the address bar or picked from the
 * bookmarks, opens over the session as one undo step. A toast says so when it replaces edits. The
 * link of the session already on screen changes nothing.
 *
 * The session outlives the page, but a page link drops the hash, and Back or Forward brings back
 * the hash of an older entry. This hook remembers the last text it wrote, and after every
 * navigation it writes that text back wherever the address differs, or drops the hash once the
 * session is pristine. One owner covers every link: the Pages list, the phone's Sheet and the ⌘K
 * palette. A navigation shows as a new pathname, a Navigation API entry change, a `popstate`, or
 * a link click, which covers a click on the current page's row in browsers without that API.
 *
 * @param document - The session's current document.
 * @param opening - The document the session opens with before anything is restored.
 * @param dispatch - Loads a restored document into the session.
 */
export function useStudioPersistence(
  document: StudioDocument,
  opening: StudioDocument,
  dispatch: (action: EditAction) => void
): void {
  const restored = useRef(false);
  // Set from the restore's dispatch until the restored document commits. Until then `document` is
  // `opening` itself, which a write would record in place of the restored one, and on a slow
  // device that commit can land after the write delay.
  const restoring = useRef(false);
  const refused = useRef(false);
  // The share text the address carries: the last text written, or the one the session opened from.
  const shared = useRef<string | undefined>(undefined);
  const pathname = usePathname();

  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    const hash = isShareFragment(fragment) ? fragment : "";
    const linked = hash === "" ? undefined : decodeShare(hash);
    if (hash !== "" && linked === undefined) {
      toastUnreadableLink("The studio opened without them.");
    }
    const autosave = readAutosave();
    const saved = autosave === null ? undefined : decodeShare(autosave);
    if (linked === undefined && autosave !== null && saved === undefined) {
      studioToasts.add({
        type: "warning",
        title: "Your saved edits could not be read",
        description: "They may be from an older studio. The studio opened without them.",
      });
    }
    const loaded = linked ?? saved;
    if (linked !== undefined && saved !== undefined && autosave !== hash && isOpenedAddress()) {
      dispatch({ type: "replace", document: saved });
      dispatch({ type: "open", document: linked });
      toastReplacedEdits();
    } else if (loaded !== undefined) {
      dispatch({ type: "replace", document: loaded });
    }
    restoring.current = loaded !== undefined;
    // An opening share hash stays on the address until the first write; any other hash goes.
    shared.current = hash !== "" && loaded !== undefined ? hash : undefined;
    restored.current = true;
  }, [dispatch]);

  useEffect(() => {
    if (!restored.current) {
      return undefined;
    }
    if (restoring.current) {
      if (document === opening) {
        return undefined;
      }
      restoring.current = false;
    }
    const timer = window.setTimeout(() => {
      const encoded = isPristine(document, opening) ? undefined : encodeShare(document);
      if (encoded !== undefined && !encoded.ok) {
        if (!refused.current) {
          toastUnshareable(encoded.reason);
        }
        refused.current = true;
        return;
      }
      refused.current = false;
      const text = encoded?.text;
      shared.current = text;
      writeHash(text);
      writeAutosave(text);
    }, WRITE_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [document, opening]);

  useEffect(() => {
    if (restored.current) {
      writeHash(shared.current);
    }
  }, [pathname]);

  const openLink = useEffectEvent((text: string) => {
    const linked = decodeShare(text);
    if (linked === undefined) {
      toastUnreadableLink("Your edits have not changed.");
      return;
    }
    shared.current = text;
    // The link of the session on screen changes nothing, so it adds no step and keeps Redo.
    const current = encodeShare(document);
    if (current.ok && current.text === text) {
      return;
    }
    if (!isPristine(document, opening)) {
      toastReplacedEdits();
    }
    dispatch({ type: "open", document: linked });
  });

  useEffect(() => {
    let frame = 0;
    let until = 0;
    const step = (now: number) => {
      writeHash(shared.current);
      frame = now < until ? requestAnimationFrame(step) : 0;
    };
    // Each frame for a moment, so the hash lands after the router's own history update.
    const follow = () => {
      until = performance.now() + FOLLOW_MS;
      if (frame === 0) {
        frame = requestAnimationFrame(step);
      }
    };
    // Next's router and `writeHash` keep a state on every entry they write, so an entry without one
    // is a fragment the visitor just opened. Back or Forward to an older share hash carries one. The
    // write without a state makes the router give the entry its own, so a later Back or Forward to it
    // moves the page and does not open the link again.
    const onPopState = (event: PopStateEvent) => {
      const fragment = window.location.hash.slice(1);
      if (event.state === null && isShareFragment(fragment)) {
        window.history.replaceState(null, "", window.location.href);
        openLink(fragment);
      }
      follow();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]") !== null) {
        follow();
      }
    };
    const navigation = "navigation" in window ? window.navigation : undefined;
    window.addEventListener("popstate", onPopState);
    window.document.addEventListener("click", onClick);
    navigation?.addEventListener("currententrychange", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", onPopState);
      window.document.removeEventListener("click", onClick);
      navigation?.removeEventListener("currententrychange", follow);
    };
  }, []);
}
