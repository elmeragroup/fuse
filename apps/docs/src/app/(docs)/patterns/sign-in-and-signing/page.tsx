import type { ReactElement } from "react";

import Link from "next/link";

import { Button } from "@elmeragroup/fuse/button";
import { BankIdDna } from "@elmeragroup/fuse/icons";
import { Loader } from "@elmeragroup/fuse/loader";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
  Bullets,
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
import { SignInFlow } from "./demos/sign-in-flow";

const HREF = "/patterns/sign-in-and-signing";
const SLUG = "sign-in-and-signing";
const ICONS_HREF = "/handbook/icons";

export const metadata = pageMetadata(HREF);

export default function SignInPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source={`patterns/${SLUG}/page.tsx`}>
      <PatternHeading href={HREF} id="when-to-use" />
      <Bullets
        items={[
          "Use this pattern when people prove who they are, or sign an agreement, with a method their market trusts, such as BankID or Vipps.",
          "The method runs in another app. Your screens keep people oriented while it works, and give them a way out.",
          <>
            Fuse has no sign-in component and does not talk to BankID or Vipps. Your app runs the hand-off and
            learns the result. This pattern composes the screens around it from{" "}
            <Link href="/components/button">Button</Link>, <Link href="/components/dialog">Dialog</Link>,{" "}
            <Link href="/components/loader">Loader</Link>, <Link href="/components/alert">Alert</Link> and{" "}
            <Link href="/components/description-list">DescriptionList</Link>.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="method-marks" />
      <P>
        <Code>@elmeragroup/fuse/icons</Code> exports a mark for each method. Show only the methods the
        brand&apos;s market uses.
      </P>
      <PatternTable
        labelledBy="method-marks"
        columns={[{ label: "Method", width: "w-1/2" }, { label: "Mark" }]}
        rows={[
          ["BankID", <Code key="mark">BankIdDna</Code>],
          ["BankID in Sweden", <Code key="mark">BankIdSweden</Code>],
          ["Vipps", <Code key="mark">Vipps</Code>],
        ]}
      />
      <P>
        The marks are drawn in white and vanish on a light fill, so put them on a filled button, such as
        Button&apos;s default variant. Mark one with <Code>data-icon=&quot;inline-start&quot;</Code> to give
        its side the narrower icon padding. Button renders an SVG at 16px; give the wide Vipps wordmark{" "}
        <Code>size-auto</Code> to keep its own size. See <Link href={ICONS_HREF}>Icons</Link>.
      </P>

      <PatternDemo href={HREF} slug={SLUG} id="flow" file="sign-in-flow.tsx">
        <SignInFlow />
      </PatternDemo>
      <P>
        Choose a method, then <Part>Cancel</Part> or <Part>Simulate approval</Part>. The demo&apos;s approve
        button stands in for the other app. The steps:
      </P>
      <Steps
        items={[
          <>
            <Part>Choose a method.</Part> One button per method, each with its mark and a verb, such as “Log
            in with BankID”.
          </>,
          <>
            <Part>Wait for the other app.</Part> A Dialog says what to do in the other app, with a Loader and
            a way to cancel. Cancel, Escape and a click outside all cancel the hand-off.
          </>,
          <>
            <Part>Before signing.</Part> A DescriptionList shows exactly what people sign, then one button
            hands off to BankID.
          </>,
          <>
            <Part>Result.</Part> Focus moves to the heading of the new step. A cancel shows an Alert with{" "}
            <Part>Try again</Part>.
          </>,
        ]}
      />

      <PatternHeading href={HREF} id="behaviour" />
      <PatternTable
        labelledBy="behaviour"
        columns={[
          { label: "Moment", width: "w-[22%]" },
          { label: "What happens" },
          { label: "Owner", width: "w-[16%]" },
        ]}
        rows={[
          ["A method is chosen", "Hand off to the provider.", "Your app"],
          [
            "Waiting",
            "Open a Dialog whose title and description say what to do in the other app, with a Loader and a Cancel button. Dialog keeps focus inside while it is open.",
            "Your app opens it; Fuse traps focus",
          ],
          [
            "Cancelled or failed",
            <>
              Close the dialog and show an Alert whose <Code>actionLabel</Code> is “Try again”. Keep anything
              people typed before they started.
            </>,
            "Your app",
          ],
          ["Before signing", "Show exactly what will be signed, then hand off.", "Your app"],
          [
            "Back in the app",
            <>
              Move focus to the new step&apos;s heading. Pass it to <Code>Dialog.Content</Code>&apos;s{" "}
              <Code>finalFocus</Code>, or see{" "}
              <Link href="/patterns/app-shell-and-navigation">App shell and navigation</Link> when the result
              loads a new page.
            </>,
            "Your app",
          ],
        ]}
      />

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          preview={
            <Button>
              <BankIdDna data-icon="inline-start" />
              Log in with BankID
            </Button>
          }>
          Pair the mark with a verb and the method&apos;s name: “Log in with BankID”.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <Button aria-label="BankID">
              <BankIdDna />
            </Button>
          }>
          Use the mark alone as the button.
        </DoDont>
        <DoDont
          verdict="do"
          align="stack"
          preview={
            <div className="text-sm flex flex-col gap-0.5">
              <span className="font-medium">You are signing</span>
              <span className="text-muted-foreground">
                Fixed price, 12 months · Storgata 1, Bergen · 1 Nov 2026
              </span>
            </div>
          }>
          Show what people sign before the bank app asks them.
        </DoDont>
        <DoDont verdict="dont" preview={<Button>Sign</Button>}>
          Ask for a signature with no summary of what it covers.
        </DoDont>
        <DoDont
          verdict="do"
          preview={
            <div className="flex flex-col items-center gap-2">
              <Loader size="medium" />
              <Button size="xs" variant="outline">
                Cancel
              </Button>
            </div>
          }>
          Keep a Cancel button in the waiting dialog, and let Escape cancel too.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <div className="text-sm flex flex-col items-center gap-2 text-muted-foreground">
              <Loader size="medium" />
              <span>Waiting…</span>
            </div>
          }>
          Leave people waiting with no way out.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          <>
            Marks that are decorative without a <Code>title</Code>, so the button text names the button.
          </>,
          "Focus kept inside the waiting Dialog while it is open.",
          <>
            A Loader in a polite status region, announcing its <Code>label</Code>.
          </>,
        ]}
        app={[
          <>
            Gives a mark a <Code>title</Code> only when it stands alone and carries meaning.
          </>,
          "Says in the dialog's title and description what people do in the other app.",
          "Moves focus to the new heading when the result arrives.",
          "Warns before a session times out, and lets people extend it.",
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          {
            names: [
              "Button",
              "Dialog",
              "Loader",
              "Alert",
              "DescriptionList",
              "Heading",
              "BankIdDna",
              "BankIdSweden",
              "Vipps",
            ],
            hrefs: { BankIdDna: ICONS_HREF, BankIdSweden: ICONS_HREF, Vipps: ICONS_HREF },
          },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Forms",
            description: "For what comes before signing",
            href: "/patterns/forms",
          },
          {
            eyebrow: "Pattern",
            title: "Loading",
            description: "For waiting on another app",
            href: "/patterns/loading",
          },
          {
            eyebrow: "Pattern",
            title: "App shell and navigation",
            description: "For where people land",
            href: "/patterns/app-shell-and-navigation",
          },
        ]}
      />
    </PatternPage>
  );
}
