import type * as Html from "effect/ui/html/Html";

import { FrameFooter, FrameHeader, FramePanel, FrameRoot } from "../../src/frame";
import type { FrameLayout } from "../../src/frame";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// No kit module: each part returns the consumer's builder with its own tag, so the consumer chains
// on it. Oracle: React Fuse's part elements, a `div` root and panel, a `header` and a `footer`.
FrameRoot(h) satisfies TagBuilder<"pressed", never, "div">;
FramePanel(h) satisfies TagBuilder<"pressed", never, "div">;
FrameHeader(h) satisfies TagBuilder<"pressed", never, "header">;
FrameFooter(h) satisfies TagBuilder<"pressed", never, "footer">;
// React Fuse's three layouts.
true satisfies Exactly<FrameLayout, "gutter" | "stacked" | "flush">;
// @ts-expect-error -- the header is a `header`, so it takes no `div`.
FrameHeader(h, { element: h.div });
