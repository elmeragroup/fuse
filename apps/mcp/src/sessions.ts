/**
 * The sessions of the older protocols, which the server ends on idle and caps in number.
 *
 * Effect's adapters for protocols before 2026-07-28 issue a session id at `initialize` and keep
 * each session in a map that nothing expires, so on an open endpoint every `initialize` would
 * hold memory for good. The table mirrors that map: it learns each id from the `initialize`
 * response and forgets it when the client ends the session. The server answers 404 for a session
 * the table does not hold, ends a session idle past the limit through Effect's own `DELETE`, and
 * refuses an `initialize` while the cap is reached. So Effect's map never holds more sessions
 * than the cap.
 *
 * The table is mutable state behind synchronous methods, so no request sees another's change
 * half done.
 */

import * as Duration from "effect/Duration";

import type { SessionLimits } from "./config.ts";

/** What the table says about a request that names a session. */
export type Lookup =
  /** The session is open, and its idle time starts again. */
  | { readonly _tag: "Open" }
  /** The session sat idle past the limit. The table forgot it, and Effect must end it too. */
  | { readonly _tag: "Expired" }
  /** The table never held the session, or forgot it. */
  | { readonly _tag: "Unknown" };

/** What the table says about an `initialize`. */
export type Admission =
  /** A slot is reserved until {@link SessionTable.settle} releases it. */
  | { readonly _tag: "Reserved" }
  /** The cap is reached. A slot frees in `retryAfterSeconds` at the latest, unless a client sends again. */
  | { readonly _tag: "Full"; readonly retryAfterSeconds: number };

/** The open sessions, with the instant each was last used. */
export type SessionTable = {
  /**
   * Reserves a slot for an `initialize`, after forgetting every session idle past the limit.
   *
   * @param now - The instant, in milliseconds.
   * @returns The admission, and the ids it forgot, which Effect must end.
   */
  readonly reserve: (now: number) => { readonly admission: Admission; readonly expired: readonly string[] };
  /**
   * Releases a reserved slot, and records the session the `initialize` opened, if it opened one.
   *
   * @param sessionId - The `Mcp-Session-Id` of the response, or `undefined` when it holds none.
   * @param now - The instant, in milliseconds.
   */
  readonly settle: (sessionId: string | undefined, now: number) => void;
  /**
   * Looks up the session a request names, and marks it used when it is open.
   *
   * @param sessionId - The request's `Mcp-Session-Id`.
   * @param now - The instant, in milliseconds.
   * @returns Whether the session is open, expired or unknown.
   */
  readonly lookup: (sessionId: string, now: number) => Lookup;
  /**
   * Forgets a session the client ended.
   *
   * @param sessionId - The `Mcp-Session-Id` of the `DELETE`.
   */
  readonly forget: (sessionId: string) => void;
};

/**
 * An empty table.
 *
 * @param limits - The idle limit and the cap.
 * @returns The table.
 */
export function make(limits: SessionLimits): SessionTable {
  const idleMillis = Duration.toMillis(limits.idle);
  // Insertion order is last-use order: `lookup` moves a session to the end, so the first entry is
  // the one idle longest, and a sweep stops at the first entry still open.
  const lastUsed = new Map<string, number>();
  let reserved = 0;

  const isExpired = (at: number, now: number) => now - at >= idleMillis;

  const sweep = (now: number): string[] => {
    const expired: string[] = [];
    for (const [sessionId, at] of lastUsed) {
      if (!isExpired(at, now)) break;
      lastUsed.delete(sessionId);
      expired.push(sessionId);
    }
    return expired;
  };

  return {
    reserve: (now) => {
      const expired = sweep(now);
      if (lastUsed.size + reserved < limits.max) {
        reserved += 1;
        return { admission: { _tag: "Reserved" }, expired };
      }
      const oldest = lastUsed.values().next();
      const waitMillis = oldest.done === true ? 0 : oldest.value + idleMillis - now;
      return {
        admission: { _tag: "Full", retryAfterSeconds: Math.max(1, Math.ceil(waitMillis / 1000)) },
        expired,
      };
    },
    settle: (sessionId, now) => {
      reserved = Math.max(0, reserved - 1);
      if (sessionId !== undefined) lastUsed.set(sessionId, now);
    },
    lookup: (sessionId, now) => {
      const at = lastUsed.get(sessionId);
      if (at === undefined) return { _tag: "Unknown" };
      lastUsed.delete(sessionId);
      if (isExpired(at, now)) return { _tag: "Expired" };
      lastUsed.set(sessionId, now);
      return { _tag: "Open" };
    },
    forget: (sessionId) => {
      lastUsed.delete(sessionId);
    },
  };
}
