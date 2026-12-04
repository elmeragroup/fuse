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
import { AddOnsGroup, SingleCheckbox, ToppingsGroup, ToppingsParent } from "./examples";

const SLUG = "checkbox";

export const metadata = usageMetadata(SLUG);

export default function CheckboxUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a checkbox"
        use={[
          "For a choice submitted with a form, such as accepting terms.",
          "To pick any number of options from a list.",
        ]}
        instead={[
          <>
            A setting that applies at once: a <Link href="/components/switch">switch</Link>.
          </>,
          <>
            Exactly one option from a list: a <Link href="/components/radio-group">radio group</Link>.
          </>,
          <>
            A choice shown as a card with a title, description and tags: a{" "}
            <Link href="/components/checkbox-card">checkbox card</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="choose-a-layout" />
      <p>
        Checkbox comes as a single labeled box, a labeled group of boxes, and rows that carry a title and a
        description.
      </p>
      <ExampleGrid>
        <UsageExample
          id="layout-single"
          label="Single"
          description="One choice, with its label beside the box.">
          <SingleCheckbox label="Accept terms" />
        </UsageExample>
        <UsageExample
          id="layout-group"
          label="Group"
          description="Related options under one label. People can check any number of them.">
          <ToppingsGroup />
        </UsageExample>
        <UsageExample
          id="layout-parent"
          label="Parent checkbox"
          description="Checks or clears every option in the group. It shows a dash while only some are checked.">
          <ToppingsParent />
        </UsageExample>
        <UsageExample
          id="layout-item-group"
          label="Item group"
          description="Rows with a title and a description, joined into one card. A row can end with a detail such as a price, and can put its box at the end instead.">
          <AddOnsGroup withPrice />
        </UsageExample>
      </ExampleGrid>
      <Rule level="should">
        When a heading above the group already names it, hide the group label. It stays the name screen
        readers hear.
      </Rule>

      <UsageHeading slug={SLUG} id="orientation" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="orientation-group"
          label="Horizontal group"
          description="Options in a row that wraps.">
          <ToppingsGroup orientation="horizontal" />
        </UsageExample>
        <UsageExample
          id="orientation-item-group"
          label="Horizontal item group"
          description="Each row is a card of its own, and the cards share the line in equal widths.">
          <AddOnsGroup orientation="horizontal" />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Options stack by default. Horizontal puts them in a row that wraps.</li>
        <li>
          In a horizontal item group, each row is a card of its own, and the cards share the line in equal
          widths.
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="states" />
      <ExampleGrid columns={3}>
        <UsageExample id="state-unchecked" label="Unchecked" description="An empty box with a clear edge.">
          <SingleCheckbox label="Accept terms" />
        </UsageExample>
        <UsageExample id="state-checked" label="Checked" description="The box fills and shows a check.">
          <SingleCheckbox label="Email me receipts" defaultChecked />
        </UsageExample>
        <UsageExample
          id="state-indeterminate"
          label="Indeterminate"
          description="A dash, for a parent checkbox while only some options are checked.">
          <SingleCheckbox label="All notifications" indeterminate />
        </UsageExample>
        <UsageExample
          id="state-disabled"
          label="Disabled"
          description="The box dims to half strength and takes no input.">
          <SingleCheckbox label="Paper invoices" disabled />
        </UsageExample>
        <UsageExample
          id="state-read-only"
          label="Read-only"
          description="Shows its state, but a click does not change it.">
          <SingleCheckbox label="Electronic invoices" defaultChecked readOnly />
        </UsageExample>
        <UsageExample
          id="state-invalid"
          label="Invalid"
          description="A red edge and ring, with the error message under it.">
          <SingleCheckbox label="Accept terms" error="Accept the terms to continue." />
        </UsageExample>
        <UsageExample
          id="state-focused"
          label="Focused"
          description="A clear ring shows when the box is reached by keyboard. Never hide it. Press Tab to see it here.">
          <SingleCheckbox label="Accept terms" />
        </UsageExample>
        <UsageExample
          id="state-disabled-row"
          label="Disabled row"
          description="The row shows stripes and muted text, and the box dims.">
          <AddOnsGroup disableFirst />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="write-the-label" />
      <ExampleGrid>
        <UsageExample
          id="label-do"
          tone="do"
          description="Say what checking the box does, in positive words.">
          <SingleCheckbox label="Email me receipts" />
        </UsageExample>
        <UsageExample
          id="label-dont"
          tone="dont"
          description="A negative label makes a checked box mean no, so people have to undo a double negative.">
          <SingleCheckbox label="Don’t email me receipts" />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Tab reaches each checkbox, and Space checks or clears it.</li>
        <li>
          The area that takes a click reaches 12 pixels beyond each side of the 16-pixel box, and 8 pixels
          above and below it.
        </li>
        <li>The edge of an unchecked box keeps at least 3:1 contrast on every surface.</li>
        <li>
          The group label names the group for screen readers. A parent checkbox is read as mixed while only
          some options are checked.
        </li>
        <li>A group’s error message is announced as an alert.</li>
        <li>
          A note placed after a checkbox with Checkbox description is not read as its description. Use the
          field description when screen readers should hear it.
        </li>
        <li>
          <RuleText level="must">Every checkbox has a label: a field label, or a checkbox item row.</RuleText>
        </li>
        <li>
          <RuleText level="must">Keep the focus ring visible.</RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
