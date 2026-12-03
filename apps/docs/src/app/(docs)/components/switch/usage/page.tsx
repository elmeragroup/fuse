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
import { LabeledSwitch } from "./examples";

const SLUG = "switch";

export const metadata = usageMetadata(SLUG);

export default function SwitchUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a switch"
        use={[
          "For a setting that takes effect as soon as it changes.",
          "For one option that is either on or off, such as notifications.",
        ]}
        instead={[
          <>
            A choice that only counts when the form is sent: a{" "}
            <Link href="/components/checkbox">checkbox</Link>.
          </>,
          <>
            Starting an action, such as saving: a <Link href="/components/button">button</Link>.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="anatomy-and-size" />
      <p>
        A switch is a track with a thumb. Off is an outline with a small thumb at the start. On is a filled
        track with the thumb at the end. On and off differ by outline and fill, not by color alone.
      </p>
      <ExampleGrid>
        <UsageExample
          id="size-default"
          label="Default"
          description="A 32 by 18.4 pixel track. Use it almost everywhere.">
          <LabeledSwitch label="Notifications" defaultChecked />
        </UsageExample>
        <UsageExample
          id="size-small"
          label="Small"
          description="A 24 by 14 pixel track, for dense rows and tables.">
          <LabeledSwitch label="Notifications" size="sm" defaultChecked />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>The switch keeps the same pixel size at both densities.</li>
        <li>
          <RuleText level="should">Use the default size unless the row is dense.</RuleText>
        </li>
        <li>The label sits above the switch, from Field.</li>
      </ul>
      <ExampleGrid columns={1}>
        <UsageExample
          id="anatomy-label"
          description="The label names the setting. The switch shows its state.">
          <LabeledSwitch label="Notifications" />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="states" />
      <ExampleGrid columns={3}>
        <UsageExample
          id="state-off"
          label="Off"
          description="The resting state, unless you set it on to start with.">
          <LabeledSwitch label="Notifications" />
        </UsageExample>
        <UsageExample id="state-on" label="On" description="The track fills and the thumb moves to the end.">
          <LabeledSwitch label="Notifications" defaultChecked />
        </UsageExample>
        <UsageExample
          id="state-disabled"
          label="Disabled"
          description="Dimmed and ignores presses, off or on. Say why next to it.">
          <LabeledSwitch label="Notifications" disabled />
        </UsageExample>
        <UsageExample
          id="state-read-only"
          label="Read-only"
          description="Shows the value, but people cannot change it.">
          <LabeledSwitch label="Notifications" defaultChecked readOnly />
        </UsageExample>
        <UsageExample
          id="state-invalid"
          label="Invalid"
          description="Inside an invalid Field, the track takes the error border. The Field error says what to do.">
          <LabeledSwitch label="Accept the terms" error="Turn this on to continue." />
        </UsageExample>
        <UsageExample
          id="state-focused"
          label="Focused"
          description="A clear ring shows when reached by keyboard, not on mouse focus. Press Tab to see it here.">
          <LabeledSwitch label="Notifications" />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="write-the-label" />
      <Rule level="must">
        Every switch has a label that names the setting. The switch has none of its own, so give it one
        through Field.
      </Rule>
      <ExampleGrid>
        <UsageExample
          id="label-do"
          tone="do"
          description="A short noun for the setting, in sentence case. It reads right whether the switch is on or off.">
          <LabeledSwitch label="Notifications" defaultChecked />
        </UsageExample>
        <UsageExample
          id="label-dont"
          tone="dont"
          description="A verb in the label stops making sense once the switch is on.">
          <LabeledSwitch label="Turn on notifications" defaultChecked />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>Screen readers announce it as a switch, with its label and whether it is on.</li>
        <li>Works with Space and Enter, and with a screen reader, without extra work.</li>
        <li>The track is small, so a 24 pixel tap area surrounds it.</li>
        <li>A read-only switch is announced as read-only.</li>
        <li>
          <RuleText level="must">Keep the focus ring visible.</RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
