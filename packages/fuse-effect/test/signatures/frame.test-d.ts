import type * as Html from "effect/ui/html/Html";

import { Frame } from "../../src/frame";
import type { FrameLayout } from "../../src/frame";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// No kit module: each part returns the consumer's builder with its own tag, so the consumer chains
// on it. Oracle: React Fuse's part elements, a `div` root and panel, a `header` and a `footer`.
Frame.Root(h) satisfies TagBuilder<"pressed", never, "div">;
Frame.Panel(h) satisfies TagBuilder<"pressed", never, "div">;
Frame.Header(h) satisfies TagBuilder<"pressed", never, "header">;
Frame.Footer(h) satisfies TagBuilder<"pressed", never, "footer">;
// React Fuse's three layouts.
true satisfies Exactly<FrameLayout, "gutter" | "stacked" | "flush">;
// @ts-expect-error -- the header is a `header`, so it takes no `div`.
Frame.Header(h, { element: h.div });
