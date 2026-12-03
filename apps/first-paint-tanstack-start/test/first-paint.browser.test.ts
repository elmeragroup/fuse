import { describeHostFirstPaint } from "../../docs/test/host-first-paint";
import { hostBaseUrl } from "../../docs/test/host-server";

// The manifest is written out here rather than read from the fixture's theme module, so a recipe
// that drops the forwarded storage key fails. The key is not Fuse's default for the same reason.
describeHostFirstPaint("TanStack Start first paint", () => ({
  url: `${hostBaseUrl()}/`,
  manifest: {
    storageKey: "first-paint-tanstack-start-color-scheme",
    defaultColorScheme: "system",
    enableSystem: true,
    forcedColorScheme: undefined,
  },
  mountedSelector: "main[data-hydrated]",
  keptBootstrapScripts: 0,
}));
