import { useMemo, useState } from "react";
import type { ReactElement } from "react";

import { Accordion } from "@elmeragroup/fuse/accordion";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { DropdownMenu } from "@elmeragroup/fuse/dropdown-menu";
import { PartyingFace } from "@elmeragroup/fuse/emoji";
import { Field } from "@elmeragroup/fuse/field";
import { Form } from "@elmeragroup/fuse/form";
import * as Icons from "@elmeragroup/fuse/icons";
import { FkasMeter } from "@elmeragroup/fuse/illustrations";
import { Input } from "@elmeragroup/fuse/input";
import { NavigationMenu } from "@elmeragroup/fuse/navigation-menu";
import { Popover } from "@elmeragroup/fuse/popover";
import { PopoverInfoButton } from "@elmeragroup/fuse/popover-info-button";
import { Select } from "@elmeragroup/fuse/select";
import { Sheet } from "@elmeragroup/fuse/sheet";
import { Switch } from "@elmeragroup/fuse/switch";
import { ThemeScope } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";
import { Toast } from "@elmeragroup/fuse/toast";
import { Tooltip } from "@elmeragroup/fuse/tooltip";

import { render } from "../../../../packages/fuse/test/browser-render";
import { withLocale } from "../../../../packages/fuse/test/locale-matrix";
import { fkasPrivate } from "../../../../packages/fuse/test/theme-fixtures";
import { FAQ } from "./effect/accordion";
import { INFO_EXPLAINER } from "./effect/anchored-popups";
import type { PopoverFixtureOptions } from "./effect/anchored-popups";
import type { AlertDialogFixtureOptions, DialogFixtureOptions } from "./effect/dialogs";
import type { SwitchFixtureOptions, TextFieldFixtureOptions } from "./effect/form-controls";
import { SELECT_FRUITS } from "./effect/menus";
import type { SheetFixtureOptions } from "./effect/sheet";
import { TOAST_ACTION, TOAST_STACK } from "./effect/toast";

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

function SheetOracle(options: SheetFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <Sheet.Root side={options.side}>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <Sheet.Trigger>Open details</Sheet.Trigger>
        </div>
        <Sheet.Content>
          <Sheet.Header>
            <Sheet.Title>Meter details</Sheet.Title>
            <Sheet.Description>Readings for this address.</Sheet.Description>
          </Sheet.Header>
          <Sheet.Body>Usage history.</Sheet.Body>
          <Sheet.Footer>
            <Sheet.Close>Done</Sheet.Close>
          </Sheet.Footer>
        </Sheet.Content>
      </Sheet.Root>
    </>
  );
}

/**
 * Renders React Fuse's Sheet after a "Behind" button, as `mountSheet` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount, for a test that renders the adapter after it.
 */
export const renderSheetOracle = (options: SheetFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<SheetOracle {...options} />, theme);

function AlertDialogOracle(options: AlertDialogFixtureOptions): ReactElement {
  return withLocale(
    options.locale,
    <>
      <button type="button">Behind</button>
      <AlertDialog.Root>
        {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
        <div>
          <AlertDialog.Trigger>Delete order</AlertDialog.Trigger>
        </div>
        <AlertDialog.Content title="Delete this order?" actionLabel="Delete" variant={options.variant}>
          This permanently removes the order.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  );
}

/**
 * Renders React Fuse's AlertDialog after a "Behind" button, as `mountAlertDialog` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderAlertDialogOracle = (
  options: AlertDialogFixtureOptions,
  theme: ThemeInput = fkasPrivate
) => renderIn(<AlertDialogOracle {...options} />, theme);

function PopoverOracle(options: PopoverFixtureOptions): ReactElement {
  return (
    <Popover.Root>
      {/* A block, as the Effect fixture's view wraps its trigger in a <div>. */}
      <div>
        <Popover.Trigger>Details</Popover.Trigger>
      </div>
      <Popover.Content showArrow={options.showArrow}>
        <Popover.Header>
          <Popover.Title>Dimensions</Popover.Title>
          <Popover.Description>Set the dimensions for the layer.</Popover.Description>
        </Popover.Header>
      </Popover.Content>
    </Popover.Root>
  );
}

/**
 * Renders React Fuse's Popover, as `mountPopover` draws the adapter's.
 *
 * @param options - The Effect fixture's props.
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderPopoverOracle = (options: PopoverFixtureOptions, theme: ThemeInput = fkasPrivate) =>
  renderIn(<PopoverOracle {...options} />, theme);

/**
 * Renders React Fuse's Tooltip, open from the start, as `mountTooltip` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderTooltipOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <Tooltip.Root open>
      {/* The Effect fixture's view wraps its trigger in a <div>, 48px down. */}
      <div style={{ paddingTop: 48 }}>
        <Tooltip.Trigger>Hint</Tooltip.Trigger>
      </div>
      <Tooltip.Content>Add to library</Tooltip.Content>
    </Tooltip.Root>,
    theme
  );

/**
 * Renders React Fuse's PopoverInfoButton in en-US, as `mountPopoverInfoButton` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderPopoverInfoButtonOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    withLocale(
      "en-US",
      <div style={{ paddingTop: 48 }}>
        <PopoverInfoButton>{INFO_EXPLAINER}</PopoverInfoButton>
      </div>
    ),
    theme
  );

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

/**
 * Renders React Fuse's DropdownMenu, as `mountDropdownMenu` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and the unmount.
 */
export const renderDropdownMenuOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Group>
          <DropdownMenu.Label>Account</DropdownMenu.Label>
          <DropdownMenu.Item>
            Profile<DropdownMenu.Shortcut>⌘P</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
          <DropdownMenu.Item disabled>Settings</DropdownMenu.Item>
          <DropdownMenu.Item variant="destructive">Logout</DropdownMenu.Item>
        </DropdownMenu.Group>
        <DropdownMenu.Separator />
        <DropdownMenu.CheckboxItem checked inset>
          Show toolbar
        </DropdownMenu.CheckboxItem>
        <DropdownMenu.RadioGroup value="status">
          <DropdownMenu.RadioItem value="status">Status bar</DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="panel">Panel</DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
        <DropdownMenu.LinkItem href="#billing">Billing</DropdownMenu.LinkItem>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>More</DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            <DropdownMenu.Item>Team</DropdownMenu.Item>
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
      </DropdownMenu.Content>
    </DropdownMenu.Root>,
    theme
  );

/**
 * React Fuse's select drawing what `mountSelect` draws: named "Fruit", Banana selected, a labeled
 * group of two options, a separator, a disabled option and one more.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderSelectOracle = (theme: ThemeInput = fkasPrivate) => {
  const [apple, banana, cherry, date] = SELECT_FRUITS;
  return renderIn(
    <Select.Root
      items={Object.fromEntries(SELECT_FRUITS.map(({ value, label }) => [value, label]))}
      defaultValue="banana">
      <Select.Trigger aria-label="Fruit">
        <Select.Value placeholder="Pick a fruit" />
      </Select.Trigger>
      <Select.Content>
        <Select.Group>
          <Select.Label>Tree fruit</Select.Label>
          <Select.Item value={apple.value}>{apple.label}</Select.Item>
          <Select.Item value={banana.value}>{banana.label}</Select.Item>
        </Select.Group>
        <Select.Separator />
        <Select.Item value={cherry.value} disabled>
          {cherry.label}
        </Select.Item>
        <Select.Item value={date.value}>{date.label}</Select.Item>
      </Select.Content>
    </Select.Root>,
    theme
  );
};

/**
 * Renders React Fuse's NavigationMenu, as `mountNavigationMenu` draws the adapter's.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="products">
            <NavigationMenu.Trigger>
              Products
              <NavigationMenu.Indicator />
            </NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#electricity">Electricity</NavigationMenu.Link>
              <NavigationMenu.Link href="#gas">Gas</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Link href="#about" active>
              About
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );

/**
 * Renders React Fuse's NavigationMenu with a submenu, as `mountNavigationMenuNested` draws the
 * adapter's: a "Site" menu whose Products panel holds an Electricity link, a vertical Root that opens
 * to the right with a Business and a Homes trigger, and a Gas link, then a Services trigger.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuNestedOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="products">
            <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#electricity">Electricity</NavigationMenu.Link>
              <NavigationMenu.Root orientation="vertical" side="right" align="end">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="business">
                    <NavigationMenu.Trigger>Business</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#contracts">Power contracts</NavigationMenu.Link>
                      <NavigationMenu.Link href="#hedging">Hedging</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                  <NavigationMenu.Item value="homes">
                    <NavigationMenu.Trigger>Homes</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#spot">Spot</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
              </NavigationMenu.Root>
              <NavigationMenu.Link href="#gas">Gas</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );

/**
 * Renders React Fuse's NavigationMenu with an inline Root, as `mountNavigationMenuInline` draws the
 * adapter's: a "Site" menu whose Audiences panel holds a vertical inline Root with Homes open by
 * default, whose panel has a Spot price and a Variable link, and Businesses, whose panel has a Fixed
 * price link, then a Services trigger.
 *
 * @param theme - The ThemeScope's theme, fkas/private when left out.
 * @returns The container and the unmount.
 */
export const renderNavigationMenuInlineOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ padding: "8px 40px" }}>
      <NavigationMenu.Root aria-label="Site">
        <NavigationMenu.List>
          <NavigationMenu.Item value="audiences">
            <NavigationMenu.Trigger>Audiences</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Root orientation="vertical" inline defaultValue="homes">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="homes">
                    <NavigationMenu.Trigger>Homes</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#spot">Spot price</NavigationMenu.Link>
                      <NavigationMenu.Link href="#variable">Variable</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                  <NavigationMenu.Item value="businesses">
                    <NavigationMenu.Trigger>Businesses</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#fixed">Fixed price</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
                <NavigationMenu.Viewport />
              </NavigationMenu.Root>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="services">
            <NavigationMenu.Trigger>Services</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#support">Support</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    </div>,
    theme
  );

function ToastOracle(): ReactElement {
  const manager = useMemo(() => Toast.createToastManager(), []);
  const post = () => {
    for (const toast of TOAST_STACK)
      manager.add({
        ...toast,
        actionProps: toast.id === "failed" ? { children: TOAST_ACTION } : undefined,
      });
  };
  return withLocale(
    "en-US",
    <Toast.Provider toastManager={manager} timeout={0}>
      {/* A block, as the Effect fixture's poster sits in the view's <div>. */}
      <div>
        <button type="button" onClick={post}>
          Post
        </button>
      </div>
      <Toast.Viewport />
    </Toast.Provider>
  );
}

/**
 * Renders React Fuse's toasts with a "Post" button that adds `TOAST_STACK`, as `mountToast` draws
 * the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderToastOracle = (theme: ThemeInput = fkasPrivate) => renderIn(<ToastOracle />, theme);
