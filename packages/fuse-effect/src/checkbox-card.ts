/**
 * Fuse's CheckboxCard for Effect UI: a selectable card for a product or plan, drawn on the kit's
 * `Checkbox`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the kit's `Checkbox`, as React Fuse builds it on Base UI's.
 *   The consumer owns `checked`, or the enclosing `CheckboxGroup`'s `value`, and stores what
 *   `Toggled` or the group's `Updated` asks for. It returns the `Checkbox` call's own result. The
 *   card's text comes from React Fuse's options, `title`, `tags`, `description`, `rightContent`
 *   and `children`.
 * - Parts: a slotless wrapper, the `card` and `card-content` parts of Card, and inside the content
 *   a `<label>` around the checkbox and the text, then `rightContent` outside the label. The tags
 *   are `badge`s. The checkbox is the kit's native `<button role="checkbox">` with the `Circle` and
 *   filled `CheckCircle` glyphs, crossfaded by the checked state.
 * - Name: the `<label>` around the checkbox names it with the tags, the title, the description and
 *   the children, as React Fuse's `aria-labelledby` on the label does. A press anywhere in the label
 *   toggles it, and a press in `rightContent` does not.
 * - Forms: the kit's hidden input. A member of a `CheckboxGroup` submits its `value` under the
 *   group's `name`, and a card on its own submits `value`, `"on"` by default, under `name`.
 * - Focus: Fuse's self focus ring on the round checkbox. Space toggles it, and Enter does not.
 * - Group field: inside a framed `CheckboxGroup`, pass the group's `member(h.button)` as `control`,
 *   and an invalid group marks the checkbox `aria-invalid` and describes it by the error.
 * - Disabled: `props.disabled` dims the card and shows the `not-allowed` cursor, as React Fuse's
 *   `isDisabled` does, and the checkbox takes no press and leaves the tab order.
 *
 * **Decided differences from React Fuse**
 *
 * - The checkbox is a native `<button>` with no `data-slot`, as React Fuse's `<span>` has none. The
 *   preflight-free sheet resets only a slotted button, so the checkbox clears the button's margin,
 *   border, padding and fill with classes of its own.
 * - It is drawn on the kit's `Checkbox`, not on Fuse's: the card's checkbox is the round glyph pair,
 *   with none of the 16px box's recipe, as React Fuse's is the bare Base UI checkbox.
 * - No `Field.Root` is needed. React Fuse's label is a `Field.Label`, which reads the nearest root;
 *   here the `<label>` around the checkbox names it.
 * - `disabled` is the kit's prop name, React Fuse's `isDisabled`. There is no `defaultChecked`.
 * - Fuse for Effect UI has no Card or Badge yet, so the card draws their parts from core's recipes
 *   with React Fuse's slots.
 */
import type * as Html from "effect/ui/html/Html";
import { Checkbox as KitCheckbox } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { badgeVariants } from "@elmeragroup/fuse-core/components/badge/badge-variants";
import { cardVariants } from "@elmeragroup/fuse-core/components/card/card-variants";
import {
  checkboxCardContentClass,
  checkboxCardControlBoxClass,
  checkboxCardControlClass,
  checkboxCardDescriptionClass,
  checkboxCardGlyphClasses,
  checkboxCardHeadingClass,
  checkboxCardLabelClass,
  checkboxCardStyles,
  checkboxCardTagsClass,
  checkboxCardTitleClass,
} from "@elmeragroup/fuse-core/components/checkbox-card/checkbox-card-variants";
import { CheckCircle as CheckCircleGlyph } from "@elmeragroup/fuse-core/icons/phosphor/check-circle";
import { Circle as CircleGlyph } from "@elmeragroup/fuse-core/icons/phosphor/circle";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { checkboxCardContentShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/card";

import { phosphorIcon } from "./internal/phosphor-icon";
import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

const circle = phosphorIcon(CircleGlyph);
const checkCircle = phosphorIcon(CheckCircleGlyph);

const card = cardVariants({ direction: "vertical", size: "default" });

// The preflight-free sheet resets only a slotted button, and the card's checkbox has no slot, as
// React Fuse's `<span>` has none, so it clears the button's margin, border, padding and fill itself.
const buttonResetClass = cn("m-0 box-border border-0 bg-transparent p-0");
/** The card's fill: `default` is the card fill, and `muted` the muted fill. */
export type CheckboxCardVariant = NonNullable<
  NonNullable<Parameters<typeof checkboxCardStyles>[0]>["variant"]
>;

/** Options for `CheckboxCard`: the kit checkbox's options and the card's content. */
export type CheckboxCardOptions<Msg, RV, RF> = Omit<
  Parameters<typeof KitCheckbox<Msg, RV, RF>>[1],
  "view"
> & {
  /** The card's fill. `default` when left out. Both fills keep the `--border` edge in every theme. */
  readonly variant?: CheckboxCardVariant | undefined;
  /** The card's visible title. */
  readonly title: View.Input<NoInfer<Msg>, RV>;
  /** Badges above the title. An empty or missing list draws no badge row. */
  readonly tags?: ReadonlyArray<string> | undefined;
  /** The line of supporting text under the title. */
  readonly description: string;
  /** Content at the card's end, outside the label, such as a link or a button. A press there does not toggle the checkbox. */
  readonly rightContent?: View.Input<NoInfer<Msg>, RV> | undefined;
  /** Extra content below the description, inside the label. */
  readonly children?: View.Input<NoInfer<Msg>, RV> | undefined;
  /**
   * The button the checkbox is drawn on, such as a group's `member(h.button)`, so the group's field
   * marks and describes it. `h.button` when left out.
   */
  readonly control?: TagBuilder<Msg, RV, "button"> | undefined;
};

/**
 * Fuse's CheckboxCard drawn on the kit's checkbox. Inside a `CheckboxGroup`, `props.value` makes it
 * a member. It returns the kit call's own result.
 *
 * @template Msg - The message the card sends.
 * @template RV - What the content requires.
 * @template RF - What the fallback requires.
 * @param h - The consumer's view helper.
 * @param options - The kit checkbox's options and the card's content.
 * @returns The kit checkbox.
 */
export const CheckboxCard = <Msg, RV = never, RF = never>(
  h: Html.H<Msg>,
  options: CheckboxCardOptions<Msg, RV, RF>
) => {
  const { variant, title, tags, description, rightContent, children, control, ...kit } = options;
  const surface = checkboxCardStyles({
    variant: variant ?? "default",
    isDisabled: kit.props?.disabled === true,
  });
  return KitCheckbox<Msg, RV, RF>(h, {
    ...kit,
    view: (checkbox) => {
      const glyphs = checkboxCardGlyphClasses(checkbox.checked);
      return h.div.children(
        h.div
          .attrs({ "data-slot": "card", "data-direction": "vertical", "data-size": "default" })
          .class(cn(card.base(), surface))
          .children(
            h.div
              .attrs({ "data-slot": "card-content", "data-direction": "vertical" })
              .class(cn(card.cardContent(), cn(checkboxCardContentShellClass, checkboxCardContentClass)))
              .children(
                h.label.class(checkboxCardLabelClass).children(
                  checkbox
                    .root(
                      styled(
                        control ?? h.button,
                        cn(checkboxCardControlClass, checkboxCardControlBoxClass, buttonResetClass)
                      )
                    )
                    .children(
                      circle(h, { element: h.svg.class(glyphs.circle) }),
                      checkCircle(h, { weight: "fill", element: h.svg.class(glyphs.check) })
                    ),
                  h.div.children(
                    h.div.class(checkboxCardHeadingClass).children(
                      tags !== undefined && tags.length > 0
                        ? h.div.class(checkboxCardTagsClass).children(
                            tags.map((tag) =>
                              h.span
                                .key(tag)
                                .attrs({ "data-slot": "badge", "data-skeleton-part": "badge" })
                                .class(badgeVariants({ variant: "default", size: "default" }))
                                .children(tag)
                            )
                          )
                        : null,
                      h.div.class(checkboxCardTitleClass).children(title)
                    ),
                    h.div.class(checkboxCardDescriptionClass).children(description),
                    children
                  )
                ),
                rightContent
              )
          )
      );
    },
  });
};
