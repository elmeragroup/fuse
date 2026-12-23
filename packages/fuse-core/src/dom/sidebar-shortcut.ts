/**
 * Sidebar's keyboard shortcut and the cookie a page Sidebar keeps its open state in, shared by
 * both renderers.
 */
import { isTextEntry } from "@elmeragroup/fuse-core/dom/text-entry";

/**
 * The cookie a page Sidebar writes its open state to. Keep the colon, because the funnel
 * `layout.tsx` reads `cookieStore.get("sidebar:state")` on the server for the first paint, so the
 * shadcn template's underscore name would break it without an error.
 */
export const SIDEBAR_COOKIE_NAME = "sidebar:state";
/** Cookie lifetime in seconds: seven days. */
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
/**
 * The key that toggles the sidebar together with the platform's command modifier, ⌘ or `metaKey`
 * on Apple platforms, where Ctrl+B moves the caret, and Ctrl or `ctrlKey` elsewhere.
 */
export const SIDEBAR_KEYBOARD_SHORTCUT = "b";

/** Apple platforms, where ⌘ is the command modifier and Ctrl+B moves the caret back. */
const APPLE_PLATFORM = /mac|iphone|ipad|ipod/iu;

/**
 * Whether a keydown is the sidebar shortcut: B with the platform's command modifier alone, not
 * already handled by another listener, not mid-composition and not typed into a text field, so
 * an editor's own ⌘B for bold and the caret keys keep working. It reads the field from the
 * event's composed path, so a field inside an open shadow root keeps its keys too, and reads the
 * platform per event, so a server render never touches `navigator`. The repeats of a held shortcut
 * match as well, so the caller can cancel them. Toggle only when `event.repeat` is `false`.
 *
 * @param event - The keydown.
 * @returns `true` when the keydown is the shortcut.
 */
export function isSidebarShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) {
    return false;
  }
  if (event.key !== SIDEBAR_KEYBOARD_SHORTCUT) {
    return false;
  }
  const apple = APPLE_PLATFORM.test(navigator.platform);
  const hasCommandModifier = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  // A listener outside a shadow root sees its host as the target, so the path names the field.
  return hasCommandModifier && !isTextEntry(event.composedPath()[0] ?? event.target);
}
