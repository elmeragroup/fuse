import type { ReactElement } from "react";

import Link from "next/link";

import { TextField } from "@elmeragroup/fuse/text-field";

import {
  ExampleGrid,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";

export const metadata = usageMetadata("text-field");

export default function TextFieldUsagePage(): ReactElement {
  return (
    <UsagePage slug="text-field">
      <UsageHeading slug="text-field" id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a text field"
        use={[
          "For a short answer on one line.",
          "For numbers that are names, not amounts: meter numbers, customer numbers, postcodes.",
        ]}
        instead={[
          <>
            Several lines: a <Link href="/components/textarea-field">textarea field</Link>.
          </>,
          <>
            Amounts and quantities: a <Link href="/components/number-field">number field</Link>.
          </>,
          <>
            Phone numbers: a <Link href="/components/phone-number-field">phone number field</Link>.
          </>,
          <>
            A known list of answers: a <Link href="/components/select-field">select field</Link> or{" "}
            <Link href="/components/radio-group">radio group</Link>.
          </>,
        ]}
      />

      <UsageHeading slug="text-field" id="anatomy" />
      <ExampleGrid columns={1}>
        <UsageExample id="anatomy-field" description="A text field with its description and an error.">
          <div lang="nb" className="max-w-sm w-full">
            <TextField
              label="E-post"
              description="Vi sender kvitteringer hit."
              defaultValue="kari"
              isInvalid
              errorMessage="Skriv hele e-postadressen, for eksempel kari@firma.no."
            />
          </div>
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Label.</strong> Always visible. It names the field for everyone, screen readers included.
        </li>
        <li>
          <strong>Description.</strong> Optional. A format, or why you ask.
        </li>
        <li>
          <strong>Input.</strong> Sized to the answer you expect.
        </li>
        <li>
          <strong>Error.</strong> Appears under the input, after the description, and says how to fix the
          answer.
        </li>
      </ol>

      <UsageHeading slug="text-field" id="choose-a-variant" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="variant-default"
          label="Default"
          description="Forms and dialogs. Use this unless one of the others fits.">
          <div lang="nb" className="w-full">
            <TextField label="Fornavn" />
          </div>
        </UsageExample>
        <UsageExample
          id="variant-card"
          label="Card"
          description="One important value that deserves a card of its own, such as in a calculator.">
          <div className="w-full">
            <TextField variant="card" label="Annual usage" description="Estimated kWh" placeholder="0" />
          </div>
        </UsageExample>
        <UsageExample
          id="variant-inline"
          label="Inline"
          description="Editing in place, in tables and summaries. The border shows on hover and focus.">
          <div className="w-full">
            <TextField variant="inline" label="Reference" defaultValue="Cabin" />
          </div>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug="text-field" id="states" />
      <ExampleGrid>
        <UsageExample
          id="state-read-only"
          label="Read only"
          description="People can see, select and copy the value. Prefer it to disabled when the value matters.">
          <div lang="nb" className="w-full">
            <TextField label="Kundenummer" defaultValue="204117" isReadOnly />
          </div>
        </UsageExample>
        <UsageExample
          id="state-disabled"
          label="Disabled"
          description="The field does not apply right now. Say why nearby, or hide it.">
          <div lang="nb" className="w-full">
            <TextField label="Firmanavn" isDisabled />
          </div>
        </UsageExample>
        <UsageExample
          id="state-checking"
          label="Checking"
          description="A spinner by the label while the answer is checked, such as a meter lookup.">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" defaultValue="707057500012345678" isPending />
          </div>
        </UsageExample>
        <UsageExample
          id="state-verified"
          label="Verified"
          description="A check once the answer is confirmed. Only use it when you really checked.">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" defaultValue="707057500012345678" isSuccess />
          </div>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug="text-field" id="write-the-label-help-and-error" />
      <ExampleGrid>
        <UsageExample
          id="label-do"
          tone="do"
          description="A short label, the format and where to find it in the description.">
          <div lang="nb" className="w-full">
            <TextField label="Målepunkt-ID" description="18 sifre. Står på fakturaen." />
          </div>
        </UsageExample>
        <UsageExample
          id="label-dont"
          tone="dont"
          description="A placeholder as the label disappears as soon as people type, and with it the format.">
          <div lang="nb" className="w-full">
            <TextField aria-label="Målepunkt-ID" placeholder="Målepunkt-ID (18 sifre)" />
          </div>
        </UsageExample>
        <UsageExample id="error-do" tone="do" description="The error says how to fix it.">
          <div lang="nb" className="w-full">
            <TextField
              label="Målepunkt-ID"
              defaultValue="70705750001"
              isInvalid
              errorMessage="Skriv inn alle 18 sifrene."
            />
          </div>
        </UsageExample>
        <UsageExample
          id="error-dont"
          tone="dont"
          description="“Invalid” tells people something is wrong, not what to do.">
          <div lang="nb" className="w-full">
            <TextField
              label="Målepunkt-ID"
              defaultValue="70705750001"
              isInvalid
              errorMessage="Ugyldig verdi."
            />
          </div>
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          <RuleText level="must" check="Checked in review.">
            Never use the placeholder as the label.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Say how to fix the answer in the error, not only that it is wrong.
          </RuleText>
        </li>
      </ul>
      <p>
        When to validate and how to group fields: <Link href="/patterns/forms">Forms</Link>.
      </p>

      <UsageHeading slug="text-field" id="numbers-that-are-names" />
      <p>
        For meter, customer and account numbers, ask for digits only. The field drops spaces and other
        characters people paste, so <code>912 34 567</code> from an invoice fits, and phones show the number
        keypad.
      </p>
      <ExampleGrid columns={1}>
        <UsageExample id="numbers-digits-only" description="Paste 912 34 567 here: the spaces are dropped.">
          <div lang="nb" className="max-w-sm w-full">
            <TextField label="Kundenummer" filter="numeric" />
          </div>
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug="text-field" id="accessibility" />
      <ul>
        <li>
          The label, description and error are read out with the field, so screen reader users hear the format
          and the fix too.
        </li>
        <li>
          <RuleText level="must" check="Checked in review.">
            A field without a visible label still has a name. Agree it with the developer.
          </RuleText>
        </li>
        <li>
          <RuleText level="must" check="Built in: Field renders the error as text.">
            Show errors in text, not by the red border alone.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
