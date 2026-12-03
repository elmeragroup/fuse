import { fileURLToPath } from "node:url";

import { ruleTester } from "../rule-tester.ts";
import { effectUiClasses } from "./effect-ui-classes.ts";

// Unit under test: the rule that runs shadcn's unknown-class check on Effect UI's `.class(...)`
// calls. Oracle: Tailwind's own vocabulary for fuse-effect's sheet, through shadcn's rule: `w-full`
// is a utility and `w-fll` is not.

/** A file in fuse-effect, so shadcn reads that package's `components.json` and stylesheet. */
const filename = fileURLToPath(new URL("../../../../packages/fuse-effect/src/probe.ts", import.meta.url));

/** A drawing in core, whose \`components.json\` names core's stylesheet. */
const art = fileURLToPath(new URL("../../../../packages/fuse-core/src/icons/art/probe.ts", import.meta.url));

ruleTester.run("effect-ui-classes", effectUiClasses, {
  valid: [
    { filename, code: 'h.div.class("w-full items-center");' },
    { filename, code: 'h.div.class(open ? "flex" : "hidden");' },
    // Another member call and a computed `class` are not Effect UI's class method.
    { filename, code: 'h.div.attr("w-fll");' },
    { filename, code: 'h.div["class"]("w-fll");' },
    { filename: art, code: 'svgArt({}, ["path", { class: "fill-secondary-soft", d: "M0 0" }]);' },
    { filename: art, code: 'svgArt({}, ["path", { fill: "w-fll" }]);' },
  ],
  invalid: [
    { filename, code: 'h.div.class("w-fll");', errors: 1 },
    { filename, code: 'h.div.attrs({ role: "note" }).class("flex w-fll");', errors: 1 },
    { filename, code: 'h.div.class(open ? "flex" : "itms-center");', errors: 1 },
    {
      filename: art,
      code: 'svgArt({}, ["path", { class: "fill-secondary-soft w-fll", d: "M0 0" }]);',
      errors: 1,
    },
    { filename: art, code: 'svgArt({}, ["path", { "class": "w-fll" }]);', errors: 1 },
    // A misspelled theme color, the only token, which the unknown-class rule leaves to the color rule.
    { filename: art, code: 'svgArt({}, ["path", { class: "fill-secondry-soft" }]);', errors: 1 },
    { filename, code: 'h.div.class("bg-primry");', errors: 1 },
  ],
});
