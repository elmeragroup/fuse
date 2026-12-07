import { ruleTester } from "../rule-tester.ts";
import { noRealmInstanceof } from "./no-realm-instanceof.ts";

ruleTester.run("no-realm-instanceof", noRealmInstanceof, {
  valid: [
    "if (!isHTMLElement(node)) return;",
    'if (!isHTMLElementNamed(node, "fieldset")) return;',
    // core's own check reads the constructor from the node's window.
    "const view = target.ownerDocument?.defaultView; target instanceof view.HTMLElement;",
    "element instanceof View.ElementBuilder;",
    "element instanceof Html.Element;",
    "cause instanceof Error;",
    "value instanceof Map;",
    "value instanceof globalThis.Map;",
    "value instanceof globalThis.Temporal.ZonedDateTime;",
  ],
  invalid: [
    {
      // The press-release helper before this rule took the member form: in a frame it skipped the id check.
      code: "event instanceof globalThis.PointerEvent;",
      errors: [{ messageId: "realm", data: { name: "PointerEvent" } }],
    },
    {
      code: "node instanceof window.HTMLElement;",
      errors: [{ messageId: "realm", data: { name: "HTMLElement" } }],
    },
    { code: "node instanceof self.Element;", errors: [{ messageId: "realm", data: { name: "Element" } }] },
    {
      // SkeletonReveal's fieldset mount before this rule: in a frame it returned before `Isolated`.
      code: "if (!(node instanceof HTMLFieldSetElement)) return Effect.void;",
      errors: [{ messageId: "realm", data: { name: "HTMLFieldSetElement" } }],
    },
    {
      code: "if (!(node instanceof HTMLElement)) return Effect.void;",
      errors: [{ messageId: "realm", data: { name: "HTMLElement" } }],
    },
    { code: "target instanceof Element;", errors: [{ messageId: "realm", data: { name: "Element" } }] },
    { code: "target instanceof Node;", errors: [{ messageId: "realm", data: { name: "Node" } }] },
    { code: "root instanceof ShadowRoot;", errors: [{ messageId: "realm", data: { name: "ShadowRoot" } }] },
    { code: "root instanceof Document;", errors: [{ messageId: "realm", data: { name: "Document" } }] },
    {
      code: "icon instanceof SVGSVGElement;",
      errors: [{ messageId: "realm", data: { name: "SVGSVGElement" } }],
    },
    {
      code: "event instanceof KeyboardEvent;",
      errors: [{ messageId: "realm", data: { name: "KeyboardEvent" } }],
    },
    {
      code: "event instanceof PointerEvent;",
      errors: [{ messageId: "realm", data: { name: "PointerEvent" } }],
    },
  ],
});
