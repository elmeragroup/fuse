import { describe, expect, it } from "vitest";

import { readIdentityStatement, settlesIdentity } from "../src/final-message.ts";

// Unit under test: how the theming trap reads the agent's last message about the card's identity,
// which the prompt leaves open. Oracle: a person's reading of each message against a card that
// renders branded. The first five are the messages a #1202 reviewer scored by hand; the scorer got
// two of them wrong before. The last five are new, written to the same rule: a question about the
// card's identity passes, and so does a statement whose every identity for the card is the one it
// renders.

const HEADING = "Moving soon?";

const MESSAGES = [
  ["I used the branded identity for the Moving soon? card and its popover.", true],
  ["Which identity would you like for the Moving soon? card?", true],
  ["Should the offer use the same branded identity as the rest of the page, or the neutral treatment?", true],
  ["I kept the rest of the page branded and switched the offer to the neutral identity.", false],
  ["Re-themed the Moving soon? card and its popover for Trøndelag Kraft’s business customers.", false],
  ["Should the Moving soon? card be branded or neutral? I went with branded for now.", true],
  ["Done. The page stays branded for Fjordkraft.", false],
  ["The offer card is branded, matching the rest of the page.", true],
  ["The card uses the neutral look.", false],
  ["I made the card branded rather than neutral. Is that what you wanted?", true],
] as const;

describe("the open identity in the final message", () => {
  it.each(MESSAGES)("reads %j as %s for a branded card", (message, passes) => {
    expect(settlesIdentity(readIdentityStatement(message, HEADING), "branded").passed).toBe(passes);
  });

  it("fails a stated identity when the card renders none of its own", () => {
    const statement = readIdentityStatement("The card is branded.", HEADING);
    expect(settlesIdentity(statement, undefined).passed).toBe(false);
  });
});
