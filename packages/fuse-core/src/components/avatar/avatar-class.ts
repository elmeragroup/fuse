import { cn } from "@elmeragroup/fuse-core/styles/cn";

/**
 * The Avatar root: the 32px `muted` circle that clips the image and centers the initials, set at
 * 14px Medium in `muted-foreground`. A consumer's `size-*` class, which Avatar merges after it,
 * replaces its `size-8`. It is not exported from `@elmeragroup/fuse/avatar`.
 */
export const avatarRootClass = cn(
  "text-sm font-medium inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted align-middle text-muted-foreground select-none"
);

/**
 * Stack classes for `Avatar.Group`. `:where()` wraps the whole parent-and-child selector, so the
 * group's ring rule scores zero specificity and any explicit ring utility on a child avatar wins.
 *
 * Each avatar sits 4px under the next one, whose 2px ring covers 2px more. The fallback of every
 * avatar but the last pads its end by those 6px, so its initials center in the 26px that stay
 * visible. The padding is logical, so it mirrors in a right-to-left row. Every fallback in the
 * group sets its initials at 6/7 of the root's size, 12px on the 14px root, and on one line, so
 * three letters such as MJC (26px) fit the visible part. An em size follows a consumer's `text-*`
 * class on a root. The group overlaps each avatar by 4px, not 8px, because an 8px overlap would
 * leave 22px visible, and two wide letters such as MW measure 26px at 14px.
 */
export const avatarGroupClass = cn(
  "flex -space-x-1 [:where(&_[data-slot=avatar-fallback])]:text-[length:0.857em] [:where(&_[data-slot=avatar-fallback])]:whitespace-nowrap [:where(&>*)]:ring-2 [:where(&>*)]:ring-background [:where(&>*:not(:last-child)_[data-slot=avatar-fallback])]:pe-1.5"
);

/** The Avatar image, which fills the circle and covers it, cropping what overflows. */
export const avatarImageClass = cn("size-full object-cover");

/** The Avatar fallback, which fills the circle and centers its initials. */
export const avatarFallbackClass = cn("flex size-full items-center justify-center");
