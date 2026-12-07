import { join } from "node:path";

import { ruleTester } from "../rule-tester.ts";
import { declaredDensityRole } from "./declared-density-role.ts";

/** The fixture that holds both rules' role tables. */
const fixtures = join(import.meta.dirname, "../fixtures");
const roles = join(fixtures, "part-roles.ts");
const options = [{ roles }];

ruleTester.run("declared-density-role", declaredDensityRole, {
  valid: [
    { code: '<button data-slot="button" />', options },
    { code: 'const props = { "data-slot": "card-header" };', options },
    { code: 'useRender({ state: { slot: "sidebar-group" } });', options },
    // A JSX `slot` is the HTML slot attribute, not a part.
    { code: '<Heading slot="title" />', options },
    // A slot chosen at runtime is the caller's to declare.
    { code: "<div data-slot={name} />", options },
    { code: '<div data-slot="probe" />', options, filename: "probe.test.tsx" },
    // Effect UI's builders: an object key and an `attr` call with a declared slot.
    { code: 'h.button.attrs({ "data-slot": "button" });', options },
    { code: 'h.div.attr("data-slot", "card-header");', options },
    // Another attribute, a computed name and a method other than `attr` write no slot.
    { code: 'h.div.attr("data-size", "chip");', options },
    { code: 'h.div.attr(name, "chip");', options },
    { code: 'h.div.prop("data-slot", "chip");', options },
  ],
  invalid: [
    { code: '<div data-slot="card-footer" />', options, errors: [{ messageId: "undeclared" }] },
    { code: '<div dataSlot={"chip"} />', options, errors: [{ messageId: "undeclared" }] },
    { code: 'useRender({ state: { slot: "badge" } });', options, errors: [{ messageId: "undeclared" }] },
    { code: 'h.div.attrs({ "data-slot": "chip" });', options, errors: [{ messageId: "undeclared" }] },
    { code: 'h.div.attr("data-slot", "chip");', options, errors: [{ messageId: "undeclared" }] },
    {
      code: '<div data-slot="button" />',
      options: [{ roles: join(fixtures, "missing.ts") }],
      errors: [{ messageId: "table" }],
    },
  ],
});
