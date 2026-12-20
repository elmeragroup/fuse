import { ruleTester } from "../rule-tester.ts";
import { noBareHas } from "./no-bare-has.ts";

ruleTester.run("no-bare-has", noBareHas, {
  valid: [
    'const item = "*:data-[slot=label]:has-[svg]:flex";',
    'const item = "*:[&[data-slot=label]:has(svg)]:flex";',
    'const row = "[:has(>svg)]:flex";',
    'const chip = "[:where(&:has(>:first-child_.truncate)>:first-child)]:min-w-0";',
    'const card = "[:where(&:not(:has(>[data-slot=card-footer]_[data-slot=button])))]:min-w-0";',
    'const row = "[&>[data-slot=label]:has(>svg)]:flex [&>li:has(:is(a,button))]:grid";',
    'const list = "[:where(:not(:has(>[data-orientation=horizontal]))>&)]:overflow-x-hidden!";',
    'const label = "[&>:has(svg)>.label]:truncate has-[>svg]:flex";',
    'const text = "A selector such as :has(>svg) in prose";',
  ],
  invalid: [
    {
      code: 'const label = "[&>:has(svg):after]:block";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const label = "[&>:has(svg)::after]:block";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const item = "*:[:has(>svg)]:flex";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const item = "*:[&:has(svg)]:flex";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const item = "**:[&:has(svg)]:flex";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const item = "*:has-[svg]:flex";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const chip = "[:where(&>:has(.truncate))]:min-w-0";',
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const item = <div className="flex md:[&_:has(>:is(svg,img))]:hidden" />;',
      errors: [{ messageId: "bare" }],
    },
    {
      code: "const row = `[&>:is(.label,:where(:has([data-slot=icon])))]:flex ${extra}`;",
      errors: [{ messageId: "bare" }],
    },
    {
      code: 'const label = "[&>*:has(+.label)]:truncate";',
      errors: [{ messageId: "bare" }],
    },
  ],
});
