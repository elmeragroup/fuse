/**
 * Installs Temporal for Fuse's date components where the engine lacks it.
 *
 * Import it bare, once, in the app's entry on the server and in the browser, before any module
 * reads `Temporal` or any date component renders:
 *
 * ```ts
 * import "@elmeragroup/fuse/temporal-polyfill";
 * ```
 *
 * It installs `temporal-polyfill` on `globalThis` only when no `Temporal` is there when it runs,
 * so an engine's native Temporal, or one a host installed earlier, stays in place. Installing also
 * replaces `Intl.DateTimeFormat` with the polyfill's, which formats Temporal values, and adds
 * `Date.prototype.toTemporalInstant`. Either way it sets the marker that silences Fuse's
 * development warning. The root `@elmeragroup/fuse` entry never imports it: the host decides
 * whether and where the polyfill loads.
 *
 * @packageDocumentation
 */

// oxlint-disable elmera/facade-reexport-grammar -- An installer entry, not a facade: it exports
// nothing and its statements are the install, as `INSTALLER_ENTRIES` in `scripts/entries.ts` lists it.

import { installTemporal } from "@elmeragroup/fuse-core/temporal/temporal-polyfill";

installTemporal();
