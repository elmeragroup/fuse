import { ApiReference } from "./src/components/api-reference";
import { ComponentIntro } from "./src/components/component-intro";
import { ComponentTokens } from "./src/components/component-tokens";
import { DefaultDemo, DemoFrame } from "./src/components/demo-frame";
import { DoAndDont } from "./src/components/do-and-dont";
import {
  MDX_HEADINGS,
  MdxCode,
  MdxLink,
  MdxPre,
  MdxTable,
  MdxTd,
  MdxTh,
  MdxUl,
} from "./src/components/mdx-elements";
import { Prose } from "./src/components/prose";

/**
 * Shared MDX elements and page components for authored component routes.
 * Heading anchors use the same slugger as the generated TOC. Fenced code uses
 * the shared server highlighter, a link to a site page goes through `next/link`, and a GitHub table
 * draws as the site's other tables, and a bullet list states its list role. Each page
 * imports its own runnable demos.
 * MDX merges a page's components prop over these defaults.
 */
export function useMDXComponents() {
  return {
    ...MDX_HEADINGS,
    a: MdxLink,
    code: MdxCode,
    pre: MdxPre,
    table: MdxTable,
    th: MdxTh,
    td: MdxTd,
    ul: MdxUl,
    ApiReference,
    ComponentIntro,
    ComponentTokens,
    /** `<Demo …>` is the page-facing name of the frame. */
    Demo: DemoFrame,
    DefaultDemo,
    /** Pairs a guidance page's comparison demo with the list of its cases. */
    DoAndDont,
    Prose,
  };
}
