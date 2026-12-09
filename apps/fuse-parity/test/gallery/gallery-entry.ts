// The gallery's entry shape and the helpers that build one, shared by the registry and its
// chart entries.
import type { ThemeInput } from "@elmeragroup/fuse/theme";

/** What a React oracle returns: its container, which the gallery moves into the React column. */
export type Rendered = { readonly host: HTMLElement };

/** What an Effect fixture returns: its container, in the parent the gallery passed. */
export type Mounted = { readonly host: HTMLElement };

/** One state of a component: how each renderer draws it. */
export type GalleryState = {
  readonly name: string;
  /**
   * Whether the state draws one renderer at a time on the page, for a modal or a page-fixed part
   * such as a Dialog or a Sidebar, where two at once would fight over focus, inert and the frame.
   */
  readonly page: boolean;
  /** Renders React Fuse's side under a ThemeScope. */
  readonly react: (theme: ThemeInput) => Rendered;
  /** Mounts Fuse for Effect UI's side into `parent`. It follows the document's theme. */
  readonly effect: (parent: HTMLElement) => Mounted;
};

/** One component in the sidebar. */
export type GalleryEntry = {
  /** The URL hash that selects it, such as `date-picker`. */
  readonly id: string;
  readonly label: string;
  readonly states: ReadonlyArray<GalleryState>;
};

export const entry = (id: string, label: string, ...states: ReadonlyArray<GalleryState>): GalleryEntry => ({
  id,
  label,
  states,
});

/** A state with no options. */
export const only = (
  name: string,
  react: (theme: ThemeInput) => Rendered,
  effect: (parent: HTMLElement) => Mounted,
  page = false
): GalleryState => ({ name, page, react, effect });

/** One state per option object, each drawn by the same pair. */
export const each = <O>(
  react: (options: O, theme: ThemeInput) => Rendered,
  effect: (options: O, parent: HTMLElement) => Mounted,
  states: ReadonlyArray<readonly [string, O]>,
  page = false
): ReadonlyArray<GalleryState> =>
  states.map(([name, options]) => ({
    name,
    page,
    react: (theme) => react(options, theme),
    effect: (parent) => effect(options, parent),
  }));
