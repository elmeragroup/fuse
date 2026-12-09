import type * as Html from "effect/ui/html/Html";

import { Card } from "../../src/card";
import type { CardRootOptions } from "../../src/card";
import type { Exactly } from "./same-signature";

declare const h: Html.H<"pressed">;

// The kit has no Card. With no element a part returns its default tag's builder, the tag React
// Fuse renders, and with one it returns that element's own builder. Oracle: the tag's builder type.
type El<T extends keyof HTMLElementTagNameMap> = Html.Element<
  "pressed",
  never,
  Html.EventsOf<T>,
  HTMLElementTagNameMap[T],
  T
>;

export const rootBuilder: Exactly<ReturnType<typeof Card.Root<"pressed">>, El<"div">> = true;
Card.Title(h) satisfies El<"h3">;
Card.Description(h) satisfies El<"p">;
Card.SectionButton(h) satisfies El<"button">;
Card.SectionMedia(h) satisfies El<"span">;

const section = Card.Section(h, { element: h.article });
export const sectionAsArticle: Exactly<typeof section, ReturnType<typeof h.article.attr>> = true;
Card.Title(h, { element: h.h2 }) satisfies El<"h2">;
Card.SectionButton(h, { element: h.a }) satisfies El<"a">;

// An `element` that may be `undefined`, from a typed options value or a condition, returns the
// default tag's builder or the element's.
declare const articleOptions: CardRootOptions<typeof h.article>;
declare const wide: boolean;
const rootOfOptions = Card.Root(h, articleOptions);
export const rootOfOptionsIsEither: Exactly<
  typeof rootOfOptions,
  El<"div"> | ReturnType<typeof h.article.attr>
> = true;
Card.Section(h, { element: wide ? h.section : undefined }) satisfies El<"div"> | El<"section">;
Card.Title(h, { element: wide ? h.h2 : undefined }) satisfies El<"h3"> | El<"h2">;
Card.SectionButton(h, { element: wide ? h.a : undefined }) satisfies El<"button"> | El<"a">;
// @ts-expect-error -- the union is not the default tag's builder alone.
Card.Section(h, { element: wide ? h.section : undefined }) satisfies El<"div">;

// @ts-expect-error -- the title is a heading element.
Card.Title(h, { element: h.div });
// @ts-expect-error -- a section button is a `<button>` or a link.
Card.SectionButton(h, { element: h.div });
