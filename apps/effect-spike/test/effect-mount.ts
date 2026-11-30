import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import { afterEach } from "vitest";

const running = new Set<() => Promise<void>>();
let mounts = 0;

// Interrupting the app's fiber closes the mount's scope, which unmounts the tree. A modal left
// open would keep the page inert and scroll-locked for the next test.
afterEach(async () => {
  const stops = [...running].reverse();
  running.clear();
  for (const stop of stops) await stop();
});

/**
 * Mounts an Effect UI app into a fresh element on the page, until `stop` or the test's end.
 *
 * @param mount - Builds the mount layer for the container and a key, such as
 *   `BrowserHost.mount(App, props, container, { key })`. The key is unique on the page, so two roots
 *   of one component generate distinct element ids.
 * @param parent - Where the container goes, the body unless a case needs an ancestor of its own.
 * @returns The container, and `stop`, which unmounts the app before the test ends.
 */
export function mountEffect(
  mount: (container: HTMLElement, key: string) => Layer.Layer<never>,
  parent: Element = document.body
) {
  const host = document.createElement("div");
  parent.append(host);
  mounts += 1;
  const fiber = Effect.runFork(Layer.launch(mount(host, `mount-${String(mounts)}`)));
  const stop = async (): Promise<void> => {
    running.delete(stop);
    await Effect.runPromise(Fiber.interrupt(fiber));
    host.remove();
  };
  running.add(stop);
  return { host, stop };
}
