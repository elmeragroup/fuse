import type * as Html from "effect/ui/html/Html";

import { Alert } from "../../src/alert";

declare const h: Html.H<"pressed">;

// The kit has no Alert. With no element the title returns `h.h3`'s builder and the body `h.div`'s,
// and with one each returns that element's own builder. Oracle: the tag's builder type.
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "pressed",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

Alert.Title(h) satisfies El<"h3">;
Alert.Title(h, { element: h.h2 }) satisfies El<"h2">;
Alert.Description(h) satisfies El<"div">;
Alert.Description(h, { element: h.p }) satisfies El<"p">;

// An `element` that may be `undefined` returns the default tag's builder or the element's.
declare const wide: boolean;
Alert.Title(h, { element: wide ? h.h2 : undefined }) satisfies El<"h3"> | El<"h2">;
Alert.Description(h, { element: wide ? h.p : undefined }) satisfies El<"div"> | El<"p">;
// @ts-expect-error -- the union is not the default tag's builder alone.
Alert.Title(h, { element: wide ? h.h2 : undefined }) satisfies El<"h3">;

// @ts-expect-error -- the title is a heading element.
Alert.Title(h, { element: h.p });
