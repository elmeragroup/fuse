import { useState } from "react";
import type { ReactElement } from "react";

import { Accordion } from "@elmeragroup/fuse/accordion";
import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { PartyingFace } from "@elmeragroup/fuse/emoji";
import { Field } from "@elmeragroup/fuse/field";
import { Form } from "@elmeragroup/fuse/form";
import * as Icons from "@elmeragroup/fuse/icons";
import { FkasMeter } from "@elmeragroup/fuse/illustrations";
import { Input } from "@elmeragroup/fuse/input";
import { Switch } from "@elmeragroup/fuse/switch";
import { ThemeScope } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { render } from "../../../../packages/fuse/test/browser-render";
import { withLocale } from "../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../packages/fuse/test/theme-fixtures";
import { FAQ } from "./effect-fixtures";
import type { DialogFixtureOptions, SwitchFixtureOptions, TextFieldFixtureOptions } from "./effect-fixtures";

// React Fuse drawing what each Effect UI fixture draws, as the oracle for behavior, elements and looks.
// Each renders under a ThemeScope, fkas/private unless a case names another theme, as Fuse's own
// browser suites do.

function renderIn(node: ReactElement, theme: ThemeInput) {
  return render(<ThemeScope theme={theme}>{node}</ThemeScope>);
}

function SwitchOracle(options: SwitchFixtureOptions): ReactElement {
  const [checked, setChecked] = useState(options.checked);
  return (
    <form aria-label="Settings">
      <Field.Root
        orientation="horizontal"
        invalid={options.invalid ? true : undefined}
        disabled={options.fieldDisabled ? true : undefined}>
        <Switch
          name={options.name}
          size={options.size}
          required={options.required}
          disabled={options.disabled}
          checked={checked}
          onCheckedChange={setChecked}
          className={options.rootClass?.value}
        />
        <Field.Label>{options.label}</Field.Label>
        {options.invalid ? <Field.Error match>{`${options.label} is required`}</Field.Error> : null}
      </Field.Root>
    </form>
  );
}

/**
 * Renders React Fuse's Switch in a Field, as `mountSwitch` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderSwitchOracle = (options: SwitchFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SwitchOracle {...options} />, theme);

function AccordionOracle({ value }: { readonly value: ReadonlyArray<string> }): ReactElement {
  const [open, setOpen] = useState<string[]>([...value]);
  return (
    <Accordion.Root value={open} onValueChange={(next) => setOpen(next.map(String))}>
      {FAQ.map((entry) => (
        <Accordion.Item key={entry.id} value={entry.id}>
          <Accordion.Header>
            <Accordion.Trigger>{entry.question}</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content>{entry.answer}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

/**
 * Renders React Fuse's Accordion over `FAQ`, as `mountAccordion` draws the adapter's.
 *
 * @param value - The open items at the start.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAccordionOracle = (value: ReadonlyArray<string>, theme: ThemeInput = fkasPrivate) =>
  renderIn(<AccordionOracle value={value} />, theme);

function DialogOracle(options: DialogFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <Dialog.Root defaultOpen={options.open}>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <Dialog.Trigger>Open terms</Dialog.Trigger>
        </div>
        <Dialog.Content
          closeLabel={options.closeLabel ?? undefined}
          className={options.popupClass ?? undefined}>
          <Dialog.Header>
            <Dialog.Title>Contract terms</Dialog.Title>
            <Dialog.Description>Read before you sign.</Dialog.Description>
          </Dialog.Header>
          <Dialog.Close>Decline</Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

/**
 * Renders React Fuse's Dialog after a "Behind" button, as `mountDialog` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount, for a test that renders the adapter after it.
 */
export const renderDialogOracle = (options: DialogFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<DialogOracle {...options} />, theme);

function TextFieldOracle({ invalid }: TextFieldFixtureOptions): ReactElement {
  return (
    <Form aria-label="Signup">
      <Field.Root invalid={invalid ? true : undefined}>
        <Field.Label>Email</Field.Label>
        <Input name="email" />
        <Field.Description>For receipts.</Field.Description>
        {invalid ? <Field.Error match>Enter an email address.</Field.Error> : null}
      </Field.Root>
      <Button type="submit" variant="outline" size="sm">
        Sign up
      </Button>
    </Form>
  );
}

/**
 * Renders React Fuse's Form, Field, Input and Button, as `mountTextField` draws Fuse's for Effect UI.
 *
 * @param options - The Effect UI fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderTextFieldOracle = (options: TextFieldFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<TextFieldOracle {...options} />, theme);

/**
 * Renders React Fuse's Dialog with its trigger rendered as an outline Button, as `mountTriggerButton`
 * draws Fuse's for Effect UI.
 *
 * @returns The container and `unmount`.
 */
export const renderTriggerButtonOracle = () =>
  renderIn(
    <Dialog.Root>
      <div>
        <Dialog.Trigger render={<Button variant="outline" />}>Edit profile</Dialog.Trigger>
      </div>
      <Dialog.Content>
        <Dialog.Title>Edit profile</Dialog.Title>
      </Dialog.Content>
    </Dialog.Root>,
    fkasPrivate
  );

/** React Fuse drawing what `mountArtwork` draws. */
export const renderArtworkOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div
      data-testid="artwork"
      style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
      <Icons.CaretDown weight="regular" className="size-6" />
      <Icons.CaretDown className="size-6" />
      <Icons.CaretDown weight="fill" className="size-6" />
      <Icons.Check title="Done" className="size-6" />
      <Icons.ArrowRight mirrored className="size-6" />
      <Icons.Signing />
      <Icons.GudbrandsdalEnergiLogo variant="mark" className="size-12" />
      <Icons.BrandLogo brand="fkas" variant="mark" className="size-10" />
      <PartyingFace label="Party" className="size-8" />
      <FkasMeter />
    </div>,
    theme
  );

function Defs(): ReactElement {
  return (
    <>
      <Icons.Contract />
      <Icons.GudbrandsdalEnergiLogo variant="mark" className="size-12" />
      <FkasMeter />
    </>
  );
}

/** React Fuse drawing what `mountDefs` draws. */
export const renderDefsOracle = (hiddenFirst: boolean, theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div>
      {hiddenFirst ? (
        <div style={{ display: "none" }}>
          <Defs />
        </div>
      ) : null}
      <div data-testid="defs">
        <Defs />
      </div>
    </div>,
    theme
  );
