/**
 * Fuse's Form for Effect UI: the kit's `Form`, its root marked as Fuse's.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a headless component whose `root` takes the consumer's `<form>`.
 * - Parts: `form`, as React Fuse writes it.
 * - Forms: this follows Effect UI, a decided difference. The root writes `novalidate`, every submit
 *   emits `Submitted` with the named controls and prevents the browser's submission, and the
 *   consumer validates in `update` with `Validation`; `required` is a `Validation` rule. React Fuse
 *   leaves the browser's constraint checks on and blocks an invalid submit.
 * - Focus: after a submit the kit focuses the first control with `aria-invalid="true"`, as React
 *   Fuse's Form focuses its first invalid field.
 * - A dialog drawn inside a `<form>` belongs to it, since the kit's portal stays in place: Enter in
 *   a dialog field submits the form. React Fuse moves the popup out to its theme scope.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import { Form as KitForm } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { attributed } from "./internal/styled";

/** The parts a Fuse form gives its `view`: the kit form's, under its names and signatures. */
export type FormParts = Component.Headless.Parts<typeof KitForm>;

/**
 * Fuse's Form drawn on the kit's form. It returns the kit call's own result. The `view` closure
 * gets the kit's parts with `root` writing `data-slot="form"`.
 *
 * @template Msg - The message the form's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit's options.
 * @returns The kit form.
 */
export const Form = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: Parameters<typeof KitForm<Msg, RV, RF>>[1]
) => {
  const { view, ...kit } = options;
  return KitForm<Msg, RV, RF>(h, {
    ...kit,
    view: (form) => {
      const root: FormParts["root"] = View.wrapPart(
        form.root,
        <B extends View.PartTarget<"form">>(element: B): ReturnType<B["attr"]> =>
          form.root(attributed(element, { "data-slot": "form" }))
      );
      return view({ ...form, root });
    },
  });
};
