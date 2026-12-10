import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import type * as HtmlServer from "effect/ui/html/HtmlServer";
import type * as Renderer from "effect/ui/Renderer";

import { mountEffect } from "./mount";

/** What `serveAndHydrate` hands back once hydration has adopted the server's nodes. */
export type Hydrated = {
  /** The container, which held the server's HTML and now holds the hydrated app. */
  readonly host: HTMLElement;
  /** The server's HTML, as the page got it. */
  readonly html: string;
  /**
   * The elements hydration did not adopt: each server element it dropped and each element it built
   * fresh. Adopting every server node leaves it empty.
   */
  readonly rebuilt: () => ReadonlyArray<Element>;
  /** Unmounts the app before the test ends. */
  readonly stop: () => Promise<void>;
};

/**
 * Renders an app on the server, puts its HTML in a fresh element on the page, as a host's first
 * paint would, and hydrates it there. Settles once every instance has adopted the server's nodes.
 * A server render with failures rejects, since the client would rebuild what failed.
 *
 * @param render - Renders the app with the given key, such as
 *   `HtmlServer.renderToHtml(App, props, { key })`.
 * @param hydrate - Hydrates the server's HTML in the container, such as
 *   `HtmlHydrate.hydrateEffect(App, props, container, state)`.
 * @param beforeHydrate - Acts on the server's HTML before the client runs, as a user who types into
 *   the first paint does, or rests the pointer on it. Hydration waits for a returned promise.
 * @returns The container, the server's HTML, the server elements hydration rebuilt, and `stop`.
 */
export async function serveAndHydrate(
  render: (key: string) => Effect.Effect<HtmlServer.Rendered<unknown>>,
  hydrate: (
    container: HTMLElement,
    state: Renderer.State
  ) => Effect.Effect<Renderer.Root<unknown, never, never>, never, Scope.Scope>,
  beforeHydrate: (container: HTMLElement) => void | Promise<void> = () => undefined
): Promise<Hydrated> {
  let html = "";
  let served: ReadonlyArray<Element> = [];
  const { promise: adopted, resolve, reject } = Promise.withResolvers<void>();
  const { host, stop } = mountEffect((container, key) =>
    Layer.effectDiscard(
      Effect.gen(function* () {
        const rendered = yield* render(key);
        if (rendered.failures.length > 0) {
          const failed = rendered.failures.map((failure) => `${failure.path} in ${failure.in}`);
          reject(new Error(`the server render failed at ${failed.join(", ")}`));
          return;
        }
        html = rendered.html;
        container.innerHTML = rendered.html;
        served = [...container.querySelectorAll("*")];
        yield* Effect.promise(async () => beforeHydrate(container));
        const root = yield* hydrate(container, rendered.state);
        yield* root.adopted;
        resolve();
      })
    )
  );
  await adopted;
  const rebuilt = (): ReadonlyArray<Element> => {
    const now = new Set(host.querySelectorAll("*"));
    const before = new Set(served);
    return [
      ...served.filter((element) => !now.has(element)),
      ...[...now].filter((element) => !before.has(element)),
    ];
  };
  return { host, html, rebuilt, stop };
}
