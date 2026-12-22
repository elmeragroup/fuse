"use client";

import { cloneElement, createContext, isValidElement, use, useId, useLayoutEffect, useState } from "react";
import type { ComponentProps, ReactElement, ReactNode, Ref, RefObject } from "react";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { Fieldset as FieldsetPrimitive } from "@base-ui/react/fieldset";
import { useFieldRootContext } from "@base-ui/react/internals/field-root-context";
import type { FieldRootContextType } from "@base-ui/react/internals/field-root-context";
import { useFormContext } from "@base-ui/react/internals/form-context";
import { useLabelableContext } from "@base-ui/react/internals/labelable-provider";
import type { HTMLProps } from "@base-ui/react/internals/types";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { VariantProps } from "tailwind-variants";

import { fieldLegendVariants, fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";
import { fieldStrings } from "@elmeragroup/fuse-core/components/field/intl/index";
import { documentOrder, isElement, isShadowRoot } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";

import { useEarlyInputRef, useEarlyTextareaValue } from "../../hooks/use-early-input-ref";
import { localizedStringsFor } from "../../hooks/use-localized-strings";
import { useMergedRefs } from "../../hooks/use-merged-refs";
import { definedProps } from "../../internal/defined-props";
import { FieldSetDisabledContext } from "../../internal/field-set-disabled";
import { useOptionalLocale } from "../../intl/locale-context";
import { Separator } from "../separator/separator";
import { constraintMessage, firstFailedConstraint } from "./constraint-message";
import { PressHoldOwnerContext, useExtensiblePressLayoutHold } from "./use-press-layout-hold";

/** How a `Field.Set` collects the description elements it holds. */
type DescriptionRegistry = {
  /** Tracks a mounted description element; the returned function stops tracking it. */
  readonly add: (element: HTMLElement) => () => void;
};

/**
 * What a `Field.Description` describes. Base UI's part throws outside a `Field.Root`, so the
 * root marks its subtree and a `Field.Set` outside any root collects the descriptions it holds.
 * Without either, the description is plain text.
 */
type DescriptionOwner = { readonly _tag: "field" } | ({ readonly _tag: "fieldset" } & DescriptionRegistry);

const DescriptionOwnerContext = createContext<DescriptionOwner | null>(null);

const fieldDescriptionOwner: DescriptionOwner = { _tag: "field" };

/** The `requiredMessage` of the nearest `Field.Root`, which its `Field.Error` reads. */
const RequiredMessageContext = createContext<ReactNode>(undefined);

/** Props for `Field.Root`. */
type FieldRootProps = ComponentProps<typeof FieldPrimitive.Root> &
  VariantProps<typeof fieldVariants> & {
    /**
     * How the parts sit, also written as `data-orientation`. `vertical` stacks the label, control,
     * error and description 4px apart at both densities, as the labeled composites do, so a field
     * built from parts lines up with a `TextField` beside it. It stretches each child to the
     * field's width, except a `Checkbox` or `Switch`. `horizontal` sets the control beside its
     * label, a gap apart that follows density. A `Field.Error` or `Field.Description` placed
     * directly in a horizontal root takes a full line below the label and the control. Beside such
     * a message, an `Input`, `InputGroup` or `Textarea` moves below its label when the two do not
     * fit on one line, and grows to fill the line when they do. A `Textarea` counts as 12rem wide
     * for that, whatever it holds. A `Checkbox`, `Switch` or `Radio` stays on its label's line. A text control sized with a width class, such as
     * `className="w-10"`, keeps that width. One sized with a breakpoint class such as `sm:w-24`, an
     * inline style or the app's own CSS grows beside a message unless a `max-width`, such as
     * `max-w-24`, caps it. To keep a text control on its label's line, put the label and its
     * messages in `Field.Content`. `responsive` is vertical until the nearest
     * `Field.Group` is 28rem wide, then horizontal. Outside a `Field.Group` it stays vertical.
     */
    orientation?: VariantProps<typeof fieldVariants>["orientation"];
    /**
     * The message for an empty required field. A `Field.Error` with no children shows it in place
     * of the browser's or Fuse's message when validation reports a missing required value, also
     * without a `LocaleProvider`. Other constraints, such as a mistyped email or a text that is too
     * short, keep their usual messages, the browser's without a `LocaleProvider`. A `validate`
     * result shows ahead of it. So does an error `Form` holds under the field's name, unless the
     * `Field.Error` names one validity state with `match`.
     */
    requiredMessage?: ReactNode;
  };

/**
 * A field: it links its `Field.Label`, `Field.Description` and `Field.Error` to the control
 * inside it, and holds the control's disabled, invalid and validation state.
 */
export function FieldRoot({
  className,
  orientation = "vertical",
  requiredMessage,
  ref,
  ...props
}: FieldRootProps): ReactElement {
  const hold = useExtensiblePressLayoutHold();
  const mergedRef = useMergedRefs(ref, hold.ref);
  return (
    <DescriptionOwnerContext.Provider value={fieldDescriptionOwner}>
      <RequiredMessageContext value={requiredMessage}>
        <PressHoldOwnerContext value={hold.addOwner}>
          <FieldPrimitive.Root
            data-slot="field"
            data-orientation={orientation}
            className={mergeClassName(className, fieldVariants({ orientation }).root())}
            {...props}
            ref={mergedRef}
          />
        </PressHoldOwnerContext>
      </RequiredMessageContext>
    </DescriptionOwnerContext.Provider>
  );
}

// Track actual legend nodes so a custom render or data-slot keeps the same naming rules.
const LegendRefContext = createContext<((element: HTMLElement | null) => () => void) | null>(null);

// A slot rename never reaches the light DOM observer. Follow wrappers and forwarded slots,
// including hosts whose children are temporarily unassigned.
function descriptionSlotRoots(elements: Set<HTMLElement>, fieldset: HTMLElement) {
  const roots = new Set<ShadowRoot>();
  if (elements.size < 2) return roots;
  for (const element of elements) {
    let node: Node | null = element;
    while (node && node !== fieldset) {
      const root = node.parentElement?.shadowRoot;
      if (root) roots.add(root);
      if (isShadowRoot(node)) node = node.host;
      else if (isElement(node)) node = node.assignedSlot ?? node.parentNode;
      else node = node.parentNode;
    }
  }
  return roots;
}

type FieldsetRootProps = ComponentProps<typeof FieldsetPrimitive.Root>;

/** Props for `Field.Set`. */
type FieldSetProps = Omit<FieldsetRootProps, "aria-describedby" | "disabled"> & {
  /**
   * The ids of elements that describe the set. Outside a `Field.Root`, the set adds the ids of the
   * `Field.Description` parts it holds after these. Inside a root, those descriptions describe the
   * root's control instead.
   */
  "aria-describedby"?: FieldsetRootProps["aria-describedby"];
  /**
   * Whether every field in the set is disabled. A set inside a disabled set is disabled too. It also
   * disables the parts that are not a field themselves, such as a date picker's trigger and
   * calendar.
   */
  disabled?: FieldsetRootProps["disabled"];
};

/**
 * A native fieldset that groups related fields under a `Field.Legend`. The disabled state reaches
 * the non-field parts through `internal/field-set-disabled.ts`.
 */
export function FieldSet({
  className,
  ref,
  "aria-describedby": consumerDescribedBy,
  ...props
}: FieldSetProps): ReactElement {
  const owner = use(DescriptionOwnerContext);
  const disabled = use(FieldSetDisabledContext) || props.disabled === true;
  // A joined string, so an unchanged order bails out of the state update instead of re-rendering.
  const [descriptionIds, setDescriptionIds] = useState("");
  const [{ fieldsetOwner, watchSlots, sync }] = useState(() => {
    const elements = new Set<HTMLElement>();
    let boundary: HTMLElement | null = null;
    let roots = new Set<ShadowRoot>();
    const sync = () => {
      if (boundary) {
        const next = descriptionSlotRoots(elements, boundary);
        for (const root of roots) {
          if (!next.has(root)) root.removeEventListener("slotchange", sync);
        }
        for (const root of next) {
          if (!roots.has(root)) root.addEventListener("slotchange", sync);
        }
        roots = next;
      }
      setDescriptionIds(
        documentOrder([...elements])
          .map((element) => element.id)
          .join(" ")
      );
    };
    const watchSlots = (element: HTMLElement) => {
      boundary = element;
      sync();
      return () => {
        boundary = null;
        for (const root of roots) root.removeEventListener("slotchange", sync);
        roots.clear();
      };
    };
    const fieldsetOwner: DescriptionOwner = {
      _tag: "fieldset",
      add: (element) => {
        elements.add(element);
        sync();
        return () => {
          elements.delete(element);
          sync();
        };
      },
    };
    return { fieldsetOwner, watchSlots, sync };
  });
  const [legendId, setLegendId] = useState<string>();
  const [{ legends, registerLegend }] = useState(() => {
    const legends = new Set<Element>();
    const registerLegend = (element: HTMLElement | null) => {
      if (element) legends.add(element);
      return () => {
        if (element) legends.delete(element);
      };
    };
    return { legends, registerLegend };
  });
  const [fieldset, setFieldset] = useState<HTMLElement | null>(null);
  const mergedRef = useMergedRefs(ref, setFieldset);
  const ownsDescriptions = owner?._tag !== "field";
  // A move, slot reassignment or ID change can reorder or rename descriptions without
  // registering them again, so the set watches its subtree.
  useLayoutEffect(() => {
    if (!fieldset) return;
    // Base UI registers the last legend anywhere below the root. Only a direct child names the set.
    const syncLegend = () => setLegendId([...fieldset.children].find((child) => legends.has(child))?.id);
    syncLegend();
    const stopWatching = ownsDescriptions ? watchSlots(fieldset) : undefined;
    const observer = new MutationObserver(() => {
      syncLegend();
      if (ownsDescriptions) sync();
    });
    observer.observe(fieldset, { childList: true, subtree: true, attributeFilter: ["id", "slot"] });
    return () => {
      observer.disconnect();
      stopWatching?.();
    };
  }, [fieldset, legends, ownsDescriptions, sync, watchSlots]);
  const describedBy = [consumerDescribedBy, descriptionIds].filter(Boolean).join(" ");
  return (
    <DescriptionOwnerContext.Provider value={ownsDescriptions ? fieldsetOwner : owner}>
      <FieldSetDisabledContext value={disabled}>
        <LegendRefContext value={registerLegend}>
          <FieldsetPrimitive.Root
            aria-labelledby={legendId}
            ref={mergedRef}
            data-slot="field-set"
            className={mergeClassName(className, fieldSetClassName)}
            {...definedProps({ ...props, "aria-describedby": describedBy || undefined })}
          />
        </LegendRefContext>
      </FieldSetDisabledContext>
    </DescriptionOwnerContext.Provider>
  );
}

type FieldsetLegendProps = ComponentProps<typeof FieldsetPrimitive.Legend>;

/** Props for `Field.Legend`. */
type FieldLegendProps = Omit<FieldsetLegendProps, "render"> & {
  /**
   * The text size, also written as `data-variant`. `legend` titles the set at a fixed 16px on a
   * 24px line. `label` takes the label text size, to match a `Field.Label`.
   */
  variant?: "legend" | "label";
  /**
   * The element to render in place of the default `div`. In a grid `Field.Set`, pass
   * `render={<legend />}`: the browser keeps a fieldset's first `legend` out of the grid, so the
   * first field takes the first cell, and the legend still names the set. A `div` legend takes
   * the first cell itself.
   */
  render?: FieldsetLegendProps["render"];
};

/** The title of a `Field.Set`. The first `Field.Legend` directly inside the set names it. */
export function FieldLegend({
  className,
  variant = "legend",
  ref,
  ...props
}: FieldLegendProps): ReactElement {
  const mergedRef = useMergedRefs(ref, use(LegendRefContext));
  return (
    <FieldsetPrimitive.Legend
      ref={mergedRef}
      data-slot="field-legend"
      data-variant={variant}
      className={mergeClassName(className, fieldLegendVariants({ variant }))}
      {...definedProps(props)}
    />
  );
}

/**
 * A column of fields, with a wider gap between fields than inside one. A `Field.Root` with
 * `orientation="responsive"` reads its width.
 */
export function FieldGroup({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="field-group" className={cn(fieldGroupClassName, className)} {...props} />;
}

/** A column for a `Field.Title` and `Field.Description` beside a control in a horizontal root. */
export function FieldContent({ className, ...props }: ComponentProps<"div">): ReactElement {
  return <div data-slot="field-content" className={cn(fieldContentClassName, className)} {...props} />;
}

const fieldSetClassName = fieldVariants().set();
const fieldGroupClassName = fieldVariants().group();
const fieldContentClassName = fieldVariants().content();

const fieldTitleClassName = fieldVariants().title();

const fieldLabelClassName = fieldVariants().label();

const fieldDescriptionClassName = fieldVariants().description();

const fieldErrorClassName = fieldVariants().error();

type FieldLabelPrimitiveProps = ComponentProps<typeof FieldPrimitive.Label>;

/** Props for `Field.Label`. */
type FieldLabelProps = Omit<FieldLabelPrimitiveProps, "children"> & {
  /**
   * The label text. With a `Checkbox` as a direct child, the label is a choice row with a pointer
   * cursor. With a horizontal `Field.Root` as its child, holding the `Checkbox` and a
   * `Field.Content`, the label is a bordered choice card. The checkbox then belongs to the inner
   * root, so set `htmlFor` to the checkbox's `id`.
   */
  children?: FieldLabelPrimitiveProps["children"];
};

/** The visible label of the control in its `Field.Root`. */
export function FieldLabel({ className, ...props }: FieldLabelProps): ReactElement {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      data-field-heading=""
      className={mergeClassName(className, fieldLabelClassName)}
      {...definedProps(props)}
    />
  );
}

/** A heading for a control that a `Field.Label` around it already names, as in a choice card. */
export function FieldTitle({ className, ...props }: ComponentProps<"div">): ReactElement {
  return (
    <div
      data-slot="field-title"
      data-field-heading=""
      className={cn(fieldTitleClassName, className)}
      {...props}
    />
  );
}

type FieldControlPrimitiveProps = ComponentProps<typeof FieldPrimitive.Control>;

/** Props for `Field.Control`. */
type FieldControlProps = FieldControlPrimitiveProps & {
  /** The input's initial value when `value` is unset. */
  defaultValue?: FieldControlPrimitiveProps["defaultValue"];
};

/**
 * An unstyled native `input` wired to its `Field.Root`. Pass a control that does not wire itself,
 * such as `Textarea`, to its `render`.
 */
export function FieldControl(props: FieldControlProps): ReactElement {
  const { ref, id, render } = props;
  const { controlId } = useLabelableContext();
  useEarlyTextareaValue(controlId ?? id);
  // Base UI runs the ref of a `render` element ahead of the part's. Taken off the element, it runs
  // between the two steps of the early ref, as `ref` does.
  const rendered = isValidElement<{ ref?: Ref<HTMLElement> }>(render) ? render : null;
  const controlRef = useEarlyInputRef(useMergedRefs(rendered?.props.ref, ref));
  return (
    <FieldPrimitive.Control
      data-slot="field-control"
      {...definedProps(props)}
      ref={controlRef}
      render={rendered === null ? render : cloneElement(rendered, { ref: null })}
    />
  );
}

type FieldDescriptionPrimitiveProps = ComponentProps<typeof FieldPrimitive.Description>;

/** Props for `Field.Description`. */
type FieldDescriptionProps = Omit<FieldDescriptionPrimitiveProps, "children"> & {
  /**
   * The supporting text. Inside a `Field.Root` it describes the root's control. Inside a
   * `Field.Set` and outside any root, it describes the set, so it can follow a `Field.Legend`.
   * Elsewhere it is a plain paragraph.
   */
  children?: FieldDescriptionPrimitiveProps["children"];
};

/**
 * The state Base UI's description reports for a field nobody has touched. Mapped so the type
 * satisfies `useRender`'s record constraint, which the source interface does not.
 */
type UnownedDescriptionState = {
  readonly [K in keyof FieldPrimitive.Description.State]: FieldPrimitive.Description.State[K];
};

const unownedDescriptionState: UnownedDescriptionState = {
  disabled: false,
  touched: false,
  dirty: false,
  valid: null,
  filled: false,
  focused: false,
};

/** Supporting text for a field or a set. */
export function FieldDescription({ className, ...props }: FieldDescriptionProps): ReactElement {
  const owner = use(DescriptionOwnerContext);
  const descriptionClassName = mergeClassName(className, fieldDescriptionClassName);
  if (owner?._tag === "field") {
    return (
      <FieldPrimitive.Description
        data-slot="field-description"
        className={descriptionClassName}
        {...definedProps(props)}
      />
    );
  }
  return (
    <UnownedDescription
      registry={owner?._tag === "fieldset" ? owner : undefined}
      className={descriptionClassName}
      {...props}
    />
  );
}

function UnownedDescription({
  registry,
  className,
  style,
  render,
  ref,
  id,
  ...props
}: FieldDescriptionProps & { registry: DescriptionRegistry | undefined }): ReactElement {
  const generatedId = useId();
  const [element, setElement] = useState<HTMLParagraphElement | null>(null);
  useLayoutEffect(() => (element ? registry?.add(element) : undefined), [registry, element]);
  return useRender<UnownedDescriptionState, HTMLParagraphElement>({
    defaultTagName: "p",
    render,
    ref: ref ? [ref, setElement] : setElement,
    state: unownedDescriptionState,
    props: {
      "data-slot": "field-description",
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Base UI's public className contract accepts strings or state callbacks; useRender does not resolve them.
      className: typeof className === "function" ? className(unownedDescriptionState) : className,
      // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Base UI's public style contract accepts objects or state callbacks; useRender does not resolve them.
      style: typeof style === "function" ? style(unownedDescriptionState) : style,
      ...definedProps(props),
      id: id ?? generatedId,
    },
  });
}

/** One choice in a group of checkboxes or radios that shares one `Field.Root`. */
export function FieldItem(props: ComponentProps<typeof FieldPrimitive.Item>): ReactElement {
  return <FieldPrimitive.Item data-slot="field-item" {...definedProps(props)} />;
}

export function FieldSeparator({
  children,
  className,
  ...props
}: ComponentProps<"div"> & {
  /**
   * Text over the rule, such as a name for the fields after it. The separator writes
   * `data-content="true"` when it has children.
   */
  children?: ReactNode;
}): ReactElement {
  return (
    <div
      data-slot="field-separator"
      data-content={children ? "true" : "false"}
      className={cn("text-sm relative -my-2 h-5 group-data-[variant=outline]/field-group:-mb-2", className)}
      {...props}>
      <Separator className="absolute inset-0 top-1/2" />
      {children ? (
        <span
          className="relative mx-auto block w-fit bg-[var(--surface,var(--background))] px-2 text-[color:var(--surface-muted-foreground,var(--muted-foreground))]"
          data-slot="field-separator-content">
          {children}
        </span>
      ) : null}
    </div>
  );
}

type FieldErrorPrimitiveProps = ComponentProps<typeof FieldPrimitive.Error>;

/** Props for `Field.Error`. */
type FieldErrorProps = Omit<FieldErrorPrimitiveProps, "children"> & {
  /**
   * The message. Children always show, so render the part only while the field is in error, or
   * pass `match` to show them for one validity state. Without children, the part shows the
   * field's own message, and nothing while it has none: an error `Form` holds under the field's
   * name, a `validate` result on `Field.Root`, or Fuse's message for the native constraint the
   * control failed, such as an empty required field or a short text. Fuse's message is in the
   * `LocaleProvider` locale and is worded for the control: an unchecked checkbox, a switch left
   * off, an option not chosen, a missing file or a field to fill out. Without a `LocaleProvider` above it, the part
   * shows the browser's message in the browser's language. Several messages render as a list. To
   * word a message yourself, pass children or a `validate` that returns it. To word only the
   * message for an empty required field, pass `requiredMessage` to `Field.Root`. Place the part
   * directly after the control, ahead of any `Field.Description`, as the labeled composites do.
   */
  children?: FieldErrorPrimitiveProps["children"];
};

/** The field's error message, announced as an alert. */
export function FieldError({ className, children, render, match, ...props }: FieldErrorProps): ReactElement {
  const errorClassName = mergeClassName(className, fieldErrorClassName);
  const hasChildren = Boolean(children);
  const shownMatch = match ?? (hasChildren ? true : undefined);
  const replacement = useConstraintReplacement(hasChildren, shownMatch);
  // Base UI decides whether the part shows and which message it shows, and passes that message to
  // `render` as `children`. Fuse replaces only the browser's own message, after Base UI chose it.
  // Every message source renders through the same target, so a message that changes source keeps
  // the part's element and transition. Children show for every validity state unless the consumer
  // passes `match`. Each key is present only when it has a value: Base UI merges every present
  // key, so a `children={undefined}` would erase the message it renders itself.
  return (
    <FieldPrimitive.Error
      role="alert"
      data-slot="field-error"
      className={errorClassName}
      {...definedProps({ match: shownMatch })}
      {...definedProps(props)}
      {...definedProps({ children: hasChildren ? children : undefined })}
      render={(errorProps, state) => (
        <FieldErrorTarget render={render} errorProps={errorProps} state={state} replacement={replacement} />
      )}
    />
  );
}

/** The arguments Base UI passes a `Field.Error` render function: its props, then its state. */
type FieldErrorRenderArgs = readonly [HTMLProps, FieldPrimitive.Error.State];

/**
 * The element Base UI's `Field.Error` renders, with the props and state it computed, through the
 * consumer's `render` or as a `<div>`. Base UI mounts it only while the part shows or exits, and
 * passes the message it chose as `children`. The target shows Fuse's text in place of the
 * browser's message it replaces.
 */
function FieldErrorTarget({
  render,
  errorProps,
  state,
  replacement,
}: {
  readonly render: FieldErrorPrimitiveProps["render"];
  readonly errorProps: FieldErrorRenderArgs[0];
  readonly state: FieldErrorRenderArgs[1];
  readonly replacement: ReplacedMessage | null;
}): ReactElement {
  const shownMessage = errorProps.children;
  const exiting = state.transitionStatus === "ending";
  const live = replacement !== null && shownMessage === replacement.source ? replacement : null;
  // While the part exits, Base UI keeps showing the message it showed last, which may no longer be
  // the field's. Keep Base UI's message and the swap of the last shown render so the exit shows the
  // same text, and no swap once the last render had none. A replacement that arrives during the
  // exit never showed, so the exit ignores it. When the field fails again during the exit, Base UI
  // passes its new message at once and ends the exit a frame later, so a message other than the
  // kept one takes the live swap.
  const [shown, setShown] = useState<{ readonly message: ReactNode; readonly swap: ReplacedMessage | null }>({
    message: undefined,
    swap: null,
  });
  if (
    !exiting &&
    (shown.message !== shownMessage || shown.swap?.source !== live?.source || shown.swap?.text !== live?.text)
  ) {
    setShown({ message: shownMessage, swap: live });
  }
  const swap = exiting && shownMessage === shown.message ? shown.swap : live;
  const message = swap?.text ?? shownMessage;
  // The state as a plain object, which `useRender`'s state parameter requires.
  const renderState = { ...state };
  // SAFETY: `useRender` calls a render function with the props and state passed here, which are
  // Base UI Field.Error's own render props and state, the arguments its render type names. An
  // element takes no arguments.
  const target = render as useRender.RenderProp<typeof renderState> | undefined;
  return useRender({
    render: target,
    state: renderState,
    props: mergeProps<"div">(errorProps, { children: message }),
    // Base UI already wrote the part's state attributes into `errorProps`.
    stateAttributesMapping: noStateAttributes(renderState),
  });
}

/** A mapping that writes no attribute for any key of the state. */
function noStateAttributes<State extends object>(state: State): Record<keyof State, () => null> {
  // SAFETY: the entries hold one function for every own key of `state`.
  return Object.fromEntries(Object.keys(state).map((key) => [key, () => null])) as Record<
    keyof State,
    () => null
  >;
}

/** The validation half of Base UI's field context, which holds the field's inputs. */
type FieldValidation = FieldRootContextType["validation"];

/** A browser message Fuse replaces, and the message it shows instead. */
type ReplacedMessage = { readonly source: string; readonly text: ReactNode };

/**
 * The browser's own constraint message and the message to show in its place, or `null` when the
 * part has children or the field's error is not the browser's. A missing value shows the
 * `Field.Root`'s `requiredMessage` when it has one. Any other failed constraint shows the
 * dictionary's text, and only under a `LocaleProvider`. Base UI shows the field's first error: a
 * `Form` error under its name unless `match` names one validity state, else the `validate` result
 * or a custom validity the control set, which both mark `customError`, else the browser's
 * `validationMessage`. Only that last one is swapped, so a consumer's message always shows as
 * written, even a `Form` error that repeats the browser's text. The dictionary key is the first
 * failed constraint in the browser's own order, so the wording names what the browser reported
 * whatever `match` shows the part.
 */
function useConstraintReplacement(
  hasChildren: boolean,
  match: FieldErrorPrimitiveProps["match"]
): ReplacedMessage | null {
  const { validityData, validation, name } = useFieldRootContext(false);
  const { elementRef, errors } = useFormContext();
  const localeContext = useOptionalLocale();
  const requiredMessage = use(RequiredMessageContext);
  const flags = validityData.state;
  const browserMessage = validityData.error;
  const formError =
    name !== undefined && name !== "" && Object.hasOwn(errors, name) ? errors[name] : undefined;
  // A `match` that names a validity state shows the field's own error over the `Form`'s.
  const namesValidityState = match !== undefined && match !== true && match !== false;
  const showsFormError =
    !namesValidityState && (Array.isArray(formError) ? formError.length > 0 : Boolean(formError));
  const native =
    !hasChildren && !showsFormError && !flags.customError && flags.valid === false && browserMessage !== "";
  if (native && requiredMessage && firstFailedConstraint(flags) === "valueMissing") {
    return { source: browserMessage, text: requiredMessage };
  }
  // The input is read while rendering because Base UI publishes the validity it read from that
  // input before this render, and the input outlives it.
  const text =
    !native || localeContext === undefined
      ? null
      : constraintMessage(
          flags,
          representativeInput(validation, elementRef),
          localizedStringsFor(fieldStrings, localeContext.locale)
        );
  return text === null ? null : { source: browserMessage, text };
}

/**
 * The input whose validity Base UI read, picked as Base UI picks it: the first eligible invalid
 * input a group registered, else the first eligible one, else the field's own input. An input is
 * eligible when it is enabled and belongs to the surrounding `Form`, if any.
 */
function representativeInput(
  validation: FieldValidation,
  formRef: RefObject<HTMLFormElement | null>
): Element | null {
  if (validation.registeredInputs.size === 0) return validation.inputRef.current;
  const form = formRef.current;
  let fallback: Element | null = null;
  for (const input of validation.registeredInputs.keys()) {
    if (!isEligibleInput(input, form)) continue;
    if (!input.validity.valid) return input;
    fallback ??= input;
  }
  return fallback;
}

/** Base UI's rule for an input that takes part in a field's validation. */
function isEligibleInput(input: HTMLInputElement, form: HTMLFormElement | null): boolean {
  if (input.matches(":disabled")) return false;
  if (form === null || input.form === form) return true;
  return input.form === null && !input.hasAttribute("form");
}

FieldRoot.displayName = "Field.Root";
FieldLabel.displayName = "Field.Label";
FieldDescription.displayName = "Field.Description";
FieldError.displayName = "Field.Error";
FieldControl.displayName = "Field.Control";
FieldItem.displayName = "Field.Item";
FieldContent.displayName = "Field.Content";
FieldGroup.displayName = "Field.Group";
FieldSet.displayName = "Field.Set";
FieldLegend.displayName = "Field.Legend";
FieldSeparator.displayName = "Field.Separator";
FieldTitle.displayName = "Field.Title";
