/**
 * Installs Temporal where the host lacks it. Import `@elmeragroup/fuse-effect/temporal-polyfill`
 * for its side effects in the server and browser entries before any module reads `Temporal`.
 * For a deferred calendar, await the import when `globalThis.Temporal` is absent before importing
 * the calendar module.
 *
 * @packageDocumentation
 */
import { installTemporal } from "@elmeragroup/fuse-core/temporal/temporal-polyfill";

installTemporal();
