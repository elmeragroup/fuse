"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { VariantProps } from "tailwind-variants";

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
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { checkboxCardContentShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/card";

import { useCheckedResetSync } from "../../hooks/use-checked-reset-sync";
import { CheckCircle } from "../../icons/generated/check-circle";
import { Circle } from "../../icons/generated/circle";
import { definedProps } from "../../internal/defined-props";
import { Badge } from "../badge/badge";
import { Card } from "../card/card";

export type CheckboxCardProps = Omit<
  ComponentProps<typeof CheckboxPrimitive.Root>,
  "render" | "disabled" | "title" | "className"
> &
  VariantProps<typeof checkboxCardStyles> & {
    /**
     * The card's fill. `default` is the card fill, and `muted` the muted fill. Both keep the
     * `--border` edge in every theme, since the card is a control.
     */
    variant?: VariantProps<typeof checkboxCardStyles>["variant"];
    /** Extra content below the description, inside the label. */
    children?: ReactNode;
    /** The card's visible title. It takes any node, where the native `title` attribute takes a string. */
    title: ReactNode;
    /** Badges above the title. An empty or missing list draws no badge row. */
    tags?: string[];
    /** The line of supporting text under the title. */
    description: string;
    /**
     * Content at the card's end, outside the label, such as a link or a button. A click there
     * does not toggle the checkbox. It moves below the label when it and the label's longest word
     * do not fit on one line. The card caps an image passed as `rightContent` at the card's width.
     * Without Tailwind's preflight, give that image `height: auto` or it squashes, and give an
     * image inside another element `max-width: 100%`.
     */
    rightContent?: ReactNode;
    /**
     * Whether the checkbox is disabled. A disabled card dims to 50% with the `not-allowed` cursor.
     */
    isDisabled?: boolean;
    /**
     * The value the card adds to the enclosing `CheckboxGroup`'s selection. Inside a group, the
     * group's `value` or `defaultValue` decides whether the card is checked, and the card's own
     * `checked` and `defaultChecked` have no effect.
     */
    value?: string;
  };

/**
 * A selectable card for a product or plan, built on Base UI's checkbox. It needs a `Field.Root`
 * ancestor, and a `CheckboxGroup` ancestor for `value` to join a selection. A native form reset,
 * including React's reset after a form action, keeps the shown state and the submitted value in
 * step. An uncontrolled card does not return to `defaultChecked`.
 */
export function CheckboxCard({
  children,
  title,
  tags,
  description,
  variant = "default",
  rightContent,
  isDisabled,
  value,
  inputRef,
  ...other
}: CheckboxCardProps): ReactElement {
  const syncedInputRef = useCheckedResetSync(inputRef);
  return (
    <FieldPrimitive.Item>
      <Card.Root className={checkboxCardStyles({ variant, isDisabled })}>
        <Card.Content className={cn(checkboxCardContentShellClass, checkboxCardContentClass)}>
          <FieldPrimitive.Label className={checkboxCardLabelClass}>
            <CheckboxPrimitive.Root
              inputRef={syncedInputRef}
              value={value}
              disabled={isDisabled}
              className={checkboxCardControlClass}
              render={(props, state) => (
                <span {...props} className={cn(props.className, checkboxCardControlBoxClass)}>
                  <Circle aria-hidden className={checkboxCardGlyphClasses(state.checked).circle} />
                  <CheckCircle
                    aria-hidden
                    weight="fill"
                    className={checkboxCardGlyphClasses(state.checked).check}
                  />
                </span>
              )}
              {...definedProps(other)}
            />
            <div>
              <div className={checkboxCardHeadingClass}>
                {tags && tags.length > 0 ? (
                  <div className={checkboxCardTagsClass}>
                    {tags.map((tag) => (
                      <Badge key={tag}>{tag}</Badge>
                    ))}
                  </div>
                ) : null}
                <div className={checkboxCardTitleClass}>{title}</div>
              </div>
              <div className={checkboxCardDescriptionClass}>{description}</div>
              {children}
            </div>
          </FieldPrimitive.Label>
          {rightContent ? <>{rightContent}</> : null}
        </Card.Content>
      </Card.Root>
    </FieldPrimitive.Item>
  );
}

CheckboxCard.displayName = "CheckboxCard";
