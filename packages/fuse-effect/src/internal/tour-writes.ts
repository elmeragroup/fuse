// A storage's record writes, kept outside every `Tour` view. React Fuse's Provider keeps its write
// chain outside the React tree, so a run the app ends by leaving the tour's page still saves. The
// kit stops a component's commands when it unmounts, so a write held there would be lost: here a
// write the tour accepted stays queued until the storage has answered the one before it.
import type { TourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecordChange } from "@elmeragroup/fuse-core/components/tour/tour-session";
import type { TourStorage } from "@elmeragroup/fuse-core/dom/tour/tour-storage";

/** One record change and the records it belongs to, as the storage's `write` takes them. */
export type TourWrite = { readonly records: TourRecords; readonly change: TourRecordChange };

/**
 * One storage's writes. It sends one write at a time and the next only once the storage has
 * answered. A write that fails drops the writes queued behind it, and the line takes none until a
 * read of the storage answers, since every tour on it keeps its records in memory from then on.
 */
class TourWriteLine {
  readonly #storage: TourStorage;
  readonly #failureListeners = new Set<(cause: unknown) => void>();
  #queued: TourWrite[] = [];
  #writing = false;
  #refusing = false;

  constructor(storage: TourStorage) {
    this.#storage = storage;
  }

  /** Queues `write` behind the writes already queued, unless the storage has failed. */
  enqueue(write: TourWrite): void {
    if (this.#refusing) return;
    this.#queued.push(write);
    this.#next();
  }

  /** Drops the queued writes and takes none until `recover`: a write failed. */
  #fail(): void {
    this.#queued = [];
    this.#refusing = true;
  }

  /** Takes writes again, once a read of the storage has answered. */
  recover(): void {
    this.#refusing = false;
  }

  /**
   * Calls `listener` with what a failed write threw, until the returned function removes it.
   *
   * @param listener - Called once per failed write.
   * @returns The function that removes it.
   */
  onFailure(listener: (cause: unknown) => void): () => void {
    this.#failureListeners.add(listener);
    return () => {
      this.#failureListeners.delete(listener);
    };
  }

  #next(): void {
    if (this.#writing) return;
    const write = this.#queued.shift();
    if (write === undefined) return;
    this.#writing = true;
    // A consumer's `write` may throw instead of rejecting, which the async function turns into a
    // rejection.
    const written = (async () => this.#storage.write(write.records, write.change))();
    written.then(
      () => {
        this.#writing = false;
        this.#next();
      },
      (cause: unknown) => {
        this.#writing = false;
        this.#fail();
        for (const listener of this.#failureListeners) listener(cause);
      }
    );
  }
}

const lines = new WeakMap<TourStorage, TourWriteLine>();

/**
 * The write line of `storage`, the same one for every `Tour` that writes to it.
 *
 * @param storage - The tour's storage.
 * @returns Its write line.
 */
export const tourWrites = (storage: TourStorage): TourWriteLine => {
  const existing = lines.get(storage);
  if (existing !== undefined) return existing;
  const line = new TourWriteLine(storage);
  lines.set(storage, line);
  return line;
};
