import type * as Html from "effect/ui/html/Html";

import { Carousel } from "../../src/carousel";
import type {
  CarouselEvents,
  CarouselIndexReason,
  CarouselOrientation,
  CarouselParts,
} from "../../src/carousel";
import type { Exactly } from "./same-signature";

// The kit has no Carousel, so these cases hold the constraints React Fuse's carousel.test-d.tsx
// checks, in the shape the Effect parts take: a required name, the two orientations, a required
// autoplay delay, an indicator's required page, icon-only edges, and the state the parts carry.
// Oracle: React Fuse's own type cases.
declare const h: Html.H<"paged">;
declare const parts: CarouselParts<"paged">;

/** The builder `h.<tag>.class(...)` returns. */
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "paged",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

const view = (carousel: CarouselParts<"paged">) => carousel.root(h.div);

Carousel(h, { label: "Offers", props: { index: 0 }, view });
Carousel(h, { labelledBy: "offers-heading", props: { index: 0, orientation: "vertical" }, view });
// @ts-expect-error -- a carousel region needs a name.
Carousel(h, { props: { index: 0 }, view });
// @ts-expect-error -- an undefined name is no name.
Carousel(h, { label: undefined, props: { index: 0 }, view });
// @ts-expect-error -- the orientation is horizontal or vertical.
Carousel(h, { label: "Offers", props: { index: 0, orientation: "diagonal" }, view });
// @ts-expect-error -- rotation needs its delay, which has no default.
Carousel(h, { label: "Offers", props: { index: 0, autoplay: {} }, view });

export const orientations: Exactly<CarouselOrientation, "horizontal" | "vertical"> = true;
export const reasons: Exactly<
  CarouselIndexReason,
  "scroll" | "previous" | "next" | "indicator" | "autoplay"
> = true;
export const requested: Exactly<
  Extract<CarouselEvents, { readonly _tag: "RequestedIndex" }>["index"],
  number
> = true;

parts.root(h.div.class("x")) satisfies El<"div">;
parts.viewport(h.div.class("x")) satisfies El<"div">;
parts.slide(h.div.class("x")) satisfies El<"div">;
parts.indicator({ element: h.button.class("x"), index: 0 }) satisfies El<"button">;
parts.previous({ element: h.button, size: "icon" }) satisfies El<"button">;
parts.autoplay({ element: h.button, startLabel: "Play", stopLabel: "Pause" }) satisfies El<"button">;

// @ts-expect-error -- an indicator needs its page.
parts.indicator({ element: h.button });
// @ts-expect-error -- an indicator is a button.
parts.indicator({ element: h.a, index: 0 });
// @ts-expect-error -- the edges are icon-only squares.
parts.next({ element: h.button, size: "lg" });

export const state: Exactly<
  Pick<
    CarouselParts<"paged">,
    "index" | "pageCount" | "canPrevious" | "canNext" | "rotating" | "orientation"
  >,
  {
    readonly index: number;
    readonly pageCount: number;
    readonly canPrevious: boolean;
    readonly canNext: boolean;
    readonly rotating: boolean;
    readonly orientation: CarouselOrientation;
  }
> = true;
