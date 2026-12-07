/**
 * Fuse's SearchField for Effect UI: a labeled `<input type="search">` with a magnifying glass and a
 * clear button, in Fuse's InputGroup and FieldFrame.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. Built as the kit builds its `Input`: a view function whose value lives
 *   in the consumer's model. `onUpdate` reports each edit, `onSubmit` a plain Enter, and `onClear`
 *   the clear button or Escape. It returns a headless component that holds the value the field
 *   mounted with, around its Fuse Field, or around the `LocaleReader` that draws the Field when the
 *   locale comes from the nearest `LocaleProvider`.
 * - Parts: React Fuse's markup, drawn from `InputGroup`: the Root at `size`, an inline-start addon
 *   with the `MagnifyingGlass`, the input with the native cancel button hidden, and an inline-end
 *   addon with an `icon-sm` clear button and the `X`. The Field's root writes `data-empty` while the
 *   value is empty, and the clear button is invisible then, keeping its space. It writes
 *   `data-dirty` while the value differs from the one the field mounted with, after an edit or a
 *   clear, as Base UI's Field does.
 * - Frame: the field draws its own Fuse Field through Fuse's FieldFrame, as React Fuse's draws its
 *   `FieldFrame`: `label` names the searchbox, `description` and the shown error describe it, and
 *   `invalid` marks it `aria-invalid` and shows `errorMessage`. A required field that is invalid and
 *   empty shows `requiredMessage`, else the locale's message for a missing value. Without `label`,
 *   name the input with an `aria-label` on `element`.
 * - Keys, as React Aria's SearchField takes them:
 *   - Enter: with `onSubmit`, a plain Enter sends it with the value, and no Enter, held or with a
 *     modifier, submits the surrounding form. Without it, Enter submits the form natively.
 *   - Escape: on a field holding text, a plain Escape clears it and stops there, so a `Dialog` or
 *     `Sheet` around the field stays open. On an empty field it reaches them and closes them.
 *   - A read-only field leaves both keys to the browser. Keys an input method composes, held keys and
 *     keys with a modifier pass through.
 * - Clear button: named `clearLabel`, else the locale's "Clear search". It is out of the tab order,
 *   since Escape clears from the input, a press keeps focus on the input and moves it there, and it
 *   is disabled while the field is read-only or disabled, a disabled `FieldSet` around it included.
 * - Forms: the input submits its text under the `name` on `element`, and `required` writes the
 *   native attribute, so the browser's constraint check blocks an empty submit.
 *
 * **Decided differences from React Fuse**
 *
 * - The value is controlled by the model: no `defaultValue`, so a native form reset leaves the value
 *   as the model holds it.
 * - A clear sends one message. `onClear`'s when given, which empties the value in the consumer's
 *   update, else `onUpdate` with `""`. React Fuse calls `onChange("")` and then `onClear`; an Effect
 *   UI event sends one message.
 * - Native attributes, such as `name`, `placeholder`, `autocomplete`, `maxlength` and `aria-label`,
 *   go on `element`, the consumer's `h.input`, as kit parts take them. The input takes a mount of
 *   Fuse's for its keys, so `element` carries no mount of its own.
 * - No Form error by `name`, and no `isErrorMessageAlwaysShown`, as Fuse's FieldFrame records.
 * - No `filter`, as React Fuse's SearchField types none: its numeric filter belongs to `Input` and
 *   `InputGroup.Input`.
 * - `labelHidden`, `pending` and `success` are Fuse's labeled options, which every framed composite
 *   takes. React Fuse's SearchField has none of them.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import type { InputElement } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";

import { searchFieldStrings } from "@elmeragroup/fuse-core/components/search-field/intl/index";
import { isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";

import { MagnifyingGlass, X } from "./icons";
import { InputGroup } from "./input-group";
import type { InputGroupSize } from "./input-group";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";

const LocaleReader = makeLocaleReader("SearchField");

/**
 * The controlled value and state for `SearchField`.
 *
 * - `value`: what the input shows. The consumer stores what `onUpdate` and `onClear` report and
 *   passes it back.
 * - `disabled`: disables the input and the clear button.
 * - `readOnly`: the input keeps its text with the muted read-only fill, the clear button is
 *   disabled, and Enter and Escape keep their native behavior.
 * - `required`: the native `required` attribute.
 */
export type SearchFieldProps = {
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
};

/**
 * Options for `SearchField`: the value, the messages, the labeled frame's options, and Fuse's
 * `size`, `invalid` and `clearLabel`.
 *
 * @template Msg - The message the field sends.
 * @template R - The input element's requirements.
 */
export type SearchFieldOptions<Msg, R> = FieldFrameOptions<Msg> & {
  /** The key of the field among its siblings, as a kit component's. Two search fields in one view each need one. */
  readonly key?: string | undefined;
  readonly props: SearchFieldProps;
  /** The consumer's `h.input`, carrying the native attributes, such as `name` and `placeholder`. `h.input` when left out. */
  readonly element?: InputElement<Msg, R> | undefined;
  /** The message an edit sends, from the value the user left in the field. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /**
   * The message a plain Enter sends, with the value. With it, no Enter in an editable field submits
   * the surrounding form. Without it, Enter submits the form, as in any text input.
   */
  readonly onSubmit?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /**
   * The message the clear button or Escape sends. The consumer's update empties the value. Without
   * it, a clear sends `onUpdate` with `""`.
   */
  readonly onClear?: (() => NoInfer<Msg> | undefined) | undefined;
  /** The clear button's name. The locale's "Clear search" when left out. */
  readonly clearLabel?: string | undefined;
  /** The field box's control size, written as `data-size`. The clear button follows it. `default` when left out. */
  readonly size?: InputGroupSize | undefined;
  /** Whether the field is invalid: the input is marked `aria-invalid` and the error shows. */
  readonly invalid?: boolean | undefined;
  /** The input's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  /** The locale of the clear button's name and the missing value's message. The nearest `LocaleProvider`'s when left out. */
  readonly locale?: string | undefined;
  /** Extra classes, merged onto the Field's root. */
  readonly className?: string | undefined;
};

/** What the input's keys ask for: a submit of the value, or a clear. */
const KeyRequest = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("submit"), value: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("clear") }),
]);

/** What the keys read, kept current from the mount's args. */
const KeysArgs = Schema.Struct({ value: Schema.String, submits: Schema.Boolean, readOnly: Schema.Boolean });

/**
 * Whether the keydown is one React Aria's SearchField leaves alone: a held key's auto-repeat, or a
 * key with a modifier.
 */
const isRepeatOrModified = (event: KeyboardEvent): boolean =>
  event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

/** Whether an input method composes the key. keyCode 229 marks one in browsers that omit `isComposing`. */
const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

/**
 * Takes the input's Enter and Escape natively, as React Fuse's handler does, because an Effect UI
 * handler cancels a key only when it sends a message, and a held or modified Enter must be canceled
 * without one. Escape on text also stops there, so no overlay's listener sees it.
 */
const TakeKeys = Mount.makeStream(
  "Fuse.SearchField.TakeKeys",
  { args: KeysArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (input: unknown, args, changes) => {
    if (!isHTMLElementNamed(input, "input")) return Stream.empty;
    let latest = args;
    const requests = Stream.callback<typeof KeyRequest.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const onKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || latest.readOnly || isComposing(event)) return;
            if (event.key === "Enter" && latest.submits) {
              event.preventDefault();
              if (!isRepeatOrModified(event))
                Queue.offerUnsafe(queue, { kind: "submit", value: latest.value });
              return;
            }
            if (isRepeatOrModified(event)) return;
            // A script may have written the input's text without an edit, so the model can be empty
            // while the input is not.
            if (event.key === "Escape" && (latest.value !== "" || input.value !== "")) {
              event.preventDefault();
              event.stopPropagation();
              if (latest.value === "") input.value = "";
              Queue.offerUnsafe(queue, { kind: "clear" });
            }
          };
          input.addEventListener("keydown", onKeyDown);
          return onKeyDown;
        }),
        (onKeyDown) => Effect.sync(() => input.removeEventListener("keydown", onKeyDown))
      )
    );
    const follow = Stream.drain(
      Stream.tap(changes, (next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(requests, follow);
  }
);

/**
 * Keeps focus on the input through a press on the clear button and moves it there: the press's
 * `mousedown` is canceled, so on touch the on-screen keyboard stays up, and the click focuses the
 * group's control.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
const FocusInputOnClear = Mount.makeStream("Fuse.SearchField.FocusInputOnClear", {}, (button: unknown) =>
  isHTMLElement(button)
    ? Stream.callback<never>(() =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const hold = (event: MouseEvent) => event.preventDefault();
            const focus = () =>
              button
                .closest('[data-slot="input-group"]')
                ?.querySelector<HTMLElement>(":scope > [data-input-group-control]")
                ?.focus();
            button.addEventListener("mousedown", hold);
            button.addEventListener("click", focus);
            return { hold, focus };
          }),
          ({ hold, focus }) =>
            Effect.sync(() => {
              button.removeEventListener("mousedown", hold);
              button.removeEventListener("click", focus);
            })
        )
      )
    : Stream.empty
);

/**
 * Holds the value the field mounted with, as Base UI's Field keeps its initial value, so the Field
 * writes `data-dirty` while the model's value differs from it.
 */
const MountedValue = Html.component({
  name: "FuseSearchFieldMountedValue",
  props: Schema.Struct({ value: Schema.String }),
  model: Schema.Struct({ initial: Schema.String }),
  message: Schema.Never,
}).make({
  init: ({ props }) => ({ initial: props.value }),
  update: ($) => $.model,
  parts: (_, model) => ({ initial: model.initial }),
});

/**
 * Fuse's SearchField, inside its own Fuse Field. It returns the Field, or the `LocaleReader` that
 * draws it in the nearest provider's locale.
 *
 * @template Msg - The message the field sends.
 * @template R - The input element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The value, the messages, the frame's options, `size`, `invalid` and `clearLabel`.
 * @returns The component that holds the mounted value, around the Field or the `LocaleReader`.
 */
export const SearchField = <Msg, R = never>(h: Html.H<Msg>, options: SearchFieldOptions<Msg, R>) => {
  const {
    key,
    props,
    element,
    onUpdate,
    onSubmit,
    onClear,
    clearLabel,
    size = "default",
    invalid = false,
    id,
    locale,
    className,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
  } = options;
  const frameOptions: FieldFrameOptions<Msg> = {
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
    pending,
    success,
  };
  const readOnly = props.readOnly === true;
  const required = props.required === true;
  // The message a clear sends, read when the press or the key happens.
  const cleared = (): Msg | undefined => (onClear !== undefined ? onClear() : onUpdate?.({ value: "" }));
  const draw = (resolved: string, initial: string) =>
    FieldFrame<Msg, R, "label">(h, {
      heading: "label",
      options: frameOptions,
      locale: resolved,
      empty: props.value === "",
      className,
      state: {
        id,
        invalid: invalid ? true : undefined,
        disabled: props.disabled,
        filled: props.value !== "",
        dirty: props.value !== initial,
        required,
      },
      view: (frame) => {
        const disabled = frame.disabled;
        const keys = TakeKeys({ value: props.value, submits: onSubmit !== undefined, readOnly }).pipe(
          Mount.map((request) =>
            request.kind === "submit"
              ? (onSubmit?.({ value: request.value }) ?? Component.noop)
              : (cleared() ?? Component.noop)
          )
        );
        const input = InputGroup.Input<Msg, R>(h, {
          element: frame
            .control(element ?? h.input)
            .attrs({
              type: "search",
              readonly: readOnly ? "" : undefined,
              required: required ? "" : undefined,
            })
            // The native cancel button would double the clear button.
            .class("[&::-webkit-search-cancel-button]:hidden")
            .onMount(keys),
          props: { value: props.value, disabled },
          onUpdate,
        });
        const strings = new LocalizedStringFormatter(resolved, searchFieldStrings);
        const clear = InputGroup.Button(h, {
          size: "icon-sm",
          element: h.button
            .attrs({ "aria-label": clearLabel ?? strings.format("clear"), tabindex: "-1" })
            // Hidden while the field is empty, keeping its space so the text does not shift.
            .class("group-data-empty/field:invisible")
            .onMount(FocusInputOnClear()),
          props: { disabled: readOnly || disabled },
          onPress: cleared(),
        }).children(X(h, { element: h.svg }));
        return frame.draw(
          InputGroup.Root(h.div, { size }).children(
            InputGroup.Addon(h.div.class("text-foreground"), { align: "inline-start" }).children(
              MagnifyingGlass(h, { element: h.svg })
            ),
            input,
            InputGroup.Addon(h.div, { align: "inline-end" }).children(clear)
          )
        );
      },
    });
  // The clear button's name needs the locale before the frame draws, so a locale from the nearest
  // provider draws the whole field inside a `LocaleReader`.
  return MountedValue(h, {
    key,
    props: { value: props.value },
    view: ({ initial }) =>
      locale === undefined
        ? LocaleReader(h, { view: (reader) => draw(reader.locale ?? DEFAULT_LOCALE, initial) })
        : draw(locale, initial),
  });
};
