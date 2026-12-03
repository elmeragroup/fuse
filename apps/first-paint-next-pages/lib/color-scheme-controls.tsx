import { useSyncExternalStore } from "react";

import { useColorScheme, useTheme } from "@elmeragroup/fuse/theme";

// Hydration renders with the server snapshot, false, and then again with the client one, true, so
// `data-hydrated` appears only once React has run in the browser. The server-rendered markup cannot
// show it.
function subscribeToNothing(): () => void {
  return () => undefined;
}

function clientSnapshot(): boolean {
  return true;
}

function serverSnapshot(): boolean {
  return false;
}

/** The page the first-paint suite probes. */
export function ColorSchemeControls() {
  const theme = useTheme();
  const { colorScheme, resolvedColorScheme, setColorScheme } = useColorScheme();
  const hydrated = useSyncExternalStore(subscribeToNothing, clientSnapshot, serverSnapshot);

  return (
    <main data-hydrated={hydrated ? "" : undefined}>
      <h1>Next Pages first-paint fixture</h1>
      <p>Document brand {theme.brand}</p>
      <p>Color scheme preference {colorScheme}</p>
      <p>Resolved color scheme {resolvedColorScheme ?? "pending"}</p>
      <button type="button" onClick={() => setColorScheme("light")}>
        Use light color scheme
      </button>
      <button type="button" onClick={() => setColorScheme("dark")}>
        Use dark color scheme
      </button>
    </main>
  );
}
