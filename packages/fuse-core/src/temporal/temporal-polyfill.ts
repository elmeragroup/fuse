import { installImplementation } from "temporal-polyfill/shim";

import { hostTemporal, TEMPORAL_INSTALL_MARKER } from "./install-marker";

/** Installs Temporal where the host lacks it and marks either implementation for Fuse. */
export function installTemporal(): void {
  // The shim's install() checks the global it saw at module load. A host may since have installed
  // its own implementation, such as temporal-polyfill/full/global, whose values a replacement rejects.
  if (hostTemporal() === undefined) {
    installImplementation();
  }
  Reflect.set(globalThis, TEMPORAL_INSTALL_MARKER, true);
}
