import { page } from "vitest/browser";

/** The ARIA role names `page.getByRole` accepts, so callers keep the checked union. */
export type QueryableRole = Parameters<typeof page.getByRole>[0];

/**
 * The one role query every browser suite uses: exact accessible name, asserted to be an element.
 * Suites query by role and name, never by class or `data-slot`. It imports no renderer, so React
 * Fuse's and fuse-effect's suites share it.
 */
// oxlint-disable-next-line elmera/restrict-browser-helper-copy -- This is the helper's one declaration; themed-browser-render.tsx re-exports it, and the Effect UI suites import it here without React.
export function roleNamed(role: QueryableRole, name: string): HTMLElement {
  const element = page.getByRole(role, { name, exact: true }).element();
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected ${role} named ${name}`);
  }
  return element;
}
