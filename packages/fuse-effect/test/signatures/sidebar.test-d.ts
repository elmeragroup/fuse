import type * as Html from "effect/ui/html/Html";
import type { ButtonElement } from "effect/ui/kit";

import { Sidebar } from "../../src/sidebar";
import type { SidebarParts } from "../../src/sidebar";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"toggled">;
declare const parts: SidebarParts<"toggled">;

const onEmit = { Toggled: () => "toggled" as const, ToggledMobile: () => "toggled" as const };

// The trigger is Fuse's Button, so it returns the kit Button's builder. Oracle: the kit's own type.
true satisfies Exactly<ReturnType<typeof parts.trigger<never>>, ButtonElement<"toggled", never>>;
// A menu row is a `<button>` or a link, as React Fuse's is through `render`.
parts.menuButton(h.a);
parts.menuButton(h.button);
// @ts-expect-error -- a menu row is a `<button>` or an `<a>`, not a `<div>`.
parts.menuButton(h.div);
// @ts-expect-error -- the rail is a `<button>`.
parts.rail(h.div);
// @ts-expect-error -- the consumer's model owns both open states, so `openMobile` is required.
Sidebar(h, { props: { open: true }, onEmit, view: () => h.div });
// @ts-expect-error -- a request is the consumer's message, so `onEmit` is required.
Sidebar(h, { props: { open: true, openMobile: false }, view: () => h.div });
