import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { FormsAnatomy } from "./demos/forms-anatomy";

const HREF = "/patterns/forms";

/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function FormsPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id="when-to-use">When to use</h2>
      <ul>
        <li>
          Use <Link href="/components/form">Form</Link> with Field-based controls whenever people fill in
          several values and submit them together.
        </li>
        <li>
          For a single search box, use <Link href="/components/search-field">SearchField</Link> on its own. It
          needs no submit button.
        </li>
        <li>
          For a setting that applies the moment it changes, use a{" "}
          <Link href="/components/switch">Switch</Link> without a form, and confirm the change with a{" "}
          <Link href="/components/toast">Toast</Link>.
        </li>
      </ul>

      <DemoFrame section="patterns" slug="forms" id="anatomy" title="Anatomy" file="forms-anatomy.tsx">
        <FormsAnatomy />
      </DemoFrame>
      <p>
        Submit the form: the meter point ID has 14 digits, so its error appears under it, and editing the
        field clears the error. The parts, top to bottom:
      </p>
      <ol>
        <li>
          <strong>Label.</strong> Always visible, above its control. A placeholder is not a label.
        </li>
        <li>
          <strong>Description.</strong> Explains a format, or why you ask. TextField&apos;s{" "}
          <code>description</code> renders it as <code>Field.Description</code>.
        </li>
        <li>
          <strong>Error.</strong> Directly under its control, saying how to fix the problem.
        </li>
        <li>
          <strong>Optional marker.</strong> Mark the few optional fields in the label, not the many required
          ones.
        </li>
        <li>
          <strong>Actions.</strong> One primary action after the last field, then the secondary one.
        </li>
      </ol>

      <h2 id={BEHAVIOUR_ID}>Behaviour</h2>
      <p>
        <code>Form</code> validates on submit by default. This is what happens at each step, and who owns it.
      </p>
      <DocsTable.Wrap aria-labelledby={BEHAVIOUR_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Moment</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What happens</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Owner</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Submit</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Form checks every enabled Field. While any is invalid, it skips <code>onFormSubmit</code> and
                focuses the first invalid field.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Editing after a submit</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Fields re-check their native constraints on every change, so such an error clears as soon as
                the value is fixed.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Schema or server errors</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Pass them to <code>errors</code>, keyed by control name. Each shows under its control and
                clears when that field is edited.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Errors with no field</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Show them in an <Link href="/components/alert">Alert</Link> above the actions, such as a
                payment the bank declined.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>
      <p>
        <strong>Date fields are not Fields of the form yet.</strong>{" "}
        <Link href="/components/date-picker">DatePicker</Link>,{" "}
        <Link href="/components/date-field">DateField</Link> and{" "}
        <Link href="/components/date-range-picker">DateRangePicker</Link> are built on React Aria. Their
        values are not in <code>onFormSubmit</code>, their validation does not block a submit, and Form does
        not focus them. Validate them in your app until they move to Base UI.
      </p>

      <h2 id={DO_AND_DONT_ID}>Do and don&apos;t</h2>
      <DocsTable.Wrap aria-labelledby={DO_AND_DONT_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Do</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Don&apos;t</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>Put the error under its control and say what to do.</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Rely on a red border, or a generic message far from the field.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Keep submit enabled. On submit, Form focuses the first field that needs attention.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Disable submit until the form is valid. People can&apos;t tell what is missing.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Keep the label above the control, visible while people type.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Use a placeholder as the label. It disappears as soon as people type.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>Linking each label, description and error to its control.</li>
        <li>Focusing the first invalid Field on submit.</li>
        <li>An error colour that always comes with a message.</li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>Writes a visible label for every control.</li>
        <li>
          Groups related choices with <code>Field.Set</code> and <code>Field.Legend</code>.
        </li>
        <li>Validates and focuses date fields itself.</li>
        <li>Writes error messages that say how to fix the problem.</li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/form">Form</Link> and <Link href="/components/field">Field</Link>
        </li>
        <li>
          <Link href="/components/text-field">TextField</Link>,{" "}
          <Link href="/components/textarea-field">TextareaField</Link>,{" "}
          <Link href="/components/select-field">SelectField</Link> and{" "}
          <Link href="/components/phone-number-field">PhoneNumberField</Link>
        </li>
        <li>
          <Link href="/components/radio-group">RadioGroup</Link> and{" "}
          <Link href="/components/checkbox">Checkbox</Link>
        </li>
        <li>
          <Link href="/components/button">Button</Link> and <Link href="/components/alert">Alert</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns">All patterns</Link>, including Feedback and Loading.
        </li>
        <li>
          <Link href="/studio/screens">Theme studio · Screens</Link> shows this pattern in a whole checkout
          form.
        </li>
      </ul>
    </DocsPage>
  );
}
