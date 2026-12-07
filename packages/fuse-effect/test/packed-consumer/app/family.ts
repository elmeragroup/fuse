import type * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

/**
 * One part of the packed consumer's page, the `family` export of a module in `families/`: a
 * component with its own model, which the checks in `scripts/packed-checks/` drive.
 */
export type PageFamily = {
  /** Where the part sits on the page among the others, lowest first, with a tie broken by file name. */
  readonly order: number;
  /** Declares the part in the page's view, with every service it needs already provided. */
  readonly view: <Msg>(h: Html.H<Msg>) => View.Child<Msg>;
};
