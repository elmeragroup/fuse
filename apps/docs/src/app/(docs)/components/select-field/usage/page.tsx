import type { ReactElement } from "react";

import Link from "next/link";

import {
  ExampleGrid,
  Rule,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";
import { PlanField } from "./examples";

export const metadata = usageMetadata("select-field");

export default function SelectFieldUsagePage(): ReactElement {
  return (
    <UsagePage slug="select-field">
      <UsageHeading slug="select-field" id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a select field"
        use={[
          "To pick one option from a list, in a form.",
          "When the field needs a visible label, an error and a description, laid out like the other labeled fields.",
        ]}
        instead={[
          <>
            Several options, or a select without its own label: <Link href="/components/select">Select</Link>.
          </>,
          <>
            A long list people want to search by typing: a{" "}
            <Link href="/components/combobox-field">combobox field</Link>.
          </>,
          <>
            A few options people should see at once: a <Link href="/components/radio-group">radio group</Link>
            .
          </>,
        ]}
      />

      <UsageHeading slug="select-field" id="anatomy" />
      <p>A select field stacks four parts. The error shows only while the field is invalid.</p>
      <ExampleGrid columns={1}>
        <UsageExample id="anatomy-field" description="An invalid select field with every part showing.">
          <PlanField
            placeholder="Choose a plan"
            isInvalid
            errorMessage="Choose a plan to continue."
            description="You can change plan later."
          />
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Label.</strong> Names the field. Screen readers use it as the name of the trigger.
        </li>
        <li>
          <strong>Trigger.</strong> Shows the selected option, or the placeholder while nothing is selected.
          It fills the width of the field.
        </li>
        <li>
          <strong>Error message.</strong> Sits under the trigger, ahead of the description.
        </li>
        <li>
          <strong>Description.</strong> Supporting text, last in the field.
        </li>
      </ol>
      <Rule level="must">
        Give the field a visible label. For a select without one, use{" "}
        <Link href="/components/select">Select</Link>.
      </Rule>

      <UsageHeading slug="select-field" id="size" />
      <ExampleGrid>
        <UsageExample id="size-default" label="Default" description="The medium control size.">
          <PlanField placeholder="Choose a plan" />
        </UsageExample>
        <UsageExample id="size-small" label="Small" description="The small control size.">
          <PlanField placeholder="Choose a plan" size="sm" />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Default matches the medium control size, and small the small one.</li>
        <li>Pick the size the controls next to it use.</li>
      </ul>

      <UsageHeading slug="select-field" id="states" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="state-placeholder"
          label="Placeholder"
          description="Nothing is selected yet. The trigger shows the placeholder in muted text.">
          <PlanField placeholder="Choose a plan" />
        </UsageExample>
        <UsageExample
          id="state-open"
          label="Open"
          description="The options open with the selected one lined up over the trigger. A check marks it. Press the trigger to see it.">
          <PlanField defaultValue="plus" />
        </UsageExample>
        <UsageExample
          id="state-invalid"
          label="Invalid"
          description="A red border and ring, with the error message under the trigger.">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Choose a plan to continue." />
        </UsageExample>
        <UsageExample
          id="state-disabled"
          label="Disabled"
          description="The trigger dims to half strength and takes no input.">
          <PlanField defaultValue="plus" isDisabled />
        </UsageExample>
        <UsageExample
          id="state-read-only"
          label="Read-only"
          description="A muted fill. It stays focusable and opens to show the options, but no choice changes the value.">
          <PlanField defaultValue="plus" isReadOnly />
        </UsageExample>
        <UsageExample
          id="state-focused"
          label="Focused"
          description="A clear ring shows when the trigger is reached by keyboard. Never hide it. Press Tab to see it here.">
          <PlanField defaultValue="plus" />
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        To show a value people cannot change, use read-only, not disabled. A read-only field keeps its label,
        stays focusable and still submits its value.
      </Rule>
      <p>
        An error a form returns for this field shows under the trigger until the person picks another option.
      </p>

      <UsageHeading slug="select-field" id="write-the-error" />
      <ExampleGrid>
        <UsageExample id="error-do" tone="do" description="Say what to do next, in a full sentence.">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Choose a plan to continue." />
        </UsageExample>
        <UsageExample
          id="error-dont"
          tone="dont"
          description="A bare verdict leaves people guessing what to change.">
          <PlanField placeholder="Choose a plan" isInvalid errorMessage="Invalid value." />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug="select-field" id="accessibility" />
      <ul>
        <li>The label names the trigger. Screen readers then read the error, and then the description.</li>
        <li>
          Works from the keyboard: arrow keys open the options and move through them, Enter picks one, and
          Escape closes the list and returns to the trigger. Typing a letter on the closed trigger picks a
          matching option.
        </li>
        <li>
          A required field blocks an empty submit, shows the required message and moves focus to the trigger.
        </li>
        <li>The error is written out under the trigger, so it does not rely on color alone.</li>
        <li>
          <RuleText level="must">Keep the focus ring visible.</RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
