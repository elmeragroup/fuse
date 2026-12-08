import { ruleTester } from "../rule-tester.ts";
import { noEffectTypeAssertion } from "./no-effect-type-assertion.ts";

ruleTester.run("no-effect-type-assertion", noEffectTypeAssertion, {
  valid: [
    'const sizes = ["sm", "md"] as const;',
    { code: 'const sizes = <const>["sm", "md"];', filename: "sizes.ts" },
    "const part = styled(element, recipe) satisfies ReturnType<B['attr']>;",
    "const value = maybe ?? fallback;",
  ],
  invalid: [
    {
      // `styled.ts`'s own shape before the bridge held it, written in a part module.
      code: 'return element.attrs(attributes) as ReturnType<B["attr"]>;',
      errors: [{ messageId: "assertion" }],
    },
    { code: "const node = built as View.Element<Msg, R>;", errors: [{ messageId: "assertion" }] },
    { code: "const out = value as unknown;", errors: [{ messageId: "assertion" }] },
    { code: "const out = <T>value;", filename: "part.ts", errors: [{ messageId: "assertion" }] },
    {
      // A chain reports each cast.
      code: "const out = (value as unknown) as T;",
      errors: [{ messageId: "assertion" }, { messageId: "assertion" }],
    },
  ],
});
