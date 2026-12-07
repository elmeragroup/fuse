import type * as Html from "effect/ui/html/Html";
import type { ScrollArea as KitScrollArea } from "effect/ui/kit";

import type { AttachmentGroup, AttachmentParts } from "../../src/attachment";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;
declare const attachment: AttachmentParts<"pressed">;

// The group returns the kit scroll area's own call. Oracle: the kit's return type.
declare const group: ReturnType<typeof AttachmentGroup<"pressed">>;
declare const kit: ReturnType<typeof KitScrollArea<"pressed">>;
true satisfies Exactly<typeof group, typeof kit>;
// No kit module for one attachment: each part returns the consumer's builder with its own tag.
attachment.root(h.div) satisfies TagBuilder<"pressed", never, "div">;
attachment.trigger(h.a) satisfies TagBuilder<"pressed", never, "a">;
// @ts-expect-error -- an icon-only action needs its name.
attachment.action({});
