// When a browser test fails, what a diagnosis needs goes beside the screenshot Vitest takes at the
// failure, in `<attachmentsDir>/failure-screenshots/<file>/`, and CI uploads all three, so a flake
// that does not reproduce leaves what the page held when it failed (#1624):
//
// - `failure-dom/<file>/<engine>-<test>.html`: the page's DOM from its root tag down, with every open
//   shadow root, and the focused element named in a comment at its top.
// - `failure-trace/<file>/<engine>-<test>.trace.zip`: the Playwright trace of the file's actions up
//   to the failure, from the file's start or the file's last failure (`failure-trace-commands.ts`).
//
// `failure-capture-setup.ts`, a setup file of Fuse's and Fuse Effect's browser projects, turns
// this on. Vitest takes its screenshot before any `afterEach` hook, and the setup file's hook runs
// after the test file's own, so it sees a page that an `afterEach` has reset or emptied. Every
// `afterEach` in the browser tests and their helpers saves first through `saveFailure`, unless it
// calls only `vi.*`, which `fuse/save-failure-first` checks. A test that tears down in `onTestFinished` needs
// nothing, because that runs after every `afterEach`. A teardown in a test body's `finally` runs
// before every hook, so its capture shows the page after it: a test that needs its failure captured
// tears down through `afterEach` or `onTestFinished`. In a project without the setup file, such as
// the parity app's, `saveFailure` does nothing.
import type { TestContext } from "vitest";
import { commands, server } from "vitest/browser";

declare module "vitest/browser" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest registers custom commands by interface declaration merging; a type alias cannot augment.
  interface BrowserCommands {
    startFailureTrace: () => Promise<void>;
    saveFailureTrace: (file: string, name: string) => Promise<void>;
    stopFailureTrace: () => Promise<void>;
  }
}

type Task = TestContext["task"];

/** Where the failed tests whose page is saved are kept, shared by every copy of this module. */
const SAVED = Symbol.for("fuse.failureCapture.saved");

/** The page's capture state, shared by every copy of this module. */
type CaptureState = { [SAVED]?: WeakSet<Task> };

// SAFETY: only this module writes `SAVED` on the page's global object, and it writes a WeakSet of
// tasks there.
const state = globalThis as CaptureState;

/**
 * Turns capture on for the page: from now on `saveFailure` saves each failed test once. The setup
 * file and a test file's imports can load this module twice, so the failed tests saved so far live
 * on the page, not in the module.
 */
export function enableFailureCapture(): void {
  state[SAVED] ??= new WeakSet();
}

/** Every open shadow root in `root`'s tree, nested ones included. */
function openShadowRoots(root: Document | ShadowRoot): ShadowRoot[] {
  return [...root.querySelectorAll("*")].flatMap((element) =>
    element.shadowRoot === null ? [] : [element.shadowRoot, ...openShadowRoots(element.shadowRoot)]
  );
}

/** The focused element, followed into open shadow roots, as `tag#id[data-slot]` steps. */
function focusPath(): string {
  const steps: string[] = [];
  let active = document.activeElement;
  while (active !== null) {
    const slot = active.getAttribute("data-slot");
    steps.push(
      `${active.localName}${active.id === "" ? "" : `#${active.id}`}${slot === null ? "" : `[data-slot="${slot}"]`}`
    );
    active = active.shadowRoot?.activeElement ?? null;
  }
  // A comment cannot hold `--`.
  return steps.join(" > ").replaceAll("--", "- -");
}

/**
 * The page's root element as markup, with every open shadow root. The root's own tag keeps its
 * theme, density, language and direction attributes, so the saved page reopens as the test drew it.
 */
function pageHtml(): string {
  const root = document.documentElement;
  const inner = root.getHTML({ shadowRoots: openShadowRoots(document) });
  // A shallow clone serializes as the root's opening and closing tags with nothing between them.
  const shell = root.cloneNode(false);
  if (!(shell instanceof Element)) return inner;
  const close = `</${root.localName}>`;
  return `${shell.outerHTML.slice(0, -close.length)}${inner}${close}`;
}

/**
 * Saves the page's DOM and the file's trace if capture is on, `task` failed and they are not saved
 * yet. It never throws: a hook that throws skips the hooks after it, such as the teardown that calls this.
 *
 * @param task - The test an `afterEach` hook runs after.
 */
export async function saveFailure(task: Task): Promise<void> {
  const saved = state[SAVED];
  if (saved === undefined || task.result?.state !== "fail" || saved.has(task)) return;
  saved.add(task);
  try {
    const file = task.file.name.split("/").at(-1) ?? "test";
    const name = `${server.browser}-${task.fullTestName}`.replace(/\W/g, "-");
    const html = pageHtml();
    await Promise.all([
      commands.writeFile(
        `${server.config.attachmentsDir}/failure-dom/${file}/${name}.html`,
        `<!doctype html>\n<!-- focus: ${focusPath()} -->\n${html}\n`
      ),
      commands.saveFailureTrace(file, name),
    ]);
  } catch (error) {
    console.error("The failed test's page was not saved.", error);
  }
}
