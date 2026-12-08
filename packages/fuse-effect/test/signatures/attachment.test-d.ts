import type * as Html from "effect/ui/html/Html";
import type { ScrollArea as KitScrollArea } from "effect/ui/kit";

import type { AttachmentGroup, AttachmentGroupParts, AttachmentParts } from "../../src/attachment";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;
declare const attachment: AttachmentParts<"pressed">;
declare const group: AttachmentGroupParts;

// The group returns the kit scroll area's own call. Oracle: the kit's return type.
declare const drawn: ReturnType<typeof AttachmentGroup<"pressed">>;
declare const kit: ReturnType<typeof KitScrollArea<"pressed">>;
true satisfies Exactly<typeof drawn, typeof kit>;
// No kit module for one attachment: each part returns the consumer's builder with its own tag.
attachment.root(h.div) satisfies TagBuilder<"pressed", never, "div">;
attachment.trigger(h.a) satisfies TagBuilder<"pressed", never, "a">;
// @ts-expect-error -- an icon-only action needs its name.
attachment.action({});
// A group's item keeps the builder it takes, a root or a wrapper of any tag, requirements included.
declare const storeLi: TagBuilder<"pressed", "Store", "li">;
group.item(attachment.root(h.div)) satisfies TagBuilder<"pressed", never, "div">;
group.item(storeLi) satisfies typeof storeLi;
