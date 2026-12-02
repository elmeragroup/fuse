import type { ReactNode } from "react";

/**
 * Props for the message a labeled field composite shows for a required value left empty. This
 * module declares the prop once, so every prop table that intersects it shows the same sentence.
 * `Field.Root` declares its own, whose sentence covers a field without a `LocaleProvider`.
 */
export type RequiredMessageProps = {
  /**
   * The message for a required value left empty. The field shows it in place of its own message
   * when validation reports a missing required value. Other constraints keep their usual
   * messages. A `Form` error for the same field takes precedence, and `errorMessage` shows in
   * place of every message.
   */
  requiredMessage?: ReactNode;
};
