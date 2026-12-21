import type * as Html from "effect/ui/html/Html";
import { Dialog as KitDialog } from "effect/ui/kit";

import { Dialog } from "../../src/dialog";
import type { DialogParts } from "../../src/dialog";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// Dialog takes the kit's options and returns the kit call's own result, and a view written against
// the kit's parts compiles against Dialog's. Oracle: the kit's own signature.
const options = {
  props: { open: true },
  view: (parts: Parameters<Parameters<typeof KitDialog<"pressed", never, never>>[1]["view"]>[0]) =>
    h.div.children(
      parts.trigger(h.button).children("Open"),
      parts
        .portal(h.div)
        ?.children(
          parts.backdrop(h.div),
          parts
            .popup(h.div)
            .children(
              parts.title(h.h2).children("Terms"),
              parts.description(h.p).children("Read them."),
              parts.close(h.button).children("Close")
            )
        )
    ),
};
Dialog(h, options) satisfies ReturnType<typeof KitDialog<"pressed", never, never>>;
KitDialog(h, options);

// The parts Fuse adds take their options beside the consumer's builder, and keep its type,
// requirements included, as the kit's parts do.
declare const parts: DialogParts<"pressed">;
declare const storeDiv: TagBuilder<"pressed", "Store", "div">;
declare const storeButton: TagBuilder<"pressed", "Store", "button">;
parts.backdrop(h.div, { backdropBlur: false });
parts.popup(h.div, { size: "lg" }).children("Body");
// @ts-expect-error -- the popup's width is one of the recipe's sizes.
parts.popup(h.div, { size: "huge" });
// @ts-expect-error -- the kit's popup is a `<div>`, and so is Dialog's.
parts.popup(h.section);
// @ts-expect-error -- the kit's title is a heading, and so is Dialog's.
parts.title(h.p);
export const popupKeepsRequirements: Exactly<
  ReturnType<typeof parts.popup<typeof storeDiv>>,
  typeof storeDiv
> = true;
export const backdropKeepsRequirements: Exactly<
  ReturnType<typeof parts.backdrop<typeof storeDiv>>,
  typeof storeDiv | undefined
> = true;
export const closeKeepsRequirements: Exactly<
  ReturnType<typeof parts.close<typeof storeButton>>,
  typeof storeButton
> = true;

// The footer takes its options beside the consumer's `div` and keeps its requirements, as the other
// parts Fuse adds do.
parts.footer(h.div, { showCloseButton: true, closeLabel: "Done" }).children("Body");
parts.footer(h.div).children("Body");
// @ts-expect-error -- the footer is a `<div>`, as React Fuse's `Dialog.Footer` is.
parts.footer(h.section);
export const footerKeepsRequirements: Exactly<
  ReturnType<typeof parts.footer<"Store">>,
  typeof storeDiv
> = true;

// A dialog's parts for one message pass where a wider message's parts are expected, as on main,
// so a helper written for a view's whole message type takes a narrower view's parts.
declare const openParts: DialogParts<"open">;
const readsOpen = (dialog: DialogParts<"open" | "save">): boolean => dialog.open;
readsOpen(openParts);
