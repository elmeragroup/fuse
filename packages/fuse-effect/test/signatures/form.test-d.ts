import type * as Html from "effect/ui/html/Html";
import { Form as KitForm } from "effect/ui/kit";

import { Form } from "../../src/form";
import type { FormParts } from "../../src/form";
import type { TagBuilder } from "../../src/internal/styled";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// Form takes the kit's options and returns the kit call's own result, and its view draws the kit's
// parts as the kit documents. Oracle: the kit's own signature.
const options = {
  view: (parts: Parameters<Parameters<typeof KitForm<"pressed", never, never>>[1]["view"]>[0]) =>
    parts.root(h.form).children(h.button.attr("type", "submit").children("Send")),
};
Form(h, options) satisfies ReturnType<typeof KitForm<"pressed", never, never>>;
KitForm(h, options);
Form(h, {
  view: (parts) => {
    // @ts-expect-error -- the kit's root is a `<form>`, and so is Form's.
    parts.root(h.div);
    return h.div;
  },
});

// The root keeps the consumer's builder type, requirements included, as the kit's does.
declare const parts: FormParts;
declare const storeForm: TagBuilder<"pressed", "Store", "form">;
export const rootKeepsRequirements: Exactly<
  ReturnType<typeof parts.root<typeof storeForm>>,
  typeof storeForm
> = true;
