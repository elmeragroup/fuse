import type { ESTree, Rule } from "@oxlint/plugins";

import { enclosingFunction } from "../ast-walk.ts";
import { firstViolation } from "../quantify.ts";
import type { Alt } from "../resolve.ts";
import { entryFor, evaluate } from "../resolve.ts";
import { relativeImportPath } from "../source-file.ts";

/** The modules that export Vitest's browser `userEvent` and `page`. */
const BROWSER_MODULES: ReadonlySet<string> = new Set(["vitest/browser", "@vitest/browser/context"]);

/**
 * The `userEvent` actions Vitest 5.1 runs through `advanceFakeTimersWhilePending`, which moves a
 * fake clock 50ms for every 50ms the action runs. `pointer` moves it even with coordinates alone.
 * `keyboard`, `tab`, `copy`, `cut` and `paste` act at once and leave the clock alone.
 */
const USER_EVENT_ACTIONS: ReadonlySet<string> = new Set([
  "click",
  "dblClick",
  "tripleClick",
  "wheel",
  "pointer",
  "selectOptions",
  "clear",
  "hover",
  "unhover",
  "upload",
  "fill",
  "dragAndDrop",
  "type",
]);

/** The locator actions that build the same clock-moving action as `userEvent`'s. */
const LOCATOR_ACTIONS: ReadonlySet<string> = new Set([
  "click",
  "dblClick",
  "tripleClick",
  "wheel",
  "clear",
  "hover",
  "unhover",
  "fill",
  "upload",
  "dropTo",
  "selectOptions",
]);

/** The locator methods that return another locator. */
const LOCATOR_METHODS: ReadonlySet<string> = new Set([
  "getByRole",
  "getByAltText",
  "getByLabelText",
  "getByPlaceholder",
  "getByTestId",
  "getByText",
  "getByTitle",
  "locator",
  "elementLocator",
  "filter",
  "and",
  "or",
  "nth",
  "first",
  "last",
]);

/**
 * The `expect` polls Vitest 5.1 retries until they pass, advancing fake timers by the poll
 * interval, 50ms by default, after each failed attempt. `expect.element` wraps `expect.poll`.
 */
const EXPECT_POLLS: ReadonlySet<string> = new Set(["element", "poll"]);

/** The `vi` waits, which advance fake timers by their interval before every attempt, the first included. */
const VI_WAITS: ReadonlySet<string> = new Set(["waitFor", "waitUntil"]);

/** Whether a call runs input or a poll, which the rule reports with different help. */
type ClockMover = { readonly kind: "input" | "poll"; readonly name: string };

/** The fake-clock helpers of Fuse's `packages/fuse/test/animation-frames.ts`, which fake timeouts or frames. */
const FAKE_HELPERS: ReadonlySet<string> = new Set(["useFakeTimeouts", "useFakeFrames", "useFakeFramesAt"]);

/** The module of those helpers, as a path resolved from the linted file. */
const ANIMATION_FRAMES = /\/packages\/fuse\/test\/animation-frames(?:\.[jt]sx?)?$/u;

/** The Vitest setup hooks. `beforeAll` runs once before the suite's tests, and `beforeEach` runs before each test. */
const SETUP_HOOKS: ReadonlySet<string> = new Set(["beforeEach", "beforeAll"]);

/** Where a fake clock holds: the code in `scope` that starts after `from`, outside the functions in `except`. */
type FakeSite = {
  readonly scope: ESTree.Node;
  readonly from: number;
  readonly except: ReadonlyArray<ESTree.Node>;
};

/**
 * From Vitest 5.1, a `userEvent` action that takes an element advances fake timers by 50ms for
 * every 50ms it runs, with no setting to turn it off, so a slow runner moves a test's clock past a
 * timeout the test meant to hold. The locator actions (`page.getByRole(...).click()`) build the
 * same action and move the clock the same way. This rule flags them where a fake clock holds, and
 * points at the clock-neutral helpers of `packages/fuse/test/clock-neutral-input.ts`.
 *
 * A poll moves the clock too, by its interval, 50ms by default. `expect.poll` and `expect.element`
 * advance fake timers after each attempt that fails, so one that passes on its first attempt moves
 * nothing, but the rule cannot tell which polls will. `vi.waitFor` and `vi.waitUntil` advance fake
 * timers before every attempt, the first included. A test can pass because a held timeout ran out
 * while it polled. The rule flags polls where a fake clock holds, and points at `pollFrames` of
 * `packages/fuse/test/animation-frames.ts`, which checks once per animation frame and leaves the
 * clock alone. `pollFrames` waits on real frames, so under `useFakeFrames` assert once instead,
 * after a synchronous render or after the test moves the clock, or wait for React's scheduled work
 * first.
 *
 * A fake clock holds after a call to `useFakeTimeouts`, `useFakeFrames` or `useFakeFramesAt`
 * imported from Fuse's `packages/fuse/test/animation-frames.ts`, or to `vi.useFakeTimers` from
 * `vitest`. The rule allows a `vi.useFakeTimers` whose options fake `Date` alone
 * (`{ toFake: ["Date"] }`). Inside one function, the clock holds from the faking call to the
 * function's end, nested functions included. The rule does not track `vi.useRealTimers()`, so it
 * still reports an action after a restore in the same function. Move a test's real-timer actions
 * before the fake, or into a test of their own.
 * A `beforeEach` or `beforeAll` hook whose callback fakes the clock fakes the function or module
 * the hook is registered in. The callback may fake inline, call a local function that fakes, or be
 * a local function, a fake helper or `vi.useFakeTimers` passed by reference
 * (`beforeEach(useFakeTimeouts)`). Inside the callback, the clock holds after that faking call or
 * local call. An action or poll in a local function declared under a fake clock is reported once,
 * in the function. One in a local function declared outside one is reported at each call under a
 * fake clock that runs it.
 *
 * The rule matches `userEvent` and `page` imported from `vitest/browser` or
 * `@vitest/browser/context`, `userEvent.setup()`, and locators chained off `page` through
 * `getBy*`, `locator`, `elementLocator`, `filter`, `and`, `or`, `nth`, `first` and `last`. It
 * matches the polls on `expect` and `vi` imported from `vitest`. An element's own `click()` moves
 * no clock and stays allowed. The config scopes the rule to browser test files.
 *
 * It misses a locator from a render result (`screen.getByRole(...)`), an action or poll in a
 * helper imported from another module (`packages/fuse/test/assert-focus-ring.ts`), a fake clock a
 * test body installs through a local helper, and a poll on a global `expect`. In a test body, a
 * fake made inside a nested inline callback, as in
 * `withForcedColors(async () => { useFakeTimeouts(); … })`, covers only that callback. A test
 * callback passed by reference from outside the suite is not followed.
 *
 * A setup hook that fakes covers its whole suite, so the rule also reports an action or poll where
 * the clock is still real: in a setup hook registered before the faking one, or in a `beforeAll` of a
 * suite whose `beforeEach` fakes.
 */
export const noClockMovingInput: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `userEvent` and locator actions, and `expect` and `vi` polls, that advance fake timers in a browser test that fakes timeouts or frames; use the clock-neutral helpers or `pollFrames`.",
    },
    messages: {
      moves:
        "`{{name}}` can advance fake timers while it runs. See `packages/fuse/test/clock-neutral-input.ts` for input helpers that keep fake time fixed.",
      movesThrough:
        "`{{helper}}` runs `{{name}}`, which can advance fake timers while it runs. See `packages/fuse/test/clock-neutral-input.ts` for input helpers that keep fake time fixed.",
      polls:
        "`{{name}}` can advance fake timers while it runs. Use `pollFrames` from `packages/fuse/test/animation-frames.ts`, which polls once per animation frame and keeps fake time fixed; under faked frames, assert once, after `settleScheduledWork()` from `packages/fuse/test/browser-render.ts` lets React commit or after advancing the fake clock yourself.",
      pollsThrough:
        "`{{helper}}` runs `{{name}}`, which can advance fake timers while it runs. Use `pollFrames` from `packages/fuse/test/animation-frames.ts`, which polls once per animation frame and keeps fake time fixed; under faked frames, assert once, after `settleScheduledWork()` from `packages/fuse/test/browser-render.ts` lets React commit or after advancing the fake clock yourself.",
    },
    schema: [],
  },
  create(context) {
    const program = context.sourceCode.ast;
    const fakingCalls: ESTree.CallExpression[] = [];
    const setupHooks: ESTree.CallExpression[] = [];
    const movers: { readonly node: ESTree.CallExpression; readonly mover: ClockMover }[] = [];
    const callsOf = new Map<ESTree.Node, ESTree.CallExpression[]>();
    const sites: FakeSite[] = [];

    /** Whether one callee alternative installs a fake clock that fakes more than `Date`. */
    const fakes = (callee: Alt, call: ESTree.CallExpression): boolean =>
      isFakeHelper(callee) || (isUseFakeTimers(callee) && !fakesDateOnly(call));

    /** Whether a value is a fake-clock helper of Fuse's `packages/fuse/test/animation-frames.ts`. */
    const isFakeHelper = (value: Alt): boolean => {
      if (value.kind !== "import" || !FAKE_HELPERS.has(value.imported)) return false;
      const path = relativeImportPath(context.filename, value.source);
      return path !== undefined && ANIMATION_FRAMES.test(path);
    };

    /** Whether `vi.useFakeTimers(options)` surely fakes `Date` alone, in every options alternative. */
    const fakesDateOnly = (call: ESTree.CallExpression): boolean => {
      const [options] = call.arguments;
      if (options === undefined) return false;
      return evaluate(context, options).every((alternative) => {
        const entry = entryFor(alternative, "toFake");
        if (entry === undefined || entry === "unknown") return false;
        return evaluate(context, entry.value).every(
          (list) =>
            list.kind === "array" &&
            list.elements.length > 0 &&
            list.elements.every(
              (element) =>
                element._tag === "element" &&
                element.node !== null &&
                evaluate(context, element.node).every(
                  (name) => name.kind === "string" && name.value === "Date"
                )
            )
        );
      });
    };

    /** Whether a call registers a Vitest `beforeEach` or `beforeAll` hook. */
    const registersSetup = (call: ESTree.CallExpression): boolean =>
      evaluate(context, call.callee).some(
        (callee) => callee.kind === "import" && callee.source === "vitest" && SETUP_HOOKS.has(callee.imported)
      );

    /** Whether running the local function `fn` fakes the clock, directly or through the local functions it calls. */
    const functionFakes = (fn: ESTree.Node, seen: Set<ESTree.Node>): boolean => {
      if (seen.has(fn)) return false;
      seen.add(fn);
      if (fakingCalls.some((call) => encloses(fn, call))) return true;
      for (const [callee, calls] of callsOf) {
        if (calls.some((call) => encloses(fn, call)) && functionFakes(callee, seen)) return true;
      }
      return false;
    };

    /** Whether a hook callback alternative fakes the clock when the hook runs it. */
    const callbackFakes = (callback: Alt): boolean =>
      isFakeHelper(callback) ||
      isUseFakeTimers(callback) ||
      (callback.kind === "function" && functionFakes(callback.fn, new Set()));

    /** Where the fake clock a faking call installs holds: after the call, to the end of its function. */
    const callSiteOf = (call: ESTree.CallExpression): FakeSite => ({
      scope: enclosingFunction(call) ?? program,
      from: call.end,
      except: [],
    });

    /**
     * Where the fake clock a setup hook installs holds: through the function or module the hook is
     * registered in, outside its own callbacks. Inside a callback, the clock holds from a faking call
     * or a call to a local function that fakes. A test body gets no such range for a local call,
     * because the function may restore real timers before it returns.
     */
    const hookSitesOf = (hook: ESTree.CallExpression): ReadonlyArray<FakeSite> => {
      const callbacks = hook.arguments.flatMap((argument) => evaluate(context, argument));
      if (!callbacks.some(callbackFakes)) return [];
      const bodies = callbacks.flatMap((callback) => (callback.kind === "function" ? [callback.fn] : []));
      const localFakes = [...callsOf].flatMap(([callee, calls]) =>
        functionFakes(callee, new Set())
          ? calls.filter((call) => bodies.some((body) => encloses(body, call)))
          : []
      );
      return [
        { scope: enclosingFunction(hook) ?? program, from: 0, except: bodies },
        ...localFakes.map(callSiteOf),
      ];
    };

    /** Whether a fake clock holds where `node` runs. */
    const underFake = (node: ESTree.Node): boolean =>
      sites.some(
        (site) =>
          node.start > site.from &&
          encloses(site.scope, node) &&
          !site.except.some((fn) => encloses(fn, node))
      );

    /**
     * The calls under a fake clock that run the local function `node` sits in, through any chain
     * of local functions.
     */
    const runsUnderFake = (node: ESTree.Node, seen: Set<ESTree.Node>): ESTree.CallExpression[] => {
      const fn = enclosingFunction(node);
      if (fn === null) return [];
      return (callsOf.get(fn) ?? []).flatMap((call) => {
        if (seen.has(call)) return [];
        seen.add(call);
        return underFake(call) ? [call] : runsUnderFake(call, seen);
      });
    };

    return {
      CallExpression(node) {
        const callees = evaluate(context, node.callee);
        if (callees.some((callee) => fakes(callee, node))) fakingCalls.push(node);
        if (registersSetup(node)) setupHooks.push(node);
        const mover = firstViolation(callees, clockMover);
        if (mover !== undefined) movers.push({ node, mover });
        for (const callee of callees) {
          if (callee.kind !== "function") continue;
          const calls = callsOf.get(callee.fn) ?? [];
          calls.push(node);
          callsOf.set(callee.fn, calls);
        }
      },
      "Program:exit"() {
        sites.push(...fakingCalls.map(callSiteOf));
        sites.push(...setupHooks.flatMap(hookSitesOf));
        const reported = new Set<ESTree.Node>();
        for (const { node, mover } of movers) {
          const { name } = mover;
          if (underFake(node)) {
            context.report({ node, messageId: mover.kind === "input" ? "moves" : "polls", data: { name } });
            continue;
          }
          for (const call of runsUnderFake(node, new Set())) {
            if (reported.has(call)) continue;
            reported.add(call);
            const helper = context.sourceCode.getText(call.callee);
            const messageId = mover.kind === "input" ? "movesThrough" : "pollsThrough";
            context.report({ node: call, messageId, data: { helper, name } });
          }
        }
      },
    };
  },
};

/** Whether a value is `vi.useFakeTimers` from `vitest`. */
function isUseFakeTimers(value: Alt): boolean {
  return isVitestMember(value, "useFakeTimers");
}

/** Whether a value is the `key` method of `vi` from `vitest`. */
function isVitestMember(value: Alt, key: string): boolean {
  return value.kind === "member" && value.key === key && isImport(value.object, "vitest", "vi");
}

/**
 * The clock-moving call a callee alternative is, as the input action `userEvent.click` or
 * `locator.click` or the poll `expect.element` or `vi.waitFor`, or `undefined`.
 */
function clockMover(callee: Alt): ClockMover | undefined {
  if (callee.kind !== "member") return undefined;
  if (USER_EVENT_ACTIONS.has(callee.key) && isUserEvent(callee.object))
    return { kind: "input", name: `userEvent.${callee.key}` };
  if (LOCATOR_ACTIONS.has(callee.key) && isLocator(callee.object))
    return { kind: "input", name: `locator.${callee.key}` };
  if (EXPECT_POLLS.has(callee.key) && isImport(callee.object, "vitest", "expect"))
    return { kind: "poll", name: `expect.${callee.key}` };
  if (VI_WAITS.has(callee.key) && isImport(callee.object, "vitest", "vi"))
    return { kind: "poll", name: `vi.${callee.key}` };
  return undefined;
}

/** Whether a value is Vitest's browser `userEvent`, or the one its `setup()` returns. */
function isUserEvent(value: Alt): boolean {
  if (value.kind === "call")
    return value.callee.kind === "member" && value.callee.key === "setup" && isUserEvent(value.callee.object);
  return isBrowserImport(value, "userEvent");
}

/** Whether a value is a locator chained off Vitest's browser `page`. */
function isLocator(value: Alt): boolean {
  if (value.kind !== "call" || value.callee.kind !== "member" || !LOCATOR_METHODS.has(value.callee.key))
    return false;
  const receiver = value.callee.object;
  return isBrowserImport(receiver, "page") || isLocator(receiver);
}

/** Whether a value is `imported` from one of Vitest's browser modules. */
function isBrowserImport(value: Alt, imported: string): boolean {
  return value.kind === "import" && BROWSER_MODULES.has(value.source) && value.imported === imported;
}

/** Whether a value is `imported` from `source`. */
function isImport(value: Alt, source: string, imported: string): boolean {
  return value.kind === "import" && value.source === source && value.imported === imported;
}

/** Whether `outer` is `inner` or one of its ancestors. */
function encloses(outer: ESTree.Node, inner: ESTree.Node): boolean {
  for (let node: ESTree.Node | null = inner; node !== null; node = node.parent) {
    if (node === outer) return true;
  }
  return false;
}
