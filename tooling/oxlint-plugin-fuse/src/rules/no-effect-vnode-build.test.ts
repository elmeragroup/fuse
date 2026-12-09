import { ruleTester } from "../rule-tester.ts";
import { noEffectVnodeBuild } from "./no-effect-vnode-build.ts";

const part = "/repo/packages/fuse-effect/src/attachment.ts";
const VIEW = "import * as View from 'effect/ui/View';";

ruleTester.run("no-effect-vnode-build", noEffectVnodeBuild, {
  valid: [
    {
      code: "return styled(element, recipe).forward((node) => h.div.children(node));",
      filename: part,
    },
    { code: `${VIEW} const next = View.withContent(element, children);`, filename: part },
    // A local value named `View` is not Effect UI's.
    {
      code: "const View = { build: (node) => node }; const drawn = View.build(element);",
      filename: part,
    },
    { code: "const build = (node) => node; const drawn = build(element);", filename: part },
    { code: "import * as View from 'effect/ui/View';", filename: part },
  ],
  invalid: [
    {
      // AttachmentGroup before the pilot: it built each child to find the attachments in it.
      code: `${VIEW} const nodes = View.build(group, []).children;`,
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.build" } }],
    },
    {
      code: `${VIEW} const nodes = View.children(children);`,
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.children" } }],
    },
    {
      code: `${VIEW} const node = View.toNode(input);`,
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.toNode" } }],
    },
    {
      code: "import { build } from 'effect/ui/View';",
      filename: part,
      errors: [{ messageId: "build", data: { name: "build" } }],
    },
    {
      // A namespace import under another name, and a computed key.
      code: "import * as V from 'effect/ui/View'; const drawn = V.build(element, []);",
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.build" } }],
    },
    {
      // The `effect/ui` barrel's namespace, named or through the barrel's own namespace.
      code: "import { View as V } from 'effect/ui'; const drawn = V.build(element, []);",
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.build" } }],
    },
    {
      code: "import * as UI from 'effect/ui'; const node = UI.View.toNode(input);",
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.toNode" } }],
    },
    {
      // A builder passed as a callback.
      code: `${VIEW} const nodes = (inputs) => inputs.map(View.toNode);`,
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.toNode" } }],
    },
    {
      code: `${VIEW} const node = View["toNode"](input);`,
      filename: part,
      errors: [{ messageId: "build", data: { name: "View.toNode" } }],
    },
    {
      // The import and the call through its local name.
      code: "import { build as draw } from 'effect/ui/View'; const drawn = draw(element, []);",
      filename: part,
      errors: [
        { messageId: "build", data: { name: "build" } },
        { messageId: "build", data: { name: "View.build" } },
      ],
    },
    {
      code: "import { nodesOf, walkNodes } from './internal/view-tree';",
      filename: part,
      errors: [{ messageId: "tree" }],
    },
  ],
});
