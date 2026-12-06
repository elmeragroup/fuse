import { ruleTester } from "../rule-tester.ts";
import { readerFamily } from "./reader-family.ts";

const COMBOBOX = "/repo/packages/fuse-effect/src/combobox.ts";
const COMMAND = "/repo/packages/fuse-effect/src/command.ts";
const COMMAND_DIALOG = "/repo/packages/fuse-effect/src/internal/command-dialog.ts";

ruleTester.run("reader-family", readerFamily, {
  valid: [
    { code: 'const LocaleReader = makeLocaleReader("Combobox");', filename: COMBOBOX },
    { code: 'export const LocaleReader = makeLocaleReader("Combobox");', filename: COMBOBOX },
    { code: 'const Reader = exclusion.makeOverlayExclusionReader("Combobox.Popup");', filename: COMBOBOX },
    { code: 'const LocaleReader = makeLocaleReader("CommandDialog");', filename: COMMAND_DIALOG },
    // The factory's own declaration names no family.
    {
      code: "export const makeLocaleReader = (family) => Html.component({ name: `Fuse${family}LocaleReader` });",
      filename: COMBOBOX,
    },
    // Other calls are out of scope.
    { code: "const reader = makeReaderFor(family);", filename: COMBOBOX },
  ],
  invalid: [
    {
      // command-dialog.ts's reader: an unkeyed Command and CommandDialog at one path.
      code: 'const LocaleReader = makeLocaleReader("CommandDialog");',
      filename: COMMAND,
      errors: [{ messageId: "family", data: { factory: "makeLocaleReader", family: "Command" } }],
    },
    {
      // A part's suffix without the delimiter reads as another module's family.
      code: 'const Reader = makeItemGroupReader("ComboboxPopup");',
      filename: COMBOBOX,
      errors: [{ messageId: "family" }],
    },
    {
      code: 'const Reader = makeItemGroupReader("Combobox.");',
      filename: COMBOBOX,
      errors: [{ messageId: "family" }],
    },
    {
      // Item.Root and Item.Separator, and every locale reader, before this rule: one shared component.
      code: 'const LocaleReader = makeLocaleReader("Shared");',
      filename: COMBOBOX,
      errors: [{ messageId: "family", data: { factory: "makeLocaleReader", family: "Combobox" } }],
    },
    {
      // Another module's family: an unkeyed Combobox and Autocomplete at one path again.
      code: 'const LocaleReader = makeLocaleReader("Autocomplete");',
      filename: COMBOBOX,
      errors: [{ messageId: "family" }],
    },
    {
      code: "const LocaleReader = makeLocaleReader(family);",
      filename: COMBOBOX,
      errors: [{ messageId: "family" }],
    },
    {
      code: "const LocaleReader = makeLocaleReader(`Combobox`);",
      filename: COMBOBOX,
      errors: [{ messageId: "family" }],
    },
    {
      code: 'const LocaleReader = makeLocaleReader("Command");',
      filename: COMMAND_DIALOG,
      errors: [{ messageId: "family", data: { factory: "makeLocaleReader", family: "CommandDialog" } }],
    },
    {
      // Made in a render: a new component on every call.
      code: 'const Combobox = (h) => makeLocaleReader("Combobox")(h, {});',
      filename: COMBOBOX,
      errors: [{ messageId: "scope" }],
    },
    {
      code: 'let LocaleReader = makeLocaleReader("Combobox");',
      filename: COMBOBOX,
      errors: [{ messageId: "scope" }],
    },
  ],
});
