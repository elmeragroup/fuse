import type * as Html from "effect/ui/html/Html";

import type { TagBuilder } from "../../src/internal/styled";
import { TableHead, TableRoot, VerticalTableHeader, VerticalTableKey } from "../../src/table";

declare const h: Html.H<"pressed">;

// No kit module: `TableRoot` returns the consumer's `<table>` builder, so the consumer chains its
// sections on it, and the polymorphic parts keep the tag they are given. Oracle: React Fuse's part
// elements and `render` replacements.
TableRoot(h) satisfies TagBuilder<"pressed", never, "table">;
TableHead(h) satisfies TagBuilder<"pressed", never, "th">;
VerticalTableKey(h, { element: h.th }) satisfies TagBuilder<"pressed", never, "th">;
VerticalTableHeader({ element: h.h3 }) satisfies TagBuilder<"pressed", never, "h3">;
// @ts-expect-error -- a key is a cell, `td` or `th`.
VerticalTableKey(h, { element: h.div });
