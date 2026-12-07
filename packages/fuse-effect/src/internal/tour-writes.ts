// A storage's reads and record writes, kept outside every `Tour` view. React Fuse's Provider keeps
// its write chain outside the React tree, so a run the app ends by leaving the tour's page still
// saves. The kit stops a component's commands when it unmounts, so a write or a read held there
// would be lost: here a write the tour accepted stays queued until the storage has answered the one
// before it, and a read settles the line whether or not its `Tour` is still drawn.
import {
  mergeTourRecords,
  NO_TOUR_RECORDS,
  parseTourRecords,
} from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecord, TourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecordChange } from "@elmeragroup/fuse-core/components/tour/tour-session";
import type { TourStorage } from "@elmeragroup/fuse-core/dom/tour/tour-storage";

/**
 * One record change, the records of the `Tour` that made it, and that `Tour`'s name, the name its
 * tree is marked under.
 */
export type TourWrite = {
  readonly owner: string;
  readonly records: TourRecords;
  readonly change: TourRecordChange;
};

/** What a read through the line gave its `Tour`: the records, or what the storage threw. */
export type TourRead =
  | { readonly _tag: "Answered"; readonly records: TourRecords }
  | { readonly _tag: "Failed"; readonly cause: unknown };

/** A write as the storage's `write` takes it. */
type Sent = { readonly records: TourRecords; readonly change: TourRecordChange };

/** A write that landed while a read was on the way, and when, on the line's clock. */
type Landed = { readonly sent: Sent; readonly at: number };

const recordOf = (records: TourRecords, tourId: string): TourRecord | undefined =>
  Object.hasOwn(records, tourId) ? records[tourId] : undefined;

/**
 * `records` with `change` applied after them. The change's record meets the one held by the
 * records' merge policy and wins a tie, since it came later. The records and the change it returns
 * carry the one resulting record.
 */
const applied = (records: TourRecords, change: TourRecordChange): Sent => {
  const { tourId } = change;
  const held = recordOf(records, tourId);
  // `mergeTourRecords` keeps its first argument on a tie, so the change goes first.
  const record =
    held === undefined
      ? change.record
      : (recordOf(mergeTourRecords({ [tourId]: change.record }, { [tourId]: held }), tourId) ??
        change.record);
  return {
    records: record === held ? records : Object.fromEntries([...Object.entries(records), [tourId, record]]),
    change: record === change.record ? change : { tourId, record },
  };
};

/** `records` with a landed write's records joined and its change applied after them. */
const landedOn = (records: TourRecords, sent: Sent): TourRecords =>
  applied(mergeTourRecords(records, sent.records), sent.change).records;

/**
 * `write` as the storage takes it on top of `base`: the base, the other records of the `Tour` that
 * made it, as React Fuse hands the session's records, and its change applied last.
 */
const sendable = (base: TourRecords, write: TourWrite): Sent => {
  const others = Object.fromEntries(
    Object.entries(write.records).filter(([tourId]) => tourId !== write.change.tourId)
  );
  return applied(mergeTourRecords(base, others), write.change);
};

/**
 * One storage's reads and writes, for every `Tour` on it. It sends one write at a time and the next
 * only once the storage has answered.
 *
 * Two `Tour`s may share a storage, and each holds only the records it read and wrote. So the line
 * keeps what it knows the storage holds, by these rules:
 *
 * - The base is the answer of the read that began last, with every write that landed after it
 *   began. A newer read replaces it, so records cleared on the backend stay cleared.
 * - A write that lands joins the base. The line remembers it while a read that began before it
 *   landed is on the way, since that read may have missed it, and forgets it once none is.
 * - A read answers its `Tour` with the base and every write not yet landed, as the storage will
 *   hold them once those writes land: the write on the way as it was sent, then each queued write
 *   as it will be sent. So a read that began before the base's read answers the newer records, and
 *   a `Tour` mounted while another's writes are on the way reads all the records they carry.
 * - Each write hands the storage the base, the other records of the `Tour` that made it, and its
 *   change applied last. A change wins a tie with the record it meets, so a `Tour`'s changes
 *   apply in the order it made them, and `records` and `change` carry the same record.
 *
 * A write that fails drops the writes queued behind it. The `Tour`s told of the failure keep their
 * records in memory from then on, and the line drops their writes. From then on, while a `Tour`'s
 * own read is on the way, the line holds its writes, sends them when the read answers and drops
 * them when it fails, so a `Tour` that moves to memory has written nothing. The line settles each
 * read itself, so a `Tour` that leaves the view while its read is on the way still lands its
 * writes.
 */
class TourWriteLine {
  readonly #storage: TourStorage;
  readonly #failureListeners = new Map<string, (cause: unknown) => void>();
  #base: TourRecords = NO_TOUR_RECORDS;
  /** When the read that set `#base` began, on the line's clock, `-1` before any. */
  #baseAt = -1;
  /** Counts the reads begun and the writes landed, so a read knows which writes it may have missed. */
  #clock = 0;
  /** When each read still on the way began. */
  readonly #reading = new Set<number>();
  /** The writes taken and not landed, in order. The first is on the way while `#sending` is set. */
  #pending: TourWrite[] = [];
  /** The writes that landed while a read that began before them was on the way. */
  #landed: Landed[] = [];
  /** The write on the way, as the storage took it. */
  #sending: Sent | undefined;
  /** Whether a write has failed. From then on a `Tour` writes only once its own read has answered. */
  #failed = false;
  /** The `Tour`s told of the last failed write, which keep their records in memory. */
  #told: ReadonlySet<string> = new Set();
  /** The `Tour`s whose own read is on the way. */
  readonly #unread = new Set<string>();
  /** The writes a `Tour` made after a failed write while its read was on the way, in order. */
  #held: TourWrite[] = [];

  constructor(storage: TourStorage) {
    this.#storage = storage;
  }

  /**
   * Queues `write` behind the writes already queued. After a failed write, it drops the write of a
   * `Tour` told of the failure, and holds the write of a `Tour` whose own read is on the way.
   */
  enqueue(write: TourWrite): void {
    if (this.#told.has(write.owner)) return;
    if (this.#failed && this.#unread.has(write.owner)) {
      this.#held.push(write);
    } else {
      this.#pending.push(write);
      this.#next();
    }
  }

  /**
   * Reads the storage for the `Tour` named `owner`, and settles that `Tour`'s held writes when the
   * storage answers: sends them on an answer, drops them on a failure. It settles them whether or
   * not anyone still waits for the result.
   *
   * @param owner - The `Tour`'s name.
   * @returns The records for the `Tour`, or what the storage threw.
   */
  read(owner: string): Promise<TourRead> {
    this.#clock += 1;
    const startedAt = this.#clock;
    this.#reading.add(startedAt);
    this.#unread.add(owner);
    // A consumer's `read` may throw instead of rejecting, which the async function turns into a
    // rejection.
    return (async () => this.#storage.read())().then(
      (answer): TourRead => {
        this.#reading.delete(startedAt);
        this.#unread.delete(owner);
        if (startedAt > this.#baseAt) {
          this.#base = this.#landed.reduce(
            (records, { sent, at }) => (at > startedAt ? landedOn(records, sent) : records),
            parseTourRecords(answer)
          );
          this.#baseAt = startedAt;
        }
        this.#retire();
        if (!this.#told.has(owner)) this.#release(owner);
        return { _tag: "Answered", records: this.#projected() };
      },
      (cause: unknown): TourRead => {
        this.#reading.delete(startedAt);
        this.#unread.delete(owner);
        this.#retire();
        // The `Tour` keeps its records in memory, so its held writes never reach the storage.
        this.#held = this.#held.filter((write) => write.owner !== owner);
        return { _tag: "Failed", cause };
      }
    );
  }

  /**
   * Calls `listener` with what a failed write threw, until the returned function removes it.
   *
   * @param owner - The name of the `Tour` that listens.
   * @param listener - Called once per failed write.
   * @returns The function that removes it.
   */
  onFailure(owner: string, listener: (cause: unknown) => void): () => void {
    this.#failureListeners.set(owner, listener);
    return () => {
      this.#failureListeners.delete(owner);
    };
  }

  /** Sends the held writes of `owner`, whose read answered. */
  #release(owner: string): void {
    const released = this.#held.filter((write) => write.owner === owner);
    if (released.length === 0) return;
    this.#held = this.#held.filter((write) => write.owner !== owner);
    this.#pending.push(...released);
    this.#next();
  }

  /** What the storage will hold once every write taken has landed, as far as the line knows. */
  #projected(): TourRecords {
    const sending = this.#sending;
    const queued = sending === undefined ? this.#pending : this.#pending.slice(1);
    return queued.reduce(
      (known, write) => sendable(known, write).records,
      sending === undefined ? this.#base : landedOn(this.#base, sending)
    );
  }

  /** Forgets the landed writes that no read on the way began before. */
  #retire(): void {
    const oldest = Math.min(...this.#reading);
    this.#landed = this.#landed.filter(({ at }) => at > oldest);
  }

  #next(): void {
    if (this.#sending !== undefined) return;
    const write = this.#pending[0];
    if (write === undefined) return;
    const sent = sendable(this.#base, write);
    this.#sending = sent;
    // A consumer's `write` may throw instead of rejecting, which the async function turns into a
    // rejection.
    const written = (async () => this.#storage.write(sent.records, sent.change))();
    written.then(
      () => {
        this.#sending = undefined;
        this.#pending.shift();
        this.#clock += 1;
        this.#base = landedOn(this.#base, sent);
        if (this.#reading.size > 0) this.#landed.push({ sent, at: this.#clock });
        this.#next();
      },
      (cause: unknown) => {
        this.#sending = undefined;
        // The failed write and the ones queued behind it never reach the storage.
        this.#pending = [];
        this.#failed = true;
        this.#told = new Set(this.#failureListeners.keys());
        this.#held = this.#held.filter((held) => !this.#told.has(held.owner));
        for (const listener of this.#failureListeners.values()) listener(cause);
      }
    );
  }
}

const lines = new WeakMap<TourStorage, TourWriteLine>();

/**
 * The write line of `storage`, the same one for every `Tour` that reads and writes it.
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
