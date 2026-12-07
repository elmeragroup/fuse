import { isDeepStrictEqual } from "node:util";
import { expect, it } from "vitest";

import { mergeTourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecord, TourRecords } from "@elmeragroup/fuse-core/components/tour/tour-records";
import type { TourRecordChange } from "@elmeragroup/fuse-core/components/tour/tour-session";
import type { TourStorage } from "@elmeragroup/fuse-core/dom/tour/tour-storage";

import { tourWrites } from "../src/internal/tour-writes";

// Every interleaving of two `Tour`s on one storage's write line, checked against a backend that
// holds one record set. A read answers what the backend held when it began, and a write replaces
// the set when it lands, as `memoryTourStorage` does. Every record is a completion, so each
// expectation is a set of tour ids taken from the steps alone.
//
// The invariants, from the line's JSDoc:
// - Every write the storage takes carries its change's record under its tour id.
// - Each landed write keeps every completion landed since the backend was last cleared.
// - At the end, every write a `Tour` handed the line has landed, unless a write failed after it was
//   handed over, or its `Tour`'s read failed after it.
// - A read answers at least the records of the newest answered read, the writes landed since that
//   read began, the records of the write on the way and those of every write queued.
// - A read that began after the backend was cleared answers no record the backend lost, unless the
//   backend holds it again or a write not yet landed carries it.

const DONE: TourRecord = { v: 1, status: "completed", at: 1 };

/** A completion newer than the one a `Tour` writes, so the line keeps it in place of the change. */
const NEWER: TourRecord = { v: 1, status: "completed", at: 5 };

type Owner = "A" | "B";
const OWNERS: ReadonlyArray<Owner> = ["A", "B"];

/** The completion each `Tour` holds in memory before it reads. */
const HELD = { A: "heldA", B: "heldB" } satisfies Record<Owner, string>;
/** The completion each `Tour` writes. */
const WRITES = { A: "wroteA", B: "wroteB" } satisfies Record<Owner, string>;

/**
 * What the backend holds first, and what changes it outside the line during the run: nothing, a
 * clear, or another device's completion.
 */
type Backend = {
  readonly name: string;
  readonly start: TourRecords;
  readonly external: "none" | "clear" | "seed";
};

const BACKENDS: ReadonlyArray<Backend> = [
  { name: "empty", start: {}, external: "none" },
  { name: "seeded", start: { seeded: DONE }, external: "none" },
  { name: "seeded with a newer wroteA", start: { seeded: DONE, wroteA: NEWER }, external: "none" },
  { name: "seeded, cleared mid-run", start: { seeded: DONE }, external: "clear" },
  { name: "empty, seeded by another device mid-run", start: {}, external: "seed" },
];

type Step =
  | { readonly kind: "mount"; readonly owner: Owner }
  | { readonly kind: "answer"; readonly owner: Owner; readonly ok: boolean }
  | { readonly kind: "accept"; readonly owner: Owner }
  | { readonly kind: "land"; readonly ok: boolean }
  | { readonly kind: "unmount"; readonly owner: Owner }
  | { readonly kind: "external" };

const label = (step: Step): string => {
  switch (step.kind) {
    case "mount":
    case "accept":
    case "unmount":
      return `${step.kind} ${step.owner}`;
    case "answer":
      return `${step.owner} read ${step.ok ? "answers" : "fails"}`;
    case "land":
      return `write ${step.ok ? "lands" : "fails"}`;
    case "external":
      return "external";
  }
};

/**
 * Lets the line's handlers run. Its async wrappers and their `then` handlers take a few turns of
 * the microtask queue, far fewer than this. `run` throws if a read is still settling after it.
 */
const settled = async (): Promise<void> => {
  for (let turn = 0; turn < 32; turn += 1) await Promise.resolve();
};

/** `records` as one string, the same for equal records in any key order. */
const recordsKey = (records: TourRecords): string =>
  Object.entries(records)
    .map(([id, { v, status, step, done, at }]) => `${id}=${v}/${status}/${step}/${done?.join("+")}/${at}`)
    .sort()
    .join(",");

/** `ids` as one string, the same for the same ids in any order or count. */
const idsKey = (ids: Iterable<string>): string => [...new Set(ids)].sort().join(",");

const missing = (want: Iterable<string>, have: TourRecords): string[] =>
  Array.from(new Set(want)).filter((id) => !Object.hasOwn(have, id));

type ReadState =
  | { readonly _tag: "Waiting" }
  | { readonly _tag: "Settling"; readonly at: number }
  | { readonly _tag: "Answered" }
  | { readonly _tag: "Failed"; readonly at: number };

type Read = {
  readonly began: number;
  readonly saw: TourRecords;
  readonly settle: { resolve: (records: TourRecords) => void; reject: (cause: unknown) => void };
  state: ReadState;
};

/** A call of the storage's `write`. */
type Call = {
  readonly records: TourRecords;
  readonly change: TourRecordChange;
  readonly settle: { resolve: () => void; reject: (cause: unknown) => void };
};

/** A write a `Tour` handed the line. */
type Handed = {
  readonly owner: Owner;
  readonly tourId: string;
  readonly carries: ReadonlyArray<string>;
  readonly at: number;
  /** Handed over after a failed write while its `Tour`'s read was on the way. */
  readonly held: boolean;
  progress: "queued" | "sent" | "landed";
};

type Tour = {
  view: "waiting" | "drawn" | "left";
  memory: boolean;
  accepted: boolean;
  records: TourRecords;
  read: Read | undefined;
  stop: (() => void) | undefined;
};

const tourOf = (owner: Owner): Tour => ({
  view: "waiting",
  memory: false,
  accepted: false,
  records: { [HELD[owner]]: DONE },
  read: undefined,
  stop: undefined,
});

/** A fresh line, driven one step at a time, with what the steps broke and the steps allowed next. */
const start = (backend: Backend) => {
  const steps: Step[] = [];
  let stored = backend.start;
  let clearedAt: number | undefined;
  let lost: ReadonlyArray<string> = [];
  let landedSinceClear: string[] = [];
  const landings: Array<{ readonly at: number; readonly carries: ReadonlyArray<string> }> = [];
  const writeFailures: number[] = [];
  const handed: Handed[] = [];
  const calls: Call[] = [];
  const settledCalls = new Set<Call>();
  const broken: string[] = [];
  let now = 0;
  let reading: Owner | undefined;
  const tours = { A: tourOf("A"), B: tourOf("B") } satisfies Record<Owner, Tour>;

  const storage: TourStorage = {
    read: () =>
      new Promise<TourRecords>((resolve, reject) => {
        if (reading === undefined) throw new Error("a read no Tour began");
        tours[reading].read = {
          began: now,
          saw: stored,
          settle: { resolve, reject },
          state: { _tag: "Waiting" },
        };
      }),
    write: (records, change) =>
      new Promise<void>((resolve, reject) => {
        if (!isDeepStrictEqual(records[change.tourId], change.record)) {
          broken.push(`the write of ${change.tourId} carries a record its change does not`);
        }
        const write = handed.find((each) => each.tourId === change.tourId);
        if (write !== undefined) write.progress = "sent";
        calls.push({ records, change, settle: { resolve, reject } });
      }),
  };
  const line = tourWrites(storage);
  const onTheWay = () => calls.find((call) => !settledCalls.has(call));

  /** Checks a read's answer against the steps so far, at the moment the line answers it. */
  const checkAnswer = (owner: Owner, read: Read, answer: TourRecords): void => {
    const winner = OWNERS.map((name) => tours[name].read)
      .filter((each): each is Read => each?.state._tag === "Answered")
      .reduce<Read>((newest, each) => (each.began > newest.began ? each : newest), read);
    const sending = onTheWay();
    const queued = handed.filter(
      (write) =>
        write.progress === "queued" &&
        !writeFailures.some((at) => at > write.at) &&
        (!write.held || write.owner === owner || tours[write.owner].read?.state._tag === "Answered")
    );
    const want = [
      ...Object.keys(winner.saw),
      ...landings.filter(({ at }) => at > winner.began).flatMap(({ carries }) => carries),
      ...(sending === undefined ? [] : Object.keys(sending.records)),
      ...queued.flatMap((write) => write.carries),
    ];
    const lacking = missing(want, answer);
    if (lacking.length > 0) broken.push(`${owner}'s read misses ${lacking.join(", ")}`);
    if (clearedAt !== undefined && read.began > clearedAt) {
      const carried = new Set([
        ...Object.keys(stored),
        ...(sending === undefined ? [] : Object.keys(sending.records)),
        ...handed.filter((write) => write.progress !== "landed").flatMap((write) => write.carries),
      ]);
      const back = Object.keys(answer).filter((id) => lost.includes(id) && !carried.has(id));
      if (back.length > 0) broken.push(`${owner}'s read brings back cleared ${back.join(", ")}`);
    }
  };

  const take = (step: Step): void => {
    now += 1;
    switch (step.kind) {
      case "mount": {
        const tour = tours[step.owner];
        tour.view = "drawn";
        tour.stop = line.onFailure(step.owner, () => {
          tour.memory = true;
        });
        reading = step.owner;
        const answered = line.read(step.owner);
        reading = undefined;
        void answered.then((answer) => {
          const read = tour.read;
          if (read?.state._tag !== "Settling") throw new Error("an answer to no settling read");
          if (answer._tag === "Answered") {
            read.state = { _tag: "Answered" };
            checkAnswer(step.owner, read, answer.records);
            if (!tour.memory) tour.records = mergeTourRecords(tour.records, answer.records);
          } else {
            read.state = { _tag: "Failed", at: read.state.at };
            tour.memory = true;
          }
        });
        return;
      }
      case "answer": {
        const read = tours[step.owner].read;
        if (read === undefined) throw new Error("no read on the way");
        read.state = { _tag: "Settling", at: now };
        if (step.ok) read.settle.resolve(read.saw);
        else read.settle.reject(new Error("read failed"));
        return;
      }
      case "accept": {
        const tour = tours[step.owner];
        const tourId = WRITES[step.owner];
        tour.accepted = true;
        tour.records = { ...tour.records, [tourId]: DONE };
        handed.push({
          owner: step.owner,
          tourId,
          carries: Object.keys(tour.records),
          at: now,
          held: writeFailures.length > 0 && tour.read?.state._tag === "Waiting",
          progress: "queued",
        });
        line.enqueue({ owner: step.owner, records: tour.records, change: { tourId, record: DONE } });
        return;
      }
      case "land": {
        const call = onTheWay();
        if (call === undefined) throw new Error("no write on the way");
        settledCalls.add(call);
        if (step.ok) {
          stored = call.records;
          const write = handed.find((each) => each.tourId === call.change.tourId);
          if (write !== undefined) write.progress = "landed";
          landings.push({ at: now, carries: Object.keys(call.records) });
          landedSinceClear = [...landedSinceClear, call.change.tourId];
          const dropped = missing(landedSinceClear, stored);
          if (dropped.length > 0)
            broken.push(`the write of ${call.change.tourId} drops ${dropped.join(", ")}`);
          call.settle.resolve();
        } else {
          writeFailures.push(now);
          call.settle.reject(new Error("write failed"));
        }
        return;
      }
      case "unmount": {
        const tour = tours[step.owner];
        tour.view = "left";
        tour.stop?.();
        return;
      }
      case "external": {
        if (backend.external === "clear") {
          lost = Object.keys(stored);
          stored = {};
          clearedAt = now;
          landedSinceClear = [];
        } else {
          stored = { ...stored, external: DONE };
        }
        return;
      }
    }
  };

  /** Takes `step` and lets the line's handlers run. */
  const advance = async (step: Step): Promise<void> => {
    steps.push(step);
    take(step);
    await settled();
    if (OWNERS.some((owner) => tours[owner].read?.state._tag === "Settling")) {
      throw new Error("a read the line has not answered after the microtask turns");
    }
  };

  /**
   * Everything the checks and the allowed steps read from here on, and everything the line has told
   * the storage and the `Tour`s: the records each `Tour` holds and the write on the way. The checks
   * compare times only as below, and each later step comes after all of them. The allowed steps
   * after an unmount leave out the external step, so the key says whether it was taken.
   */
  const stateKey = (next: ReadonlyArray<Step>, done: boolean): string => {
    const sending = onTheWay();
    const handedKey = handed.map(({ owner, tourId, carries, at, held, progress }) => {
      const readState = tours[owner].read?.state;
      const failedAfter = writeFailures.some((failure) => failure > at);
      const readFailedAfter = readState?._tag === "Failed" && readState.at > at;
      return `${owner} ${tourId} ${idsKey(carries)} ${held} ${progress} ${failedAfter} ${readFailedAfter}`;
    });
    const toursKey = OWNERS.map((owner) => {
      const { view, memory, accepted, records, read } = tours[owner];
      const tour = `${view} ${memory} ${accepted} ${recordsKey(records)}`;
      if (read === undefined) return tour;
      const other = tours[owner === "A" ? "B" : "A"].read;
      const afterOther = other !== undefined && read.began > other.began;
      const afterClear = clearedAt !== undefined && read.began > clearedAt;
      const landedSince = landings.filter(({ at }) => at > read.began).flatMap(({ carries }) => carries);
      return `${tour} read ${read.state._tag} ${recordsKey(read.saw)} ${afterOther} ${afterClear} ${idsKey(landedSince)}`;
    });
    return [
      next.map(label).join(","),
      done,
      steps.some((step) => step.kind === "external"),
      recordsKey(stored),
      writeFailures.length > 0,
      clearedAt !== undefined,
      idsKey(lost),
      idsKey(landedSinceClear),
      ...handedKey,
      sending === undefined
        ? ""
        : `${recordsKey(sending.records)} ${recordsKey({ [sending.change.tourId]: sending.change.record })}`,
      ...toursKey,
    ].join("\n");
  };

  /** What the steps so far broke, the steps they allow next, and the state they reached. */
  const observe = () => {
    const writing = onTheWay() !== undefined;
    // The two `Tour`s are alike, so A mounts first. Leaving the view only stops a `Tour` from making
    // changes and from hearing of a failed write. A run where it leaves anywhere else reaches the
    // states of the run where it makes no more changes and leaves just before the next write fails,
    // so it leaves only there.
    const allowed: Step[] = [];
    for (const owner of OWNERS) {
      const tour = tours[owner];
      if (tour.view === "waiting" && (owner === "A" || tours.A.view !== "waiting")) {
        allowed.push({ kind: "mount", owner });
      }
      if (tour.read?.state._tag === "Waiting") {
        allowed.push({ kind: "answer", owner, ok: true }, { kind: "answer", owner, ok: false });
      }
      if (tour.view === "drawn" && !tour.memory && !tour.accepted) allowed.push({ kind: "accept", owner });
      if (tour.view === "drawn" && writing) allowed.push({ kind: "unmount", owner });
    }
    if (writing) allowed.push({ kind: "land", ok: true }, { kind: "land", ok: false });
    if (backend.external !== "none" && !steps.some((step) => step.kind === "external")) {
      allowed.push({ kind: "external" });
    }
    const last = steps.at(-1);
    const next =
      last?.kind === "unmount"
        ? allowed.filter(
            (step) =>
              (step.kind === "land" && !step.ok) || (step.kind === "unmount" && step.owner > last.owner)
          )
        : allowed;

    const done = !next.some(
      (step) =>
        step.kind === "mount" || step.kind === "answer" || step.kind === "land" || step.kind === "external"
    );
    const unlanded = done
      ? handed.filter((write) => {
          const readState = tours[write.owner].read?.state;
          const excused =
            writeFailures.some((at) => at > write.at) ||
            (readState?._tag === "Failed" && readState.at > write.at);
          return write.progress !== "landed" && !excused;
        })
      : [];
    return {
      broken: [...broken, ...unlanded.map((write) => `${write.owner}'s write never lands`)],
      next,
      done,
      state: stateKey(next, done),
    };
  };

  return { advance, observe };
};

/** A fresh line driven through `steps`. */
const replay = async (backend: Backend, steps: ReadonlyArray<Step>) => {
  const line = start(backend);
  for (const step of steps) await line.advance(step);
  return line;
};

it("keeps every invariant in every interleaving of two Tours on one storage", async () => {
  const failures: string[] = [];
  /** The distinct states that end a run, and the runs that broke an invariant. */
  let ends = 0;
  // Every step from every state reached is taken and checked. Two orders that reach one state go on
  // alike, so the steps after it are explored once. The first step continues the current line, and
  // every other step replays the steps so far on a fresh line.
  const explore = async (
    backend: Backend,
    steps: ReadonlyArray<Step>,
    line: ReturnType<typeof start>,
    seen: Set<string>
  ): Promise<void> => {
    const { broken, next, done, state } = line.observe();
    if (broken.length > 0) {
      ends += 1;
      failures.push(`${backend.name}, ${steps.map(label).join(", ")}: ${broken.join("; ")}`);
      return;
    }
    if (seen.has(state)) return;
    seen.add(state);
    if (done) ends += 1;
    for (const [index, step] of next.entries()) {
      const branch = index === 0 ? line : await replay(backend, steps);
      await branch.advance(step);
      await explore(backend, [...steps, step], branch, seen);
    }
  };
  for (const backend of BACKENDS) await explore(backend, [], start(backend), new Set());

  expect(ends).toBeGreaterThan(0);
  expect({ broken: failures.length, first: failures.slice(0, 5) }).toEqual({ broken: 0, first: [] });
});
