/**
 * The marker both renderers' Temporal installers set on `globalThis`. The registry symbol lets
 * copies of Fuse agree on it. Keep this module separate so reading it never loads the polyfill.
 */
export const TEMPORAL_INSTALL_MARKER: unique symbol = Symbol.for("@elmeragroup/fuse/temporal");

/**
 * The Temporal on `globalThis` as it stands now. It reads the value, not `in`, so a host that
 * removed Temporal by setting it to `undefined` or `null` lacks it too.
 *
 * @returns `globalThis.Temporal`, or `undefined` when the host has none.
 */
export function hostTemporal(): typeof Temporal | undefined {
  // TypeScript's lib declares `Temporal` on every global, so the global is widened to read it.
  const host: { readonly Temporal?: typeof Temporal | null } = globalThis;
  return host.Temporal ?? undefined;
}
