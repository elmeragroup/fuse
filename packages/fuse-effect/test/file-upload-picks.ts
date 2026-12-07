// The picker and drop simulation for the suites of FileUpload and FileTrigger. The kit opens the
// picker through a detached file input's `showPicker`, so the spy below sees each open and can
// settle it as the browser would.
import { vi } from "vitest";

/**
 * Replaces `showPicker` on file inputs, so a test sees each picker the kit opens instead of the
 * browser's dialog. The spy is restored after the test.
 *
 * @returns The opened inputs, in order, and `choose`, which settles the last one with `files`.
 */
export function stubPicker() {
  const opened: Array<HTMLInputElement> = [];
  vi.spyOn(HTMLInputElement.prototype, "showPicker").mockImplementation(function (this: HTMLInputElement) {
    opened.push(this);
  });
  return {
    opened,
    /** Picks `files` in the last opened picker: sets its files, then fires `change`. */
    choose: (files: ReadonlyArray<File>): void => {
      const input = opened.at(-1);
      if (input === undefined) throw new Error("expected an opened picker");
      input.files = transfer(files).files;
      input.dispatchEvent(new Event("change"));
    },
  };
}

/** A `DataTransfer` carrying `files`, as a pick or a drop delivers them. */
export function transfer(files: ReadonlyArray<File>): DataTransfer {
  const data = new DataTransfer();
  for (const file of files) data.items.add(file);
  return data;
}

/**
 * Fires the drag events of a file drag onto `target` and, with `files`, the drop.
 *
 * @param target - The element the drag enters.
 * @param files - The dropped files, or `undefined` to leave the drag over the target.
 * @returns The drag's `DataTransfer`, to fire a `dragleave` with.
 */
export function drag(target: Element, files: ReadonlyArray<File> | undefined): DataTransfer {
  const dataTransfer = transfer(files ?? [new File(["png"], "drag.png", { type: "image/png" })]);
  const fire = (type: string) =>
    target.dispatchEvent(
      new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer })
    );
  fire("dragenter");
  fire("dragover");
  if (files !== undefined) fire("drop");
  return dataTransfer;
}

/** A PNG image file named `name`. */
export const png = (name: string) => new File(["png"], name, { type: "image/png" });

/** A plain-text file named `name`. */
export const txt = (name: string) => new File(["txt"], name, { type: "text/plain" });

/**
 * Fires a paste of `files` at `target`, composed and cancelable as a browser's paste is.
 *
 * @returns The event, whose `defaultPrevented` tells whether an upload took it.
 */
export function paste(target: EventTarget, files: ReadonlyArray<File>): ClipboardEvent {
  const event = new ClipboardEvent("paste", {
    bubbles: true,
    cancelable: true,
    composed: true,
    clipboardData: transfer(files),
  });
  target.dispatchEvent(event);
  return event;
}

/** A folder of the File and Directory Entries API: files and subfolders, in reader order. */
export type FakeFolder = {
  readonly name: string;
  readonly children: ReadonlyArray<File | FakeFolder>;
  readonly deferRead?: (deliver: () => void) => void;
};

/** The members of a `FileSystemEntry` that core's folder walk reads. */
type FakeEntry = {
  readonly name: string;
  readonly isFile: boolean;
  readonly isDirectory: boolean;
  readonly file?: (done: (file: File) => void) => void;
  readonly createReader?: () => {
    readonly readEntries: (done: (entries: ReadonlyArray<FakeEntry>) => void) => void;
  };
};

const entryOf = (child: File | FakeFolder): FakeEntry =>
  child instanceof File
    ? {
        name: child.name,
        isFile: true,
        isDirectory: false,
        file: (done: (file: File) => void) => done(child),
      }
    : folderEntry(child);

const folderEntry = (folder: FakeFolder): FakeEntry => ({
  name: folder.name,
  isFile: false,
  isDirectory: true,
  createReader: () => {
    let read = false;
    return {
      readEntries: (done: (entries: ReadonlyArray<FakeEntry>) => void) => {
        const batch = read ? [] : folder.children.map(entryOf);
        read = true;
        if (folder.deferRead === undefined) done(batch);
        else folder.deferRead(() => done(batch));
      },
    };
  },
});

/**
 * Drops `folder` on `target`. A synthetic `DataTransfer` cannot hold a folder, so the drop carries
 * an object with the members a browser's drop of a folder has: the `Files` type, the folder as an
 * empty `File`, and an item whose `webkitGetAsEntry` hands out the folder's entry.
 */
export function dropFolder(target: Element, folder: FakeFolder): void {
  const dataTransfer = {
    types: ["Files"],
    files: [new File([], folder.name)],
    items: [{ kind: "file", type: "", getAsFile: () => null, webkitGetAsEntry: () => folderEntry(folder) }],
    dropEffect: "none",
    getData: () => "",
  };
  for (const type of ["dragenter", "dragover", "drop"]) {
    const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
    Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
    target.dispatchEvent(event);
  }
}
