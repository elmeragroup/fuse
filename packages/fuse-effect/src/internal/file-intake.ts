// The file intake FileUpload and FileTrigger share: React Fuse's picker, paste, folder and posting
// rules, which the kit's `FileDrop` lacks. It is a headless component in the kit's style, as
// `panel-focus.ts` is. Its parts send its own messages, its `update` opens the picker through
// `HtmlFiles.pick`, and every source ends in core's `split`, so a pick, a drop and a paste are judged
// as React Fuse judges them. Its events keep the kit's `Picked` and `Rejected` shapes, so a consumer's
// handlers read the same as on the kit's `FileDrop`.
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Command from "effect/ui/Command";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as HtmlFiles from "effect/ui/html/HtmlFiles";
import { FileDropProps, FileDropRejectReason } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { deepActiveElement } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement, isHTMLElementNamed, isShadowRoot } from "@elmeragroup/fuse-core/dom/dom-node";
import * as Accept from "@elmeragroup/fuse-core/dom/file-upload/accept";
import {
  isFileDrag,
  registerDocumentDropGuard,
} from "@elmeragroup/fuse-core/dom/file-upload/document-drop-guard";
import { expand, read } from "@elmeragroup/fuse-core/dom/file-upload/read-files";
import type { ReadEntry } from "@elmeragroup/fuse-core/dom/file-upload/read-files";
import { split } from "@elmeragroup/fuse-core/dom/file-upload/split-files";
import type { SplitEntry } from "@elmeragroup/fuse-core/dom/file-upload/split-files";
import { pressesRegion } from "@elmeragroup/fuse-core/dom/own-click";
import { isTextEntry } from "@elmeragroup/fuse-core/dom/text-entry";

// `Schema.File`, so a log or a page state that records a pick encodes each file's bytes, as the kit
// asks of a `File` kept in a Model. Two files are equal only when they are the same object: the
// derived equivalence compares a file's name, type, size and time, which a revision with other
// bytes can share, so a changed `files` prop or posting input's arg could look unchanged.
const FileSchema = Schema.File.pipe(Schema.overrideToEquivalence(() => (left, right) => left === right));

const FileArray = Schema.Array(FileSchema);

/** The props the intake reads: the kit `FileDrop`'s, then React Fuse's that the kit lacks. */
export const FileIntakeProps = Schema.Struct({
  ...FileDropProps.fields,
  directory: Schema.optional(Schema.Boolean),
  capture: Schema.optional(Schema.Literals(["user", "environment"])),
  name: Schema.optional(Schema.String),
  files: Schema.optional(FileArray),
  required: Schema.optional(Schema.Boolean),
});

/** Why the intake rejected an entry that is not a file: a folder, or a file it could not read. */
export const FileIntakeEntryReason = Schema.Literals(["directory", "unreadable"]);

/**
 * What the intake emits: the kit's `Picked` and `Rejected`, and `RejectedEntries` for the folders
 * and unreadable files of a drop or paste, which carry a path rather than a `File`.
 */
export const FileIntakeEvents = UiSchema.TaggedEnum({
  Picked: { files: FileArray },
  Rejected: { files: FileArray, reason: FileDropRejectReason },
  RejectedEntries: { names: Schema.Array(Schema.String), reason: FileIntakeEntryReason },
});

/** What the intake emits. */
export type FileIntakeEvents = typeof FileIntakeEvents.Type;

const Entry = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("file"), file: FileSchema }),
  Schema.Struct({ kind: FileIntakeEntryReason, name: Schema.String }),
]);

const FileIntakeMessage = UiSchema.TaggedEnum({
  ClickedTrigger: {},
  Received: { entries: Schema.Array(Entry) },
});

type Props = typeof FileIntakeProps.Type;

/**
 * `props` with each of its `files` marked to compare by reference. The kit compares a child's props
 * with `Equal.equals`, which finds any two files equal, so without the mark a file replaced by
 * another of the same name would leave the intake's parts, and the bytes they post, as they were.
 * A file never changes, so marking it changes nothing else about it.
 *
 * @param props - The props the intake's caller was given.
 * @returns The props to give the intake.
 */
export const withFileIdentity = (props: Props | undefined): Props | undefined =>
  props?.files === undefined ? props : { ...props, files: props.files.map(Equal.byReferenceUnsafe) };

const fileEntries = (files: ReadonlyArray<File>): ReadonlyArray<SplitEntry> =>
  files.map((file) => ({ kind: "file", file }));

/**
 * React Fuse's split, then the kit's `maxSize`: folders and unreadable entries, then `accept`, then
 * the count of the files that pass it, then the size of those left. Nonempty groups emit in that
 * order, after `Picked`.
 */
const classify = (entries: ReadonlyArray<SplitEntry>, props: Props): ReadonlyArray<FileIntakeEvents> => {
  if (entries.length === 0 || props.disabled === true) return [];
  const { accepted, rejected } = split(entries, {
    accept: Accept.parse(props.accept?.join(",")),
    multiple: props.multiple === true,
  });
  const maxSize = props.maxSize;
  const tooLarge = (file: File) => maxSize !== undefined && BigInt(file.size) > maxSize;
  const filesWith = (reason: "type" | "count") =>
    rejected.flatMap((rejection) => (rejection.reason === reason ? [rejection.file] : []));
  const namesWith = (reason: "directory" | "unreadable") =>
    rejected.flatMap((rejection) => (rejection.reason === reason ? [rejection.name] : []));
  const groups: ReadonlyArray<FileIntakeEvents> = [
    FileIntakeEvents.Picked({ files: accepted.filter((file) => !tooLarge(file)) }),
    FileIntakeEvents.Rejected({ files: filesWith("type"), reason: "invalid-type" }),
    FileIntakeEvents.Rejected({ files: filesWith("count"), reason: "too-many-files" }),
    FileIntakeEvents.Rejected({ files: accepted.filter(tooLarge), reason: "file-too-large" }),
    FileIntakeEvents.RejectedEntries({ names: namesWith("directory"), reason: "directory" }),
    FileIntakeEvents.RejectedEntries({ names: namesWith("unreadable"), reason: "unreadable" }),
  ];
  return groups.filter((event) => (event._tag === "RejectedEntries" ? event.names : event.files).length > 0);
};

/**
 * Opens a folder picker. `HtmlFiles.pick` takes no `webkitdirectory`, so this opens a detached file
 * input of its own with it, through the host's `showPicker`, as `HtmlFiles.pick` opens its input.
 * It takes `multiple`, as React Fuse's folder input does.
 */
const PickFolder = Command.make(
  "Fuse.FileUpload.pickFolder",
  { args: { multiple: Schema.Boolean } },
  ({ multiple }) =>
    Effect.flatMap(Html.Host, (host) =>
      Effect.callback<HtmlFiles.Picked>((resume) => {
        const input = document.createElement("input");
        input.type = "file";
        input.multiple = multiple;
        input.setAttribute("webkitdirectory", "");
        const settle = (files: ReadonlyArray<File>) => resume(Effect.succeed({ opened: true, files }));
        input.onchange = () => settle(Array.from(input.files ?? []));
        input.oncancel = () => settle([]);
        if (!host.showPicker(input)) return resume(Effect.succeed({ opened: false, files: [] }));
        return Effect.sync(() => {
          input.onchange = null;
          input.oncancel = null;
        });
      })
    )
);

/** The element of every mounted intake root, so a paste and a surface click find the nearest one. */
const roots = new WeakSet<Node>();

/** The nearest intake root above `node`, walking out of shadow roots to their hosts. */
const nearestRoot = (node: Node): Node | null => {
  for (let current: Node | null = node; current !== null;) {
    if (roots.has(current)) return current;
    const parent: Node | null = current.parentNode;
    current = parent !== null && isShadowRoot(parent) ? parent.host : parent;
  }
  return null;
};

/**
 * The root the host delivered the current drop to, by its owner id. The host hands a drop to the
 * innermost element with a file drop target, which may be a root, a kit `FileDrop` nested in one,
 * or another target, so a root takes a drop only when the host chose that root. The root's drop
 * handler claims the drop while the host delivers it, before the event bubbles to the root's
 * listener, which reads the items. The claim ends after the event's task.
 */
let claimedDrop: string | undefined;

const claimDrop = (owner: string): undefined => {
  if (claimedDrop === undefined) {
    setTimeout(() => {
      claimedDrop = undefined;
    });
  }
  claimedDrop = owner;
  return undefined;
};

/**
 * The part of a host's record of an element that says whether it is a drop target: its handlers
 * and the `accepts` of its drop options, as `Html`'s `dropTarget` writes them.
 */
const HostRecord = Schema.Struct({
  v: Schema.Struct({
    handlers: Schema.Struct({ drop: Schema.optional(Schema.Unknown) }),
    eventOptions: Schema.Struct({
      drop: Schema.optional(Schema.Struct({ accepts: Schema.optional(Schema.Array(Schema.String)) })),
    }),
  }),
});

const decodeHostRecord = Schema.decodeUnknownOption(HostRecord);

/** The drag types `node` accepts as a drop target in the host that keys its record under `key`. */
const dropTypesOf = (node: EventTarget, key: symbol): ReadonlyArray<string> =>
  Option.match(decodeHostRecord(Object.getOwnPropertyDescriptor(node, key)?.value), {
    onNone: () => [],
    onSome: ({ v }) => (v.handlers.drop === undefined ? [] : (v.eventOptions.drop?.accepts ?? [])),
  });

/**
 * Whether another app's host took this drop: an element between the drop's target and `root` that
 * the root's host did not draw, and that is a drop target accepting the drag. Each host hands a drop
 * to the innermost drop target of its own, so an app mounted inside the root hands it to its target
 * too, and the root then leaves it alone. A host keys each element's record under a symbol of its
 * own and keeps no public trace of a drop it delivered, so this reads those records as the host's
 * `accepts` check reads them. Effect UI's kit gives a drop to both nested apps' targets the same
 * way, which only the kit can fix.
 */
const otherAppTook = (event: DragEvent, root: Element): boolean => {
  const own = new Set(Object.getOwnPropertySymbols(root));
  const types = Array.from(event.dataTransfer?.types ?? [], (type) => type.toLowerCase());
  for (const node of event.composedPath()) {
    if (node === root) return false;
    for (const key of Object.getOwnPropertySymbols(node)) {
      if (own.has(key)) continue;
      const accepts = dropTypesOf(node, key);
      if (accepts.some((type) => types.includes(type.toLowerCase()))) return true;
    }
  }
  return false;
};

/**
 * The listeners of one root: its drops, and the document's pastes while focus is inside it. The
 * root also registers with the document's drop guard, so a file dropped outside every drop target
 * does not open in the tab.
 */
const listen = (
  root: HTMLElement,
  latest: () => TakeFilesArgs,
  receive: (entries: ReadonlyArray<ReadEntry>) => void
): (() => void) => {
  const ownerDocument = root.ownerDocument;
  const disabled = () => latest().disabled;
  roots.add(root);
  const releaseGuard = registerDocumentDropGuard(ownerDocument);
  // Paste listens on the document, because Firefox targets `<body>` for a paste while a button has
  // focus. Only the root nearest the focus takes it, and a text field inside keeps its own paste.
  const focusedInside = () => {
    const active = deepActiveElement(ownerDocument);
    return active !== null && nearestRoot(active) === root && !isTextEntry(active);
  };
  const onBeforePaste = (event: Event) => {
    // Canceled so Safari enables its Paste menu item.
    if (!disabled() && focusedInside()) event.preventDefault();
  };
  const onPaste = (event: ClipboardEvent) => {
    if (disabled() || !focusedInside() || event.clipboardData === null) return;
    const entries = read(event.clipboardData);
    if (entries.length === 0) return;
    event.preventDefault();
    receive(entries);
  };
  // The host delivers the drop first and cancels it. The items are read here, during the event,
  // because only they hand out a dropped folder, and the browser empties them once it ends.
  const onDrop = (event: DragEvent) => {
    if (claimedDrop !== latest().owner || event.dataTransfer === null) return;
    claimedDrop = undefined;
    if (!disabled() && isFileDrag(event.dataTransfer) && !otherAppTook(event, root)) {
      receive(read(event.dataTransfer));
    }
  };
  ownerDocument.addEventListener("beforepaste", onBeforePaste);
  ownerDocument.addEventListener("paste", onPaste);
  root.addEventListener("drop", onDrop);
  return () => {
    releaseGuard();
    roots.delete(root);
    ownerDocument.removeEventListener("beforepaste", onBeforePaste);
    ownerDocument.removeEventListener("paste", onPaste);
    root.removeEventListener("drop", onDrop);
  };
};

/** What the root's listeners read, kept current from the mount's args. */
const TakeFilesArgs = Schema.Struct({
  disabled: Schema.Boolean,
  directory: Schema.Boolean,
  owner: Schema.String,
});

type TakeFilesArgs = typeof TakeFilesArgs.Type;

/** The selector of FileUpload's trigger, which a surface click presses and the posting input focuses. */
const TRIGGER = '[data-slot="file-upload-trigger"]';

// A part's decoration builder has no element type, so each mount takes any node and acts only on an
// HTML element, which a root, a zone and an input always are in a browser host.
const TakeFiles = Mount.makeStream(
  "Fuse.FileUpload.TakeFiles",
  { args: TakeFilesArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (root: unknown, args, changes) => {
    if (!isHTMLElement(root)) return Stream.empty;
    let latest = args;
    const drops = Stream.callback<{
      readonly entries: ReadonlyArray<ReadEntry>;
      readonly directory: boolean;
    }>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() =>
          listen(
            root,
            () => latest,
            (entries) => {
              Queue.offerUnsafe(queue, { entries, directory: latest.directory });
            }
          )
        ),
        (stop) => Effect.sync(stop)
      )
    );
    // A dropped folder is walked after the event, in the mount's scope, so an unmount aborts the
    // walk and no further folder is read. Walks run side by side and each drop is taken once its
    // walk ends, so a slow folder holds back no later drop or paste.
    const received = Stream.mapEffect(
      drops,
      ({ entries, directory }) => Effect.promise((signal) => expand(entries, { directory, signal })),
      { concurrency: "unbounded", unordered: true }
    );
    const follow = Stream.drain(
      Stream.tap(changes, (next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(received, follow);
  }
);

/** The first enabled trigger of `root`, not one of a root nested inside it. */
const firstTrigger = (root: Node): HTMLElement | undefined =>
  isHTMLElement(root)
    ? Array.from(root.querySelectorAll<HTMLElement>(TRIGGER)).find(
        (trigger) => nearestRoot(trigger) === root && !trigger.matches(":disabled")
      )
    : undefined;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const OpenFromSurface = Mount.make("Fuse.FileUpload.OpenFromSurface", {}, (zone: unknown) => {
  if (!isHTMLElement(zone)) return Effect.succeed(Component.noop);
  // A click on the zone's empty surface presses the root's trigger, so the picker opens from the same
  // user action, through the trigger's own message. The click is marked handled, so an enclosing
  // zone skips it, and it still bubbles to the document.
  const open = (event: MouseEvent) => {
    if (event.defaultPrevented || !pressesRegion(event.target, zone)) return;
    const root = nearestRoot(zone);
    const trigger = root === null ? undefined : firstTrigger(root);
    if (trigger === undefined) return;
    event.preventDefault();
    trigger.click();
  };
  return Effect.acquireRelease(
    Effect.sync(() => zone.addEventListener("click", open)),
    () => Effect.sync(() => zone.removeEventListener("click", open))
  ).pipe(Effect.as(Component.noop));
});

/** Makes `input.files` hold exactly `files`. Assigning it fires no `change`. */
const writeFiles = (input: HTMLInputElement, files: ReadonlyArray<File>): void => {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  input.files = transfer.files;
};

const PostFiles = Mount.make(
  "Fuse.FileUpload.PostFiles",
  { args: { files: FileArray } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (input: unknown, args, changes) => {
    if (!isHTMLElementNamed(input, "input")) return Effect.succeed(Component.noop);
    let files = args.files;
    // Chromium and WebKit empty a file input after a native form reset's event, so the list is
    // written back in the task after it.
    const onReset = (event: Event) => {
      if (event.target === input.form) {
        setTimeout(() => {
          if (!event.defaultPrevented) writeFiles(input, files);
        });
      }
    };
    // The browser focuses an invalid input on a blocked submit. The input hands that focus on.
    const onFocus = () => {
      const root = nearestRoot(input);
      if (root !== null) firstTrigger(root)?.focus();
    };
    const tree = input.getRootNode();
    return Effect.acquireRelease(
      Effect.sync(() => {
        writeFiles(input, files);
        tree.addEventListener("reset", onReset, true);
        input.addEventListener("focus", onFocus);
      }),
      () =>
        Effect.sync(() => {
          tree.removeEventListener("reset", onReset, true);
          input.removeEventListener("focus", onFocus);
        })
    ).pipe(
      Effect.andThen(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            files = next.files;
            writeFiles(input, files);
          })
        )
      ),
      Effect.as(Component.noop)
    );
  }
);

/** The flag attributes the kit writes: an empty value while on, absent while off. */
const flag = (on: boolean): string | undefined => (on ? "" : undefined);

/**
 * The intake: `trigger` opens the picker, `root` takes drops and pastes, `surface` opens the picker
 * from a click on its empty surface, and `input` posts `files` with a native form. `surface` and
 * `input` find the root's first enabled FileUpload trigger.
 */
export const FileIntake = Html.component({
  name: "FuseFileIntake",
  props: FileIntakeProps,
  model: Schema.Struct({}),
  message: FileIntakeMessage,
  events: FileIntakeEvents,
  restore: false,
}).make({
  init: () => ({}),
  update: {
    ClickedTrigger: ($) => {
      if ($.props.disabled === true) return $.model;
      const completed = ({ opened, files }: HtmlFiles.Picked) =>
        FileIntakeMessage.Received({ entries: opened ? fileEntries(files) : [] });
      return $.run(
        $.props.directory === true
          ? Command.map(PickFolder.make({ multiple: $.props.multiple === true }), completed)
          : HtmlFiles.pick(completed, {
              accept: $.props.accept,
              multiple: $.props.multiple,
              capture: $.props.capture,
            })
      );
    },
    Received: ($, { entries }) => $.emit(...classify(entries, $.props)),
  },
  parts: (p) => {
    const props = p.props;
    const disabled = props.disabled === true;
    const owner = p.id("drop");
    return {
      disabled,
      root: p.part((b) =>
        b
          .on("drop", () => claimDrop(owner))
          .onMount(
            TakeFiles({ disabled, directory: props.directory === true, owner }).pipe(
              Mount.map((entries) => FileIntakeMessage.Received({ entries }))
            )
          )
      ),
      trigger: p.part("button", (b) =>
        b
          .attrs({ type: "button", "aria-disabled": undefined, "data-disabled": flag(disabled) })
          .disabled(disabled)
          .on("click", FileIntakeMessage.ClickedTrigger())
      ),
      surface: p.part((b) => (disabled ? b : b.onMount(OpenFromSurface()))),
      input: p.part("input", (b) =>
        b
          .attrs({
            type: "file",
            tabindex: "-1",
            "aria-hidden": "true",
            multiple: "",
            name: props.name,
            required: flag(props.required === true),
          })
          .disabled(disabled)
          .onMount(PostFiles({ files: props.files ?? [] }))
      ),
    };
  },
});
