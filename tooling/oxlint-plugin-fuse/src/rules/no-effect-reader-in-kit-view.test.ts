import { ruleTester } from "../rule-tester.ts";
import { noEffectReaderInKitView } from "./no-effect-reader-in-kit-view.ts";

const drawer = "import { Drawer as KitDrawer } from 'effect/ui/kit';";
const field = "import { FieldFrame } from './internal/field-frame';";
const scope =
  "import { makeOverlayExclusionReader as makeScope } from './internal/overlay-exclusion'; const Scope = makeScope('Sheet');";
const html = "import * as Html from 'effect/ui/html/Html';";
const errors = [{ messageId: "reader" }];

ruleTester.run("no-effect-reader-in-kit-view", noEffectReaderInKitView, {
  valid: [
    `${field} ${scope} Scope(h, { view: () => FieldFrame(h, { view: frame => frame.draw(frame.member(h.input)) }) });`,
    `${drawer} ${scope} Scope(h, { view: () => KitDrawer(h, { view: drawer => draw(drawer) }) });`,
    `${drawer} ${html} const Layer = Html.component({ model }).make({ parts }); KitDrawer(h, { view: drawer => Layer(h, { view: () => draw(drawer) }) });`,
    `${scope} other(h, { view: () => Scope(h, {}) });`,
    `${drawer} ${scope} KitDrawer(h, { fallback: () => Scope(h, {}), view: Scope => Scope(h, {}) });`,
  ],
  invalid: [
    {
      code: `${field} ${scope} FieldFrame(h, { view: frame => frame.draw(Scope(h, { view: () => frame.member(h.input) })) });`,
      errors,
    },
    {
      code: `${drawer} ${scope} KitDrawer(h, { ...kit, view: drawer => Scope(h, { view: () => draw(drawer) }) });`,
      errors,
    },
    {
      code: `import * as Kit from 'effect/ui/kit'; import { makeLocaleReader } from './internal/locale-reader';
      const Locale = makeLocaleReader('Select'); const Select = Kit.makeSelect(options);
      const view = parts => layer(h, { view: () => Locale(h, { view: () => draw(parts) }) }); Select(h, { view });`,
      errors,
    },
    // A component imported from its kit module's own path.
    {
      code: `import { Drawer as KitDrawer } from 'effect/ui/kit/Drawer'; ${scope} KitDrawer(h, { view: drawer => Scope(h, { view: () => draw(drawer) }) });`,
      errors,
    },
    {
      code: `${drawer} import { OverlayDismissal as Dismiss } from './internal/overlay-exclusion';
      KitDrawer(h, { view: drawer => Dismiss(h, { view: () => draw(drawer) }) });`,
      errors,
    },
    ...["reads", "shares"].map((key) => ({
      code: `${drawer} ${html} const Reader = Html.component({ ${key}: config }).make(spec);
        KitDrawer(h, { view(drawer) { return Reader(h, { view: () => draw(drawer) }); } });`,
      errors,
    })),
    {
      code: `import { datePickerCore } from './internal/date-picker-core'; ${scope} datePickerCore(h, { view: picker => Scope(h, {}) });`,
      errors,
    },
    {
      code: `import { InlineNavigation } from './internal/inline-navigation'; ${scope} InlineNavigation(h, { view: inline => Scope(h, {}) });`,
      errors,
    },
  ],
});
