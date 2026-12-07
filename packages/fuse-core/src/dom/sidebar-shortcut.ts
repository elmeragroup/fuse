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

/** One keydown, as the sidebar shortcut reads it. */
export type SidebarShortcutPress = {
  /** The key's value, such as `b`. */
  readonly key: string;
  /** Whether ⌘ or the Windows key is held. */
  readonly meta: boolean;
  /** Whether Ctrl is held. */
  readonly ctrl: boolean;
  /** Whether Alt or Option is held. */
  readonly alt: boolean;
  /** Whether Shift is held. */
  readonly shift: boolean;
  /** Whether an input method is composing text. */
  readonly composing: boolean;
  /** Whether another listener already canceled the event's default. */
  readonly handled: boolean;
  /** Whether the press was typed into a text field or editable content. */
  readonly textEntry: boolean;
};

/**
 * Whether the browser runs on an Apple platform, where ⌘ is the command modifier. It reads
 * `navigator.platform` per call, so a server render never touches `navigator`.
 *
 * @returns `true` on macOS and iOS.
 */
export function isApplePlatform(): boolean {
  return APPLE_PLATFORM.test(navigator.platform);
}

/**
 * Whether a keydown is the sidebar shortcut: B with the platform's command modifier alone, not
 * already handled by another listener, not mid-composition and not typed into a text field, so
 * an editor's own ⌘B for bold and the caret keys keep working.
 *
 * @param press - The keydown.
 * @param apple - Whether the platform is Apple's, where ⌘ is the command modifier.
 * @returns `true` when the press toggles the sidebar.
 */
export function isSidebarShortcutPress(press: SidebarShortcutPress, apple: boolean): boolean {
  if (press.handled || press.composing || press.alt || press.shift) {
    return false;
  }
  if (press.key !== SIDEBAR_KEYBOARD_SHORTCUT) {
    return false;
  }
  const hasCommandModifier = apple ? press.meta && !press.ctrl : press.ctrl && !press.meta;
  return hasCommandModifier && !press.textEntry;
}

/**
 * Whether a DOM keydown is the sidebar shortcut, as `isSidebarShortcutPress` reads it on this
 * platform.
 *
 * @param event - The keydown.
 * @returns `true` when the press toggles the sidebar.
 */
export function isSidebarShortcut(event: KeyboardEvent): boolean {
  return isSidebarShortcutPress(
    {
      key: event.key,
      meta: event.metaKey,
      ctrl: event.ctrlKey,
      alt: event.altKey,
      shift: event.shiftKey,
      composing: event.isComposing,
      handled: event.defaultPrevented,
      textEntry: isTextEntry(event.target),
    },
    isApplePlatform()
  );
}
