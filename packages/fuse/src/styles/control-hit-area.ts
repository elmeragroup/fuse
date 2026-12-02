import { tv } from "./tv";

/**
 * The hit area of Checkbox's box, Radio's circle and Switch's track, drawn by the control's
 * `after:` pseudo-element. It reaches 3 spacing steps beside the control, and its `block` axis
 * sets how many it reaches above and below: 2 for Checkbox and Radio, 3 for Switch.
 *
 * The pseudo-element's containing block is the control's padding box, so `100%` in an inset
 * resolves against that box's width or height (CSS 2 §10.1), and `(24px - 100%) / 2` is the inset
 * that makes the area 24px across. Each inset is the larger of that and its spacing steps, so the
 * area keeps its spacing-step size wherever that reaches 24px and grows to 24px where it does not,
 * as under a small host root, a small host `--spacing` or a narrow consumer track. Equal opposite
 * insets keep the area centered on the control. The icon-inline Button floors its target the same
 * way. Tailwind generates a class only from its whole literal, so each string spells every value.
 */
export const controlHitArea = tv({
  base: "after:absolute after:-inset-x-[max(--spacing(3),calc((24px_-_100%)/2))] after:content-['']",
  variants: {
    block: {
      2: "after:-inset-y-[max(--spacing(2),calc((24px_-_100%)/2))]",
      3: "after:-inset-y-[max(--spacing(3),calc((24px_-_100%)/2))]",
    },
  },
});
