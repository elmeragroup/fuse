/**
 * Face SVGs from Twemoji, drawn from core's data. The graphics stay CC BY 4.0, as
 * packages/fuse/THIRD_PARTY_NOTICES.md and licenses/twemoji-CC-BY-4.0.txt state.
 *
 * The hex fills are illustration artwork that no brand changes, so the tokens-only rule does not
 * apply to them. `no-primitive-colors` checks Tailwind palette classes, not SVG fill attributes.
 */
import { createElement } from "react";
import type { ComponentProps, ReactElement } from "react";

import { LoudlyCryingFace as loudlyCryingFace } from "@elmeragroup/fuse-core/emoji/loudly-crying-face";
import { NeutralFace as neutralFace } from "@elmeragroup/fuse-core/emoji/neutral-face";
import { PartyingFace as partyingFace } from "@elmeragroup/fuse-core/emoji/partying-face";
import { SlightlyFrowningFace as slightlyFrowningFace } from "@elmeragroup/fuse-core/emoji/slightly-frowning-face";
import { SlightlySmilingFace as slightlySmilingFace } from "@elmeragroup/fuse-core/emoji/slightly-smiling-face";
import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import { svgArtChildren, svgArtProps } from "../../icons/svg-art";

/** Props for an `Emoji` face: a native `svg` element's props plus its `label`. */
export type EmojiProps = Omit<ComponentProps<"svg">, "className"> & {
  /**
   * The face's accessible name. With it, the SVG is `role="img"` with this `aria-label`. Without
   * it, the face is decorative and hidden from screen readers.
   */
  label?: string;
  /**
   * Extra classes. Size the face with a `size-*` class, such as `size-5`. Without one or a `width`
   * or `height` attribute, the face is `1em` square. It keeps its width in a flex row, and a
   * `shrink` class lets it shrink.
   */
  className?: ComponentProps<"svg">["className"];
};

// fuse.css sizes the face through its `data-slot`, at zero specificity, so this entry loads no class
// merging and passes the consumer's `className` through as it came.
function EmojiSvg({ art, label, ...props }: EmojiProps & { art: SvgArt }): ReactElement {
  return createElement(
    "svg",
    {
      ...svgArtProps(art.root, (id) => id.name),
      "data-slot": "emoji",
      "aria-hidden": label ? undefined : true,
      focusable: "false",
      role: label ? "img" : undefined,
      "aria-label": label,
      ...props,
    },
    ...svgArtChildren(art, undefined)
  );
}

/** The slightly frowning face, 🙁. */
function SlightlyFrowningFace(props: EmojiProps): ReactElement {
  return createElement(EmojiSvg, { ...props, art: slightlyFrowningFace });
}

/** The slightly smiling face, 🙂. */
function SlightlySmilingFace(props: EmojiProps): ReactElement {
  return createElement(EmojiSvg, { ...props, art: slightlySmilingFace });
}

/** The neutral face, 😐. */
function NeutralFace(props: EmojiProps): ReactElement {
  return createElement(EmojiSvg, { ...props, art: neutralFace });
}

/** The loudly crying face, 😭. */
function LoudlyCryingFace(props: EmojiProps): ReactElement {
  return createElement(EmojiSvg, { ...props, art: loudlyCryingFace });
}

/** The partying face, 🥳. */
function PartyingFace(props: EmojiProps): ReactElement {
  return createElement(EmojiSvg, { ...props, art: partyingFace });
}

SlightlyFrowningFace.displayName = "Emoji.SlightlyFrowningFace";
SlightlySmilingFace.displayName = "Emoji.SlightlySmilingFace";
NeutralFace.displayName = "Emoji.NeutralFace";
LoudlyCryingFace.displayName = "Emoji.LoudlyCryingFace";
PartyingFace.displayName = "Emoji.PartyingFace";

/** The Emoji faces, as `Emoji.SlightlySmilingFace` and its siblings. */
const Emoji = {
  SlightlyFrowningFace,
  SlightlySmilingFace,
  NeutralFace,
  LoudlyCryingFace,
  PartyingFace,
};

export { Emoji, LoudlyCryingFace, NeutralFace, PartyingFace, SlightlyFrowningFace, SlightlySmilingFace };
