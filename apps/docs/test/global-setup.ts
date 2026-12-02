import type { TestProject } from "vitest/node";

import { startDocsProductionServer } from "./docs-server";
import type { ServedDocs } from "./docs-server";

declare module "vitest" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest types `provide`/`inject` by interface declaration merging; a type alias cannot augment.
  interface ProvidedContext {
    /** The docs server this project's globalSetup started and the build it serves. */
    readonly servedDocs?: ServedDocs;
  }
}

/**
 * Serves a docs build for `project`'s run and provides its origin and build directory to that
 * project only, as one value so a test cannot pair one project's server with another's build.
 * Vitest sets up every selected project before any test runs, so a value shared through the
 * process environment would send both projects to whichever server started last.
 */
export async function serveDocs(
  project: TestProject,
  { e2eBuild }: { e2eBuild: boolean }
): Promise<() => Promise<void>> {
  const server = await startDocsProductionServer({ e2eBuild });
  project.provide("servedDocs", { origin: server.url, buildDir: server.buildDir });
  return async () => {
    await server.close();
  };
}

/** The `server` project's server: the production build in `.next`, as the container ships it. */
export default async function globalSetup(project: TestProject): Promise<() => Promise<void>> {
  return serveDocs(project, { e2eBuild: false });
}
