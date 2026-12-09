import { describe, expect, it } from "vitest";

import { afterBoldLead, readBoldLead, readLead } from "../src/lib/do-and-dont.ts";

// Unit under test: the lead-word reader that generation and the page both caption with. Oracle: the
// runs below and the caption each should start, written out by hand. A lead word is whole, so a
// word that only starts with Do is the item's own, and `Do not` reads as Don't, as the sentence does.
describe("an item's lead word", () => {
  it.each([
    { run: "Do name the action.", lead: { tone: "do", rest: "Name the action." } },
    { run: "Don't write OK.", lead: { tone: "dont", rest: "Write OK." } },
    { run: "Don’t write OK.", lead: { tone: "dont", rest: "Write OK." } },
    { run: "Do not nest dialogs.", lead: { tone: "dont", rest: "Nest dialogs." } },
    { run: "Do. Name the action.", lead: { tone: "do", rest: "Name the action." } },
    { run: "Do ", lead: { tone: "do", rest: "" } },
    { run: "Done means saved.", lead: null },
    { run: "Download the file.", lead: null },
    { run: "Dont write OK.", lead: null },
    { run: "Doing it twice.", lead: null },
    { run: "do name the action.", lead: null },
  ])("reads $run", ({ run, lead }) => {
    expect(readLead(run)).toEqual(lead);
  });

  it.each([
    { bold: "Do.", tone: "do" },
    { bold: "Don't.", tone: "dont" },
    { bold: "Do not.", tone: "dont" },
    { bold: "Do it.", tone: null },
    { bold: "Note.", tone: null },
  ])("reads the bold lead $bold", ({ bold, tone }) => {
    expect(readBoldLead(bold)).toBe(tone);
  });

  it("starts the run after a bold lead without its space, uppercase", () => {
    expect(afterBoldLead(" the title says what is wrong.")).toBe("The title says what is wrong.");
  });
});
