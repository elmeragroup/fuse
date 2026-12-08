import { Children, cloneElement, isValidElement } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { DemoFrame } from "./demo-frame";
import { listCaptions } from "./do-and-dont-caption";
import { MdxUl } from "./mdx-elements";

type DoAndDontProps = {
  /** One `<Demo>` of `DoDontCard`s and one list of its cases, in either order. */
  children: ReactNode;
};

/**
 * A comparison demo paired with the list that describes its cases. Each card shows the list item at
 * its position as its caption, and the page shows the list nowhere else. An item's lead word, such
 * as `Don't` or `**Don't.**`, goes, because the card's header says it. The markdown twin prints the
 * list as the page writes it, and generation fails a list whose items do not match the cards.
 */
export function DoAndDont({ children }: DoAndDontProps): ReactElement {
  let demo: ReactElement<ComponentProps<typeof DemoFrame>> | null = null;
  let captions: readonly ReactNode[] | null = null;
  for (const child of Children.toArray(children)) {
    if (isValidElement<ComponentProps<typeof DemoFrame>>(child) && child.type === DemoFrame) demo = child;
    else if (isValidElement<{ children?: ReactNode }>(child) && child.type === MdxUl) {
      captions = listCaptions(child.props.children);
    }
  }
  if (demo === null || captions === null) {
    // Generation fails a `<DoAndDont>` without one `<Demo>` and one bullet list, so this is a defect.
    throw new Error("A <DoAndDont> renders no <Demo> or no bullet list of its cases.");
  }
  return cloneElement(demo, { captions });
}
