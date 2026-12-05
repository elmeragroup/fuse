import type * as Html from "effect/ui/html/Html";
import { ScrollArea as KitScrollArea } from "effect/ui/kit";

import { ScrollArea } from "../../src/scroll-area";
import type { ScrollAreaParts } from "../../src/scroll-area";
import type { KitParts, Same } from "./same-signature";

declare const h: Html.H<"pressed">;

type Parts = ScrollAreaParts<"pressed">;
type Kit = KitParts<typeof KitScrollArea>;

// The parts Fuse draws keep the kit's signatures. `scrollbar` adds Fuse's `type` to the kit's
// options, so a kit call compiles against it below.
export const scrollAreaPartsKeepTheKitsSignatures: [
  Same<Parts, Kit, "root">,
  Same<Parts, Kit, "viewport">,
  Same<Parts, Kit, "content">,
  Same<Parts, Kit, "corner">,
  Same<Parts, Kit, "hasOverflowY">,
] = [true, true, true, true, true];

// A view the kit accepts compiles against the wrapper too.
KitScrollArea(h, {
  view: (area) =>
    area
      .root(h.div)
      .children(
        area.viewport(h.div).children(area.content(h.div).children(h.p("Text"))),
        area.scrollbar({ element: h.div, thumb: h.div, orientation: "horizontal", keepMounted: true }),
        area.corner(h.div)
      ),
});
ScrollArea(h, {
  view: (area) =>
    area
      .root(h.div)
      .children(
        area.viewport(h.div).children(area.content(h.div).children(h.p("Text"))),
        area.scrollbar({ element: h.div, thumb: h.div, orientation: "horizontal", keepMounted: true }),
        area.corner(h.div),
        area.focusIndicator(h.span)
      ),
});

// The composite and Fuse's options.
ScrollArea(h, {
  orientation: "horizontal",
  type: "always",
  view: (area) => area.area(h.div.class("h-72"), h.p("Text")),
});
ScrollArea(h, {
  // @ts-expect-error -- the scrollbar types are React Fuse's.
  type: "never",
  view: (area) => area.area(h.div),
});
// @ts-expect-error -- the focus indicator is a `<span>`, as in React Fuse.
ScrollArea(h, { view: (area) => area.focusIndicator(h.div) });
