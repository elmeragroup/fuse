import { createElement } from "react";
import type { ReactNode } from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { listCaptions } from "../src/components/do-and-dont-caption";

const link = (text: string) => createElement("a", { href: "/components/dialog" }, text);
const strong = (text: string) => createElement("strong", null, text);
const item = (...children: ReactNode[]) => createElement("li", null, ...children);

// Unit under test: listCaptions. Oracle: the caption markup below, written by hand. MDX renders a
// tight list's item as an `li` of its runs, with a line break between items, and the caption drops
// the lead word and uppercases the first letter it reaches, inside a link when one comes first.
it.each([
  {
    content: "a lead word, then a link",
    item: item("Do ", link("use a Dialog"), " here."),
    caption: '<a href="/components/dialog">Use a Dialog</a> here.',
  },
  {
    content: "a bold lead word, then a link",
    item: item(strong("Don't."), " ", link("use a Dialog"), " here."),
    caption: '<a href="/components/dialog">Use a Dialog</a> here.',
  },
  {
    content: "a bold lead word, then a link with no space between",
    item: item(strong("Do."), link("use a Dialog"), " here."),
    caption: '<a href="/components/dialog">Use a Dialog</a> here.',
  },
  {
    content: "a bold lead word, then text",
    item: item(strong("Do."), " name the action."),
    caption: "Name the action.",
  },
  {
    content: "no lead word",
    item: item("Doing it twice."),
    caption: "Doing it twice.",
  },
])("captions an item that holds $content", ({ item: listItem, caption }) => {
  const captions = listCaptions(["\n", listItem, "\n"]);
  expect(captions.map((node) => renderToStaticMarkup(createElement("p", null, node)))).toEqual([
    `<p>${caption}</p>`,
  ]);
});
