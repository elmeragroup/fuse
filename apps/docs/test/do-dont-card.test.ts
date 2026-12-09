import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { DoDontCaptions, DoDontCard, DoDontGrid } from "../src/components/do-dont-card";

// Unit under test: DoDontGrid's numbering of its cards. Oracle: the captions handed in, in card
// order, written by hand. A demo that writes two cards on one line puts a " " between them, which
// generation accepts, so the Don't card must still read the second caption.
it("captions cards written on one line by their order among the grid's elements", () => {
  // The children the JSX `<DoDontCard …>…</DoDontCard> <DoDontCard …>…</DoDontCard>` gives the grid.
  const cards = [
    createElement(DoDontCard, { key: "do", tone: "do", children: "Confirm move" }),
    " ",
    createElement(DoDontCard, { key: "dont", tone: "dont", children: "OK" }),
  ];
  const markup = renderToStaticMarkup(
    createElement(DoDontCaptions, {
      captions: ["Confirm the move.", "Write OK."],
      children: createElement(DoDontGrid, { children: cards }),
    })
  );
  const captions = [...markup.matchAll(/<figcaption\b[^>]*>(.*?)<\/figcaption>/gu)].map(([, text]) => text);
  expect(captions).toEqual(["Confirm the move.", "Write OK."]);
});
