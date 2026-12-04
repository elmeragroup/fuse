import type * as Html from "effect/ui/html/Html";
import { FileDrop as KitFileDrop } from "effect/ui/kit";

import { FileTrigger } from "../../src/file-trigger";

declare const h: Html.H<"picked" | "rejected">;

// FileTrigger takes the kit FileDrop's props and events, so a call the kit's FileDrop accepts
// compiles against FileTrigger with a view of its own. Oracle: the kit's own signature.
const kit = {
  props: { accept: ["image/*"], multiple: true, disabled: false },
  onEmit: { Picked: () => "picked" as const, Rejected: () => "rejected" as const },
};
KitFileDrop(h, { ...kit, view: (parts) => parts.trigger(h.button) });
FileTrigger(h, { ...kit, view: (parts) => parts.trigger(h.button).children("Attach") });

// React Fuse's `capture` and `directory` are props too, and a form's `name`, `files` and `required`
// are not, as React Fuse's FileTrigger takes none of them.
FileTrigger(h, {
  ...kit,
  props: { capture: "user", directory: true },
  view: (parts) => parts.trigger(h.button),
});
// @ts-expect-error -- no name
FileTrigger(h, { ...kit, props: { name: "files" }, view: (parts) => parts.trigger(h.button) });
