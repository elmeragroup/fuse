declare module "vitest/browser" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Vitest registers custom commands by interface declaration merging; a type alias cannot augment.
  interface BrowserCommands {
    /** Writes `content` to `.artifacts/<relative>` and returns the absolute path. */
    writeArtifact: (relative: string, content: string) => Promise<string>;
    /** The app's `index.html` as its own `vite.config.ts` serves it, plugins included. */
    servedIndexHtml: () => Promise<string>;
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

export {};
