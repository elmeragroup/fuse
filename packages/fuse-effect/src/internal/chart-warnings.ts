// The data rules a chart's rows break, each warned once while the chart stays mounted, as React
// Fuse's Root warns in every build.

/** One data rule the rows broke, with the subject it names and its message. */
type Issue = { readonly rule: string; readonly subject: string; readonly message: string };

/**
 * Creates one mount's warnings, which warn each rule and subject once.
 *
 * @returns Warns the issues not warned before.
 */
export const createWarnOnce = (): ((issues: Iterable<Issue>) => void) => {
  const warned = new Set<string>();
  return (issues) => {
    for (const { rule, subject, message } of issues) {
      const key = `${rule} ${subject}`;
      if (warned.has(key)) continue;
      warned.add(key);
      console.warn(message);
    }
  };
};
