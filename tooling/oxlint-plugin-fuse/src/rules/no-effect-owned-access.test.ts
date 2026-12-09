import { ruleTester } from "../rule-tester.ts";
import { noEffectOwnedAccess } from "./no-effect-owned-access.ts";

const VIEW = "import * as View from 'effect/ui/View';";

ruleTester.run("no-effect-owned-access", noEffectOwnedAccess, {
  valid: [
    "const own = (h) => h.div.ownerDocument;",
    "const id = (element) => element.elementAttrs.id;",
    "const { handlers, mount } = node;",
    "const owned = layers.length;",
    "node[key];",
    // A record of Fuse's own with an `owned` field is no builder.
    "const ownedRows = (rows) => rows.filter((row) => row.owned);",
    "const row = { owned: true }; const mine = row.owned;",
    "const { owned } = { owned: true };",
    // A parameter typed as something else.
    "type Row = { readonly owned: boolean }; const mine = (row: Row) => row.owned;",
    // A local function's result is no builder, whatever it takes.
    "const rowOf = (element) => rows.get(element); const mine = (options) => rowOf(options.element).owned;",
    // A kit type that holds no builder.
    "import type { ButtonProps } from 'effect/ui/kit'; const mine = (props: ButtonProps) => props.owned;",
  ],
  invalid: [
    {
      // Accordion's panel before the pilot: it found its own layer by reading the stack.
      code: "const panel = (root, layer) => root.forward((node) => node.owned?.includes(layer) === true ? node : root);",
      errors: [{ messageId: "owned" }],
    },
    {
      code: `${VIEW} const inner = (element) => View.build(element, []).owned.at(-1);`,
      errors: [{ messageId: "owned" }],
    },
    { code: 'const layers = (options) => options.element["owned"];', errors: [{ messageId: "owned" }] },
    { code: "const layers = (h) => h.div.owned;", errors: [{ messageId: "owned" }] },
    {
      code: "const layers = (options) => { const { owned } = options.element; return owned; };",
      errors: [{ messageId: "owned" }],
    },
    {
      code: `${VIEW} const layers = (input) => { const { owned: layers } = View.toNode(input); return layers; };`,
      errors: [{ messageId: "owned" }],
    },
    {
      // A parameter typed as a builder, through a renamed namespace import.
      code: "import type * as V from 'effect/ui/View'; const layers = (b: V.ElementBuilder<never>) => b.owned;",
      errors: [{ messageId: "owned" }],
    },
    {
      code: "import type { ButtonElement } from 'effect/ui/kit'; const layers = (b: ButtonElement<never>) => b.owned;",
      errors: [{ messageId: "owned" }],
    },
    {
      code: "import type { TagBuilder } from './internal/styled'; const layers = ({ owned }: TagBuilder<never, never, 'div'>) => owned;",
      errors: [{ messageId: "owned" }],
    },
    {
      // A builder Effect UI's constructor made, and a `const` typed as a builder.
      code: `${VIEW} const layers = () => new View.ElementBuilder("div").owned;`,
      errors: [{ messageId: "owned" }],
    },
    {
      code: `${VIEW} const layers = () => { const b: View.ElementBuilder<never> = make(); return b.owned; };`,
      errors: [{ messageId: "owned" }],
    },
    {
      // A parameter typed as one of the view helper's builders.
      code: "import type * as Html from 'effect/ui/html/Html'; function layers<Msg>(b: Html.H<Msg>[\"button\"]) { return b.owned; }",
      errors: [{ messageId: "owned" }],
    },
    {
      // A kit part and a bridge helper return the builder they take.
      code: "import { styled } from './internal/styled'; const layers = (options) => styled(options.element, 'x').owned;",
      errors: [{ messageId: "owned" }],
    },
    {
      code: "const layers = (menu, options) => menu.item({ element: options.element }).owned;",
      errors: [{ messageId: "owned" }],
    },
    {
      // A builder the bridge made from a tag name.
      code: "import { decorativeElement } from './internal/styled'; const layers = () => decorativeElement('span').owned;",
      errors: [{ messageId: "owned" }],
    },
  ],
});
