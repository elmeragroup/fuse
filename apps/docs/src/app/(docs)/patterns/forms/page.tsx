import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { TextField } from "@elmeragroup/fuse/text-field";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
  Bullets,
  Callout,
  Code,
  ComponentsUsed,
  DoDont,
  DoDontGrid,
  P,
  Part,
  PatternHeading,
  PatternPage,
  PatternTable,
  Related,
  Steps,
} from "../../../../components/patterns/pattern-kit";
import { FormsAnatomy } from "./demos/forms-anatomy";

const HREF = "/patterns/forms";

export const metadata = pageMetadata(HREF);

export default function FormsPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source="patterns/forms/page.tsx">
      <PatternHeading href={HREF} id="when-to-use" />
      <Bullets
        items={[
          <>
            Use <Code>Form</Code> with Field-based controls whenever people fill in several values and submit
            them together.
          </>,
          <>
            For a single search box, use <Code>SearchField</Code> on its own. It needs no submit button.
          </>,
          <>
            For a setting that applies the moment it changes, use a <Code>Switch</Code> without a form, and
            confirm the change with a <Code>Toast</Code>.
          </>,
        ]}
      />

      <PatternDemo href={HREF} slug="forms" id="anatomy" file="forms-anatomy.tsx">
        <FormsAnatomy />
      </PatternDemo>
      <P>
        Submit the form: the meter point ID has 14 digits, so its error appears under it, and editing the
        field clears the error. The parts, top to bottom:
      </P>
      <Steps
        items={[
          <>
            <Part>Label.</Part> Always visible, above its control. A placeholder is not a label.
          </>,
          <>
            <Part>Description.</Part> Explains a format, or why you ask. TextField&apos;s{" "}
            <Code>description</Code> renders it as <Code>Field.Description</Code>.
          </>,
          <>
            <Part>Error.</Part> Directly under its control, saying how to fix the problem.
          </>,
          <>
            <Part>Optional marker.</Part> Mark the few optional fields in the label, not the many required
            ones.
          </>,
          <>
            <Part>Actions.</Part> One primary action after the last field, then the secondary one.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="behaviour" />
      <P>
        <Code>Form</Code> validates on submit by default. This is what happens at each step, and who owns it.
      </P>
      <PatternTable
        labelledBy="behaviour"
        columns={[
          { label: "Moment", width: "w-[22%]" },
          { label: "What happens" },
          { label: "Owner", width: "w-[14%]" },
        ]}
        rows={[
          [
            "Submit",
            <>
              Form checks every enabled Field. While any is invalid, it skips <Code>onFormSubmit</Code> and
              focuses the first invalid field.
            </>,
            "Fuse",
          ],
          [
            "Editing after a submit",
            "Fields re-check their native constraints on every change, so such an error clears as soon as the value is fixed.",
            "Fuse",
          ],
          [
            "Schema or server errors",
            <>
              Pass them to <Code>errors</Code>, keyed by control name. Each shows under its control and clears
              when that field is edited.
            </>,
            "Your app",
          ],
          [
            "Errors with no field",
            <>
              Show them in an <Code>Alert</Code> above the actions, such as a payment the bank declined.
            </>,
            "Your app",
          ],
        ]}
      />
      <Callout tone="warning" title="Date fields are not Fields of the form yet">
        <Code>DatePicker</Code>, <Code>DateField</Code> and <Code>DateRangePicker</Code> are built on React
        Aria. Their values are not in <Code>onFormSubmit</Code>, their validation does not block a submit, and
        Form does not focus them. Validate them in your app until they move to Base UI.
      </Callout>

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          align="stack"
          preview={
            <TextField
              label="Meter point ID"
              isInvalid
              errorMessage="Enter all 18 digits of the meter point ID."
              className="w-full"
            />
          }>
          Put the error under its control and say what to do.
        </DoDont>
        <DoDont
          verdict="dont"
          align="stack"
          preview={
            <div className="flex w-full flex-col gap-1.5">
              <span className="text-xs text-error">Invalid input</span>
              <TextField label="Meter point ID" isInvalid className="w-full" />
            </div>
          }>
          Rely on a red border, or a generic message far from the field.
        </DoDont>
        <DoDont verdict="do" align="start" preview={<Button>Confirm move</Button>}>
          Keep submit enabled. On submit, Form focuses the first field that needs attention.
        </DoDont>
        <DoDont verdict="dont" align="start" preview={<Button disabled>Confirm move</Button>}>
          Disable submit until the form is valid. People can&apos;t tell what is missing.
        </DoDont>
        <DoDont
          verdict="do"
          align="stack"
          preview={<TextField label="Email" defaultValue="kari@example.no" className="w-full" />}>
          Keep the label above the control, visible while people type.
        </DoDont>
        <DoDont
          verdict="dont"
          align="stack"
          preview={<TextField aria-label="Email" placeholder="Email" className="w-full" />}>
          Use a placeholder as the label. It disappears as soon as people type.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          "Linking each label, description and error to its control.",
          "Focusing the first invalid Field on submit.",
          "An error colour that always comes with a message.",
        ]}
        app={[
          "Writes a visible label for every control.",
          <>
            Groups related choices with <Code>Field.Set</Code> and <Code>Field.Legend</Code>.
          </>,
          "Validates and focuses date fields itself.",
          "Writes error messages that say how to fix the problem.",
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          { names: ["Form", "Field"] },
          { names: ["TextField", "TextareaField", "SelectField", "PhoneNumberField"] },
          { names: ["RadioGroup", "Checkbox"] },
          { names: ["Button", "Alert"] },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Patterns",
            title: "All patterns",
            description: "Including Feedback and Loading",
            href: "/patterns",
          },
          {
            eyebrow: "Theme studio · Screens",
            title: "Checkout form",
            description: "Shows this pattern in a whole checkout form",
            href: "/studio/screens",
          },
        ]}
      />
    </PatternPage>
  );
}
