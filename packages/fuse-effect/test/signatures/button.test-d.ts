import type * as Html from "effect/ui/html/Html";
import { Button as KitButton } from "effect/ui/kit";

import { Button } from "../../src/button";

declare const h: Html.H<"pressed">;

// The kit's options default to `{}`, and so do Button's.
KitButton(h);
Button(h);
