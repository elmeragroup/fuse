import type * as Html from "effect/ui/html/Html";
import { AlertDialog as KitAlertDialog } from "effect/ui/kit";
import type { AlertDialogParts as KitAlertDialogParts } from "effect/ui/kit";

import { AlertDialog } from "../../src/alert-dialog";
import type { AlertDialogParts } from "../../src/alert-dialog";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// AlertDialog takes the kit's options and returns the kit call's own result, and a view written
// against the kit's parts compiles against AlertDialog's. Oracle: the kit's own signature.
const options = {
  props: { open: true },
  view: (parts: KitAlertDialogParts) =>
    h.div.children(
      parts.trigger(h.button).children("Delete"),
      parts
        .portal(h.div)
        ?.children(
          parts.backdrop(h.div),
          parts
            .popup(h.div)
            .children(
              parts.title(h.h2).children("Delete the order?"),
              parts.description(h.p).children("It cannot be undone."),
              parts.close(h.button).children("Cancel")
            )
        )
    ),
};
AlertDialog(h, options) satisfies ReturnType<typeof KitAlertDialog<"pressed", never, never>>;
KitAlertDialog(h, options);

// Its parts are Dialog's, guard and trigger slot aside, so they take the same options and keep the
// consumer's builder type, requirements included.
declare const parts: AlertDialogParts<"pressed">;
declare const storeDiv: TagBuilder<"pressed", "Store", "div">;
declare const storeButton: TagBuilder<"pressed", "Store", "button">;
parts.backdrop(h.div, { backdropBlur: false });
parts.popup(h.div, { size: "sm" }).children("Body");
// An alert dialog has no header part; `content` draws its header.
export const noHeader: Exactly<Extract<keyof AlertDialogParts<"pressed">, "header">, never> = true;
export const popupKeepsRequirements: Exactly<
  ReturnType<typeof parts.popup<typeof storeDiv>>,
  typeof storeDiv
> = true;
export const triggerKeepsRequirements: Exactly<
  ReturnType<typeof parts.trigger<typeof storeButton>>,
  typeof storeButton
> = true;
