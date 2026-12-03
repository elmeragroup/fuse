import { afterEach, beforeEach } from "vitest";

import { snapshotDocumentTheme } from "../../../packages/fuse/test/themed-browser-render";
import { documentAttributesOf, stampAttributes } from "../src/document-theme";

/**
 * Stamps `<html>` with fkas/private at dense density before each test, as the page's host does,
 * and restores what was there after it. React Fuse's `renderThemed` scopes the same theme.
 */
export function stampDocumentPerTest(): void {
  let restore: () => void = () => undefined;
  beforeEach(() => {
    restore = snapshotDocumentTheme();
    const attributes = documentAttributesOf("neutral-fkas-private", "dense");
    if (attributes === undefined) throw new Error("fkas/private is a legal theme");
    stampAttributes(document.documentElement, attributes);
  });
  afterEach(() => {
    restore();
    document.documentElement.removeAttribute("data-density");
  });
}
