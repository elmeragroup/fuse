import type { ServedApp } from "./first-paint-commands";

declare module "vitest/browser" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest registers custom commands by interface declaration merging; a type alias cannot augment.
  interface BrowserCommands {
    /** Writes `content` to `.artifacts/<relative>` and returns the absolute path. */
    writeArtifact: (relative: string, content: string) => Promise<string>;
    /** The app's page, served by its own dev server: its response HTML and both Save buttons' fills. */
    servedApp: () => Promise<ServedApp>;
    /** Screenshots the element `selector` matches to `.artifacts/<relative>` and returns the absolute path. */
    shoot: (selector: string, relative: string) => Promise<string>;
    /** Writes two shots side by side with their pixel difference, and counts the differing pixels. */
    diffShots: (
      reactPath: string,
      effectPath: string,
      relative: string
    ) => Promise<{
      readonly reactSize: string;
      readonly effectSize: string;
      readonly differentPixels: number | null;
      readonly exactPixels: number | null;
      readonly image: string;
    }>;
  }
}
