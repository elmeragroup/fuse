import type * as Html from "effect/ui/html/Html";
import { Avatar as KitAvatar } from "effect/ui/kit";

import { Avatar, AvatarGroup } from "../../src/avatar";
import type { AvatarParts } from "../../src/avatar";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

type Kit = KitParts<typeof KitAvatar>;

// The parts Fuse draws keep the kit's signatures.
export const avatarPartsKeepTheKitsSignatures: [
  Same<AvatarParts, Kit, "root">,
  Same<AvatarParts, Kit, "image">,
  Same<AvatarParts, Kit, "fallback">,
  Same<AvatarParts, Kit, "imageLoadingStatus">,
] = [true, true, true, true];

// A view the kit accepts compiles against the wrapper too.
KitAvatar(h, {
  props: { src: "/ada.png" },
  view: (avatar) =>
    avatar
      .root(h.span)
      .children(avatar.image(h.img.attr("alt", "Ada")), avatar.fallback(h.span)?.children("AL")),
});
Avatar(h, {
  props: { src: "/ada.png" },
  view: (avatar) =>
    avatar
      .root(h.span)
      .children(avatar.image(h.img.attr("alt", "Ada")), avatar.fallback(h.span)?.children("AL")),
});

// The group is a `<div>`, as in React Fuse.
AvatarGroup(h.div);
// @ts-expect-error -- the group is a `<div>`.
AvatarGroup(h.span);
