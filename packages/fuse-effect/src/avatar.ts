/**
 * Fuse's Avatar for Effect UI: the kit's `Avatar`, its root, image and fallback drawn from Fuse's
 * avatar classes, and `AvatarGroup`, the row that overlaps them.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component over `root`, `image` and `fallback`, with the image's source and
 *   `fallbackDelay` in `props`. It returns the kit call's own result. React Fuse's Avatar is a
 *   namespace of Base UI's parts, with the source on `Avatar.Image`.
 * - Parts: `avatar`, `avatar-image` and `avatar-fallback`, as React Fuse writes them, with the
 *   `avatar` skeleton part on the root. `image` and `fallback` keep the kit's signatures and return
 *   `undefined` while hidden. `AvatarGroup` has no kit module: it takes the consumer's `h.div` and
 *   returns it as the `avatar-group` row.
 * - Loading: the kit loads the source through the host's `HtmlImages.Images` and draws the image
 *   once it has loaded. Until then, or when it fails, the fallback shows after `fallbackDelay`, as
 *   Base UI's does. On the server the image never loads, so the fallback shows.
 * - Forms and focus: none. An avatar is not interactive.
 * - Classes: a consumer class chained on a part, before or after it, wins over a conflicting class
 *   of Fuse's, so a `size-*` class on the root replaces its 32px size, as React Fuse's `className`
 *   does.
 *
 * **Decided differences from React Fuse**
 *
 * - The source is `props.src` on the avatar, where React Fuse takes it on `Avatar.Image`: the kit
 *   loads the image before it draws the image part. The kit writes the source attributes on the
 *   image itself, so a `src` chained on the image's builder is replaced.
 * - No `onLoadingStatusChange`. The parts carry the kit's `imageLoadingStatus` instead.
 * - No `className` callback of the avatar's state: chain a class from `imageLoadingStatus`.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Avatar as KitAvatar } from "effect/ui/kit";
import type { AvatarImg, AvatarSpan } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  avatarFallbackClass,
  avatarGroupClass,
  avatarImageClass,
  avatarRootClass,
} from "@elmeragroup/fuse-core/components/avatar/avatar-class";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The kit avatar's parts, with `root`, `image` and `fallback` drawn from Fuse's classes. */
export type AvatarParts = Component.Headless.Parts<typeof KitAvatar>;

/**
 * Options for a Fuse avatar: the kit's, with a `view` over the styled parts.
 *
 * @template Msg - The message the avatar's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 */
export type AvatarOptions<Msg, RV, RF> = Omit<Parameters<typeof KitAvatar<Msg, RV, RF>>[1], "view"> & {
  /**
   * The avatar's whole view: the root, with the image and the fallback inside it. Give the image an
   * `alt`, the person's name or `""` when the name shows beside the avatar, and the fallback the
   * person's initials.
   */
  readonly view: (parts: AvatarParts) => View.Content<NoInfer<Msg>, RV>;
};

/**
 * Fuse's Avatar drawn on the kit's avatar. It returns the kit call's own result.
 *
 * @template Msg - The message the avatar's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options and the `view`.
 * @returns The kit avatar.
 */
export const Avatar = <Msg, RV = never, RF = never>(h: Html.H<Msg>, options: AvatarOptions<Msg, RV, RF>) => {
  const { view, ...kit } = options;
  return KitAvatar<Msg, RV, RF>(h, {
    ...kit,
    view: (parts) =>
      view({
        ...parts,
        root: <M, R = never>(element: AvatarSpan<M, R>): AvatarSpan<M, R> =>
          parts.root(
            styled(element, avatarRootClass, { "data-slot": "avatar", "data-skeleton-part": "avatar" })
          ),
        image: <M, R = never>(element: AvatarImg<M, R>): AvatarImg<M, R> | undefined =>
          parts.image(styled(element, avatarImageClass, { "data-slot": "avatar-image" })),
        fallback: <M, R = never>(element: AvatarSpan<M, R>): AvatarSpan<M, R> | undefined =>
          parts.fallback(styled(element, avatarFallbackClass, { "data-slot": "avatar-fallback" })),
      }),
  });
};

/**
 * A row of overlapping avatars on the consumer's `h.div`. The row overlaps the avatars and rings
 * each in the background color, so they need no negative margin or ring of their own. A ring class
 * on one avatar wins over the row's. The row sets each fallback's initials on one line at 6/7 of the
 * root's text size, and centers them in the part of the avatar that the next one leaves visible.
 *
 * @template Msg - The message the row's content sends.
 * @template R - The element's requirements.
 * @param element - The consumer's `h.div`.
 * @returns The `<div>` builder, to chain the avatars on with `.children(...)`.
 */
export const AvatarGroup = <Msg, R = never>(element: TagBuilder<Msg, R, "div">): TagBuilder<Msg, R, "div"> =>
  styled(element, avatarGroupClass, { "data-slot": "avatar-group" });
