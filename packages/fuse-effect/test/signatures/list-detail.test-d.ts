import type * as Html from "effect/ui/html/Html";

import type { TagBuilder } from "../../src/internal/styled";
import type {
  ListDetailDetailParts,
  ListDetailEvents,
  ListDetailParts,
  ListDetailSplit,
} from "../../src/list-detail";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;
declare const parts: ListDetailParts<"pressed">;
declare const detail: ListDetailDetailParts<"pressed">;

// No kit module: each part takes the consumer's builder and returns it with its own tag, so the
// consumer chains on it. Oracle: React Fuse's part elements, a `div` root and list, a heading title,
// and a close that renders only in the Sheet.
parts.root(h.div) satisfies TagBuilder<"pressed", never, "div">;
parts.list(h.div) satisfies TagBuilder<"pressed", never, "div">;
detail.title(h.h3) satisfies TagBuilder<"pressed", never, "h3">;
detail.close(h.button) satisfies TagBuilder<"pressed", never, "button"> | undefined;
// React Fuse's `ListDetailSplit`.
true satisfies Exactly<ListDetailSplit, "3xl" | "4xl" | "5xl" | "never">;
// The events stand for React Fuse's `onOpenChange(true)` and `onOpenChange(false)`.
true satisfies Exactly<ListDetailEvents["_tag"], "RequestedOpen" | "RequestedClose">;
// @ts-expect-error -- the title is a heading, so it takes no `div`.
detail.title(h.div);
// @ts-expect-error -- the root is a `div`.
parts.root(h.span);
