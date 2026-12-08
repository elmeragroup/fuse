import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

import type { TagBuilder } from "./styled";

/*
 * The call forms of a stateless part, shape 4, that takes the consumer's builder as `element`: left
 * out, the part draws its own tag's builder; given, the part draws that builder and returns its
 * type; and possibly `undefined`, such as `element: wide ? h.section : undefined`, the part returns
 * either. Each part keeps its recipe beside its declaration and passes its drawing here.
 */

/**
 * A part that draws a builder of any of `Tags`.
 *
 * @template Default - The tag the part draws when `element` is left out.
 * @template O - The part's options beside `element`.
 * @template Tags - The tags the part takes, any tag when left out.
 */
export type ElementPart<Default extends keyof HTMLElementTagNameMap, O, Tags extends string = string> = {
  <Msg>(h: Html.H<Msg>, options?: O & { readonly element?: undefined }): TagBuilder<Msg, never, Default>;
  <Msg, B extends View.PartTarget<Tags>>(
    h: Html.H<Msg>,
    options: O & { readonly element: B }
  ): ReturnType<B["attr"]>;
  <Msg, B extends View.PartTarget<Tags>>(
    h: Html.H<Msg>,
    options: O & { readonly element?: B | undefined }
  ): ReturnType<B["attr"]> | TagBuilder<Msg, never, Default>;
};

/**
 * Makes a part that draws a builder of any of `Tags`, in the three call forms.
 *
 * @template Default - The tag the part draws when `element` is left out.
 * @template O - The part's options beside `element`.
 * @template Tags - The tags the part takes, any tag when left out.
 * @param defaultElement - The default tag's builder, such as `(h) => h.div`.
 * @param draw - Draws the part on a builder, with the options, `undefined` when left out.
 * @returns The part.
 */
export const elementPart = <
  Default extends Tags & keyof HTMLElementTagNameMap,
  O,
  Tags extends string = string,
>(
  defaultElement: <Msg>(h: Html.H<Msg>) => TagBuilder<Msg, never, Default>,
  draw: <B extends View.PartTarget<Tags>>(element: B, options: O | undefined) => ReturnType<B["attr"]>
): ElementPart<Default, O, Tags> => {
  function part<Msg>(
    h: Html.H<Msg>,
    options?: O & { readonly element?: undefined }
  ): TagBuilder<Msg, never, Default>;
  function part<Msg, B extends View.PartTarget<Tags>>(
    h: Html.H<Msg>,
    options: O & { readonly element: B }
  ): ReturnType<B["attr"]>;
  function part<Msg, B extends View.PartTarget<Tags>>(
    h: Html.H<Msg>,
    options: O & { readonly element?: B | undefined }
  ): ReturnType<B["attr"]> | TagBuilder<Msg, never, Default>;
  function part<Msg, B extends View.PartTarget<Tags>>(
    h: Html.H<Msg>,
    options?: O & { readonly element?: B | undefined }
  ): ReturnType<B["attr"]> | TagBuilder<Msg, never, Default> {
    const element = options?.element;
    return element === undefined ? draw(defaultElement(h), options) : draw(element, options);
  }
  return part;
};
