import { ruleTester } from "../rule-tester.ts";
import { noEffectElementBuilderCheck } from "./no-effect-element-builder-check.ts";

const VIEW = "import * as View from 'effect/ui/View';";
const HTML = "import * as Html from 'effect/ui/html/Html';";

ruleTester.run("no-effect-element-builder-check", noEffectElementBuilderCheck, {
  valid: [
    'return builderTag(element) === "a" ? guardAriaDisabled(drawn) : drawn;',
    "const key = builderKey(element);",
    "if (!isHTMLElement(node)) return;",
    "cause instanceof Error;",
    `${VIEW} value instanceof View.Something;`,
    // A local class of the same name is not Effect UI's.
    "class ElementBuilder {} const local = value instanceof ElementBuilder;",
    "const View = { ElementBuilder: class {} }; const local = value instanceof View.ElementBuilder;",
    // A local function of the same name is not Effect UI's.
    "const isElementBuilder = (value) => value.tag !== undefined; isElementBuilder(element);",
    // An unbound `Html` names no import.
    "const isButton = (element) => element instanceof Html.Element;",
  ],
  invalid: [
    {
      // Tabs before the sweep: it narrowed the consumer's builder to read its tag.
      code: `${VIEW} return element instanceof View.ElementBuilder && element.tag === "a" ? guardAriaDisabled(drawn) : drawn;`,
      errors: [{ messageId: "check", data: { name: "View.ElementBuilder" } }],
    },
    {
      code: `${VIEW} const container = element instanceof View.ContainerBuilder;`,
      errors: [{ messageId: "check", data: { name: "View.ContainerBuilder" } }],
    },
    {
      // The public guard narrows the consumer's builder exactly as `instanceof` does.
      code: `${VIEW} return View.isElementBuilder(element) && element.tag === "a" ? guardAriaDisabled(drawn) : drawn;`,
      errors: [{ messageId: "guard", data: { name: "View.isElementBuilder" } }],
    },
    {
      code: "import { isElementBuilder as isBuilder } from 'effect/ui/View'; isBuilder(element);",
      errors: [{ messageId: "guard", data: { name: "View.isElementBuilder" } }],
    },
    {
      code: "import { ElementBuilder } from 'effect/ui/View'; element instanceof ElementBuilder;",
      errors: [{ messageId: "check", data: { name: "View.ElementBuilder" } }],
    },
    {
      // A renamed import is still Effect UI's class.
      code: "import { ElementBuilder as EB } from 'effect/ui/View'; element instanceof EB;",
      errors: [{ messageId: "check", data: { name: "View.ElementBuilder" } }],
    },
    {
      code: "import * as V from 'effect/ui/View'; element instanceof V['ContainerBuilder'];",
      errors: [{ messageId: "check", data: { name: "View.ContainerBuilder" } }],
    },
    {
      // The combobox field's box before the sweep: it narrowed to Html's builder class.
      code: `${HTML} const isButton = (element) => element instanceof Html.Element;`,
      errors: [{ messageId: "check", data: { name: "Html.Element" } }],
    },
    {
      code: "import { Html as H } from 'effect/ui/html'; element instanceof H.Element;",
      errors: [{ messageId: "check", data: { name: "Html.Element" } }],
    },
    {
      code: "import { VoidElement as Void } from 'effect/ui/html/Html'; element instanceof Void;",
      errors: [{ messageId: "check", data: { name: "Html.VoidElement" } }],
    },
    {
      // The guard passed as a callback checks each item it is given.
      code: `${VIEW} const builders = items.filter(View.isElementBuilder);`,
      errors: [{ messageId: "guard", data: { name: "View.isElementBuilder" } }],
    },
    {
      code: "import { isElementBuilder } from 'effect/ui/View'; const builders = items.filter(isElementBuilder);",
      errors: [{ messageId: "guard", data: { name: "View.isElementBuilder" } }],
    },
  ],
});
