import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";

// `mountEffect` without Vitest, for a page outside a test run such as the parity gallery.
// `mount.ts` re-exports it and stops every running mount after each test.

const running = new Set<() => Promise<void>>();
let mounts = 0;

/**
 * Stops every mount still running, the latest first. Interrupting an app's fiber closes the
 * mount's scope, which unmounts the tree.
 */
export async function stopAll(): Promise<void> {
  const stops = [...running].reverse();
  running.clear();
  for (const stop of stops) await stop();
}

/**
 * Mounts an Effect UI app into a fresh element on the page, until `stop` or `stopAll`.
 *
 * @param mount - Builds the mount layer for the container and a key unique on the page, such as
 *   `BrowserHost.mount(App, props, container, { key })`.
 * @param parent - Where the container goes, the body unless a case needs an ancestor of its own,
 *   such as a shadow root.
 * @returns The container, and `stop`, which unmounts the app.
 */
export function mountEffect(
  mount: (container: HTMLElement, key: string) => Layer.Layer<never>,
  parent: ParentNode = document.body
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
