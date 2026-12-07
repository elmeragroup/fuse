import type * as Html from "effect/ui/html/Html";

import type { TagBuilder } from "../../src/internal/styled";
import type { TimelineListParts } from "../../src/timeline-list";

declare const h: Html.H<"pressed">;
declare const list: TimelineListParts<"pressed">;

// No kit module: each part takes the consumer's builder and returns it with its own tag, as the
// kit's headless parts do. Oracle: React Fuse's part elements.
list.root(h.ol) satisfies TagBuilder<"pressed", never, "ol">;
list.item(h.li, { status: "complete", statusLabel: "Done" }) satisfies TagBuilder<"pressed", never, "li">;
list.title(h.h4) satisfies TagBuilder<"pressed", never, "h4">;
list.time(h.time, { date: new Date(0) }) satisfies TagBuilder<"pressed", never, "time">;
// @ts-expect-error -- React Fuse allows `statusLabel` only with a `status`, and so does the item.
list.item(h.li, { statusLabel: "Done" });
// @ts-expect-error -- a title is a heading.
list.title(h.div);
