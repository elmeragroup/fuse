import type * as Html from "effect/ui/html/Html";

import { AspectRatio } from "../../src/aspect-ratio";

declare const h: Html.H<"pressed">;

// AspectRatio takes the `<div>` React Fuse draws and one of its seven ratios.
AspectRatio(h.div, { ratio: "16:9" }).children(h.img.attr("alt", ""));
// @ts-expect-error -- a ratio outside the set takes an `aspect-*` class instead.
AspectRatio(h.div, { ratio: "5:4" });
// @ts-expect-error -- the frame is a `<div>`.
AspectRatio(h.span, { ratio: "1:1" });
