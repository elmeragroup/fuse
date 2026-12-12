import { resolve } from "node:path";

import { ruleTester } from "../rule-tester.ts";
import { redeclaredProps } from "./redeclared-props.ts";

const base = `type Base = {
  href?: string | undefined;
  /** Whether the panel is visible.
   * @default false
   */
  open?: boolean | undefined;
};`;

const filename = resolve(import.meta.dirname, "../../../../packages/fuse/src/components/probe.tsx");

ruleTester.run("redeclared-props", redeclaredProps, {
  valid: [
    `${base} type Props = Base & {\n/** Destination. */ href?: Base["href"] };`,
    `${base} type Props = Base & {\n/** Destination. */ href?: string | undefined };`,
    `${base} function Panel({open: visible = false}: Omit<Base,"open"> & {\n/** Visible. */ open?: Base["open"] }) {}`,
    "type Base = { href?: string }; type Props = Base & {\n/** Destination. */ href?: string };",
  ],
  invalid: [
    {
      filename,
      code: `import type { BadgeProps as Base } from "./badge/badge";
        export type WrapperProps = Omit<Base, "size"> & {
          /** The text size. */
          size?: Base["size"];
        };
        function Wrapper({size}: WrapperProps) {}`,
      errors: [{ messageId: "missingDefault" }],
    },
    {
      filename,
      code: `import type { ComponentProps } from "react";
        import { Tabs } from "@base-ui/react/tabs";
        type Anchor = ComponentProps<"a"> & {
          /** The destination. */
          href?: string;
        };
        function Chip({size = 12}: { size?: number }) { return null; }
        function Wrapped(props: ComponentProps<typeof Chip> & {
          /** Size in pixels. */
          size?: number;
        }) {}
        type Primitive = ComponentProps<typeof Tabs.List>;
        function List({activateOnFocus}: Omit<Primitive, "activateOnFocus"> & {
          /** Whether focus selects the tab. */
          activateOnFocus?: Primitive["activateOnFocus"];
        }) {}`,
      errors: [{ messageId: "narrowed" }, { messageId: "missingDefault" }, { messageId: "missingDefault" }],
    },
    {
      code: `type Base = { size?: number };
        function BaseView({size = 12}: Base) {}
        function Wrapper(props: Base & {
          /** Size in pixels. */
          size?: Base["size"];
        }) {}`,
      errors: [{ messageId: "missingDefault" }],
    },
    {
      code: `${base} type Props = Omit<Base, "href"> & {\n/** Destination. */ href?: string };`,
      errors: [{ messageId: "narrowed" }],
    },
    {
      code: `${base} type Props = Base & {\n/** Destination. */ href?: "home" | undefined };`,
      errors: [{ messageId: "narrowed" }],
    },
    {
      code: `${base} type Props = Omit<Base, "open"> & {\n/** Visible. */ open?: Base["open"] }; function Panel({open}: Props) {}`,
      errors: [{ messageId: "missingDefault" }],
    },
  ],
});
