/**
 * Fuse's emoji faces for Effect UI: Twemoji's faces drawn from core's data, as React Fuse's
 * `@elmeragroup/fuse/emoji` draws them. The graphics stay CC BY 4.0, as `THIRD_PARTY_NOTICES.md`
 * and `licenses/twemoji-CC-BY-4.0.txt` state.
 *
 * **Compatibility with React Fuse**
 *
 * - No kit module: each face draws on the caller's `<svg>` builder, `h.svg` by default.
 * - Naming: `label` names the face as an image; without it the face is hidden and unfocusable.
 *   React Fuse's `className` is the builder's `class`.
 * - Size: Fuse's stylesheet makes the face `1em` square at zero specificity until a `size-*` class
 *   or a `width` or `height` attribute sizes it, and keeps its width in a flex row, as it does React
 *   Fuse's face.
 */
import type * as Html from "effect/ui/html/Html";

import { LoudlyCryingFace as loudlyCryingFace } from "@elmeragroup/fuse-core/emoji/loudly-crying-face";
import { NeutralFace as neutralFace } from "@elmeragroup/fuse-core/emoji/neutral-face";
import { PartyingFace as partyingFace } from "@elmeragroup/fuse-core/emoji/partying-face";
import { SlightlyFrowningFace as slightlyFrowningFace } from "@elmeragroup/fuse-core/emoji/slightly-frowning-face";
import { SlightlySmilingFace as slightlySmilingFace } from "@elmeragroup/fuse-core/emoji/slightly-smiling-face";
import { instanceIds } from "@elmeragroup/fuse-core/icons/svg-art";
import type { SvgArt } from "@elmeragroup/fuse-core/icons/svg-art";

import type { SvgBuilder } from "./internal/bespoke-svg";
import { artChildren, drawOn, svgText } from "./internal/svg-art";

/** What a face takes: its accessible name and the caller's `<svg>`. */
export type EmojiOptions<Msg, R = never> = {
  /** The face's accessible name. With it, the face is `role="img"` with this `aria-label`; without it, decorative. */
  readonly label?: string | undefined;
  /**
   * The `<svg>` to draw on, such as `h.svg.class("size-5")`. `h.svg` when left out. Without a size
   * class or a `width` or `height` attribute, the face is `1em` square.
   */
  readonly element?: SvgBuilder<Msg, R> | undefined;
};

const face =
  (art: SvgArt) =>
  <Msg, R = never>(h: Html.H<Msg>, options: EmojiOptions<Msg, R> = {}): SvgBuilder<Msg, R> => {
    const { label, element = h.svg } = options;
    const naming: Record<string, string> = label
      ? { focusable: "false", role: "img", "aria-label": label }
      : { "aria-hidden": "true", focusable: "false" };
    return drawOn(
      element,
      { ...svgText(art.root, instanceIds(undefined)), "data-slot": "emoji", ...naming },
      undefined,
      artChildren(art, undefined)
    );
  };

/** The slightly frowning face, 🙁. */
export const SlightlyFrowningFace = /* @__PURE__ */ face(slightlyFrowningFace);
/** The slightly smiling face, 🙂. */
export const SlightlySmilingFace = /* @__PURE__ */ face(slightlySmilingFace);
/** The neutral face, 😐. */
export const NeutralFace = /* @__PURE__ */ face(neutralFace);
/** The loudly crying face, 😭. */
export const LoudlyCryingFace = /* @__PURE__ */ face(loudlyCryingFace);
/** The partying face, 🥳. */
export const PartyingFace = /* @__PURE__ */ face(partyingFace);

/** The faces, as `Emoji.SlightlySmilingFace` and its siblings. */
export const Emoji = {
  SlightlyFrowningFace,
  SlightlySmilingFace,
  NeutralFace,
  LoudlyCryingFace,
  PartyingFace,
};
