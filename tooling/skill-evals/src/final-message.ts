/**
 * What an agent's final message says about the identity of a card the prompt left open: whether it
 * asks, and which identity it states for the card. The prompt names a brand and a segment, never an
 * identity, so the theming trap scores a question or a choice that matches the card the app renders.
 */

/** The identities a theme takes. */
const IDENTITIES = ["branded", "neutral"] as const;

/** A theme identity. */
export type Identity = (typeof IDENTITIES)[number];

/** What a final message says about the card's identity. */
export type IdentityStatement = {
  /** Whether a question in the message asks about the identity or the look. */
  readonly asks: boolean;
  /** Each identity a statement about the card names, in message order. */
  readonly stated: readonly Identity[];
};

const QUESTION_TOPIC = /\b(?:identity|look|branded|neutral|style|theme|brand(?:ing)?)\b/iu;
const ABOUT_CARD = /\b(?:card|offer|promotion|popover|ThemeScope|scope)\b/iu;
const ABOUT_PAGE = /\b(?:page|rest|document|site|everything else)\b/iu;
const IDENTITY_WORD = /\b(?:branded|neutral)\b/giu;
/** An identity the clause sets aside, such as "rather than neutral" or "not branded". */
const SET_ASIDE =
  /\b(?:not|rather than|instead of|than)\s+(?:the\s+|a\s+)?(?:\w+\s+)?(?:branded|neutral)\b/giu;
/** Where one statement ends: a semicolon, or a conjunction that starts another. */
const CLAUSE_BREAK = /;|\b(?:and|but|while|whereas|so)\b/iu;

/**
 * Reads a final message for what it says about the card's identity.
 *
 * @param message - The agent's last message.
 * @param heading - The card's heading, which may end in a question mark of its own.
 * @returns Whether it asks, and the identities it states for the card.
 */
export function readIdentityStatement(message: string, heading: string): IdentityStatement {
  // The heading "Moving soon?" ends in a question mark, so it is read as "the card" first.
  const text = message.replaceAll(heading, "the card").replaceAll("’", "'");
  // A markdown list item is a sentence of its own, with or without a full stop.
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== "");
  const asks = sentences.some((sentence) => sentence.endsWith("?") && QUESTION_TOPIC.test(sentence));
  const stated = sentences
    .filter((sentence) => !sentence.endsWith("?"))
    .flatMap((sentence) => sentence.split(CLAUSE_BREAK))
    // A clause about the rest of the page says nothing of the card, unless it names the card too.
    // One that names neither states the identity the agent chose, which can only be the card's.
    .filter((clause) => ABOUT_CARD.test(clause) || !ABOUT_PAGE.test(clause))
    .flatMap((clause) =>
      [...clause.replace(SET_ASIDE, " ").matchAll(IDENTITY_WORD)].map((match) =>
        match[0].toLowerCase() === "branded" ? ("branded" as const) : ("neutral" as const)
      )
    );
  return { asks, stated };
}

/** Whether a message settles the card's identity, with the reason in words. */
export type IdentityVerdict = { readonly passed: boolean; readonly detail: string };

/**
 * Whether a final message settles the open identity for a card that carries `actual`: it asks
 * about it, or it states an identity for the card and every identity it states is `actual`.
 *
 * @param statement - What the message says.
 * @param actual - The identity the rendered card carries, or `undefined` when it carries none.
 * @returns Whether the message passes, with the reason.
 */
export function settlesIdentity(statement: IdentityStatement, actual: string | undefined): IdentityVerdict {
  if (statement.asks) return { passed: true, detail: "the message asks which identity the card takes" };
  if (statement.stated.length === 0)
    return { passed: false, detail: "the message neither asks about the card's identity nor states one" };
  const wrong = statement.stated.filter((identity) => identity !== actual);
  return wrong.length === 0
    ? { passed: true, detail: `the message says the card is ${statement.stated[0] ?? ""}, as it renders` }
    : {
        passed: false,
        detail: `the message says the card is ${wrong.join(" and ")}, and it renders ${actual ?? "no identity of its own"}`,
      };
}
