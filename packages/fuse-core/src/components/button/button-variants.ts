import { cn } from "../../styles/cn";
import { controlSize } from "../../styles/control-size";
import { dataStateFaceClass, nativeStateFaceClass } from "../../styles/state-face";
import { tv } from "../../styles/tv";
import { restUnderlineClass, selfFocusRingClass } from "../../styles/utils";

// `h-fit` prevents stretching. `:where()` lets consumer utilities override each default.
// When `cn` removes `h-fit` for a plain `h-*` or `size-*`, these label defaults no longer apply.
const labelClass = cn(
  "h-fit [:where(&.h-fit)]:min-h-(--button-h) [:where(&.h-fit)]:text-center [:where(&.h-fit)]:wrap-anywhere [:where(&.h-fit)]:whitespace-normal",
  "[:where(&.h-fit:not(.whitespace-nowrap,.text-nowrap,.truncate))]:max-w-full",
  // Chrome sizes a flex row from its items' min-content and ignores `shrink-0`, so a label that can
  // wrap lets the row shrink until its Buttons overlap. A shrink-0 Button beside another visible
  // child of a `flex` row takes `w-max`, so it keeps its one-line width there, up to the row's
  // width. A consumer's width, max-width or basis still wins, and `shrink` opts out. `[hidden]`,
  // `.hidden` and hidden inputs don't count as children. A row is matched by its classes: any
  // `flex-wrap`, `flex-col` or `grid` class, a `flex-direction` or `flex-flow` property, or a layout
  // set inline leaves it out, and its labels wrap. A horizontal part whose `data-vertical:flex-col`
  // applies only when vertical, such as Toolbar's group, is a row. A Button whose class or style
  // names a position keeps its insets, and one that sets an aspect ratio keeps its ratio, such as
  // DataTableFilter's square Clear. `\61` and `\66` spell the leading `a` and `f` of `absolute`,
  // `aspect-` and `fixed`, so the needles can't match this class's own text.
  String.raw`[:where(:is(.flex,.inline-flex):not([class*=flex-wrap],[class*=flex-col]:not([data-orientation=horizontal][class~='data-vertical:flex-col']),[class*=grid],[class*=flex-direction],[class*=flex-flow],[style*=display],[style*=flex-direction],[style*=flex-flow],[data-orientation=vertical]):has(>:not([hidden],.hidden,input[type=hidden])~:not([hidden],.hidden,input[type=hidden]))>&.h-fit.shrink-0:not([class*='\61_bsolute'],[class*='\66_ixed'],[class*='\61_spect-'],[style*=position],[style*=aspect]))]:w-max`,
  "[:where(&.h-fit)]:py-[calc((var(--button-h)-1lh)/2-var(--button-border,1px))]",
  // Icons and pending indicators can use the padding and both borders to fit a 24px Button.
  "[:where(&.h-fit)>:where(svg,[data-slot=button-pending-indicator])]:-my-[max(0px,calc((var(--button-h)-1lh)/2))]"
);

// Runtime-free recipe so other components can borrow it without Button's client graph.
// The state face composes two targets. `native` covers a native <button> that borrows
// the recipe, and `data` covers Base UI roots that never match `:disabled`, such as
// `render={<a />}` or `focusableWhenDisabled`. Both carry the `aria-disabled` arm, which
// covers `isVisuallyDisabled` and a consumer's own `aria-disabled`. No target drops pointer
// events, so a Tooltip on a disabled button still opens, and Base UI already cancels clicks on a
// disabled root.
// Hover and press styles use the `enabled-hover:` and `enabled-active:` variants from
// fuse.css, so a disabled root never changes fill, border, text or position under the
// pointer. `aria-expanded:` follows an open popup, not the pointer, so it has no gate.
// The text and icon sizes take their box from the control-size recipe: `default` is the md
// label, and the `icon*` sizes are the squares. The labels replace the control inset with Button's own,
// `--control-px-button-*`, which comfortable density widens to the customer-facing
// reference's side padding while fields, Select and Toggle keep the control inset. The icon
// edge follows it: `--control-px-button-icon-*` replaces the control icon edge, so a leading
// or trailing icon does not sit tight against one end of a wide button. The xs
// glyph size and `icon-inline`, a square as tall as the surrounding line that follows no
// density and inherits that line's type, stay local.
// A label edge takes at least the identity's `--button-label-px-min`, which the corner rules in
// themes.css declare on every theme element (`theme/corners/corners.ts`): 12px for a branded
// theme, whose button often rounds as a pill, and 0px for a neutral one, so a neutral scope in a
// branded page does not inherit the floor. It lifts only dense branded labels, since the
// comfortable button inset is 12px or more. The icon edge keeps its own inset, square sizes
// have no inline padding, and a ButtonGroup member, which rounds with the group, drops the
// floor. Every Fuse part that replaces Button's corner drops it the same way, by setting
// `--button-px-floor` to 0px: DataTableFilter's segments and header operator and the
// date-picker presets. The padding reads the button's own `--button-px-floor`, which copies the
// theme's floor and which a grouped button sets to 0px. The theme rules never declare that local property, so
// a theme element that is itself the grouped button, whose unlayered theme rule declares the
// floor, cannot bring it back.
// A host without themes.css falls back to 0px and keeps the density inset.
// Every size rounds with the theme's `--radius-button`. The arbitrary value keeps
// tailwind-merge able to replace it with a consumer `rounded-*` class, which the custom
// `rounded-button` utility would not be.
// Inside a ButtonGroup a button keeps the group radius, `rounded-md`, not the button role.
// The group joins its buttons edge to edge, often with inputs and text, into one bar that
// rounds like a field, and a pill button would bulge out of that outline.
// The pointer cursor is the library's policy for an interactive control, as on the
// Accordion trigger and the selection labels. The state face's `disabled:`,
// `data-disabled:` and `aria-disabled:` cursors are variants, so they sort after this
// plain utility and a disabled button keeps `not-allowed`.
// The SVG child sizing rules, `size-*` opt-out and `viewBox` included, are on `children` in button.tsx.
// While Button renders a pending indicator it stamps `data-pending-indicator`, and the
// recipe then hides the button's own leading and bare direct SVG children, so the indicator
// takes a leading icon's place, an icon-only square shows the indicator alone, and a spinner
// a consumer still places by hand is not doubled. A trailing `data-icon="inline-end"` icon
// stays, as its marker keeps the end inset tight either way, and text stays. With
// `pendingIndicator={null}` the attribute is absent and nothing hides.
// The outline rests transparent, so it shows the surface beneath it: the page, a Card, a Dialog
// or a Popover. A page fill showed the page through a Card wherever the two differ, which is
// branded light and every dark theme. `bg-transparent` is explicit, so a preflight-free host
// does not show the native button face.
// The outline border reads the theme's `--button-outline` at `--button-outline-width`: a 1px
// `--border` hairline in neutral themes and the reference's 2px ring in the text color in
// branded ones. A host without themes.css declares neither, so both fall back to the 1px
// `--border` hairline. Only the hairline casts `shadow-xs`, so the shadow spells out
// Tailwind's `shadow-xs` value as a function of the width, which a host `--shadow-xs`
// override does not reach. It equals `shadow-xs` at 1px. From 2px its blur is 0 and its
// spread plus blur plus y offset is negative, so it stays inside the border box, where an
// outer shadow never paints. It starts with two plain lengths, so tailwind-merge still files it
// as a shadow, and a consumer's own `shadow-*` utility replaces it.
// The fill keeps the default border-box clip and paints under the transparent 1px border, so
// the flush focus ring meets the fill with no hairline of page between them on the filled and
// hovered ghost variants. On `destructive` and `success` the `/20` border composites over the
// `/10` fill. The result is a slightly stronger edge, which is accepted.
// The `link` variant keeps button height and padding, for a link in a row of buttons. It
// underlines at rest with `restUnderlineClass`, in `styles/utils.ts`. `text-primary` is the text
// color in several branded themes, so without the line nothing but the button's place would mark
// it (WCAG 1.4.1). The line draws under the label's text and not under an SVG child, such as an
// icon or the pending spinner, so an icon-only button shows none.
export const buttonVariants = tv({
  base: cn(
    "group/button font-medium box-border inline-flex shrink-0 cursor-pointer items-center justify-center rounded-(--radius-button) border border-transparent px-0 transition-[color,background-color,border-color,box-shadow,translate,opacity] select-none [--button-px-floor:var(--button-label-px-min,0px)] in-data-[slot=button-group]:rounded-md in-data-[slot=button-group]:[--button-px-floor:0px] enabled-active:not-aria-[haspopup]:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[pending-indicator]:[&>svg:not([data-icon=inline-end])]:hidden [:where(&:not(.h-fit))]:py-0 [:where(&:not(.h-fit))]:whitespace-nowrap",
    selfFocusRingClass,
    nativeStateFaceClass,
    dataStateFaceClass
  ),
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground enabled-hover:bg-primary/80",
      outline:
        // oxlint-disable-next-line fuse/forced-state-arm -- the open popup shows the expanded state
        "border-[length:var(--button-border)] border-button-outline bg-transparent shadow-[0_1px_max(0px,4px-2*var(--button-border))_min(0px,2px-2*var(--button-border))_rgb(0_0_0/0.05)] [--button-border:var(--button-outline-width,1px)] aria-expanded:bg-muted aria-expanded:text-foreground enabled-hover:bg-muted enabled-hover:text-foreground",
      secondary:
        // oxlint-disable-next-line fuse/forced-state-arm -- the open popup shows the expanded state
        "bg-secondary text-secondary-foreground aria-expanded:bg-secondary aria-expanded:text-secondary-foreground enabled-hover:bg-secondary-hover",
      ghost:
        // oxlint-disable-next-line fuse/forced-state-arm -- the open popup shows the expanded state
        "aria-expanded:bg-muted aria-expanded:text-foreground enabled-hover:bg-muted enabled-hover:text-foreground",
      destructive:
        "border-error/20 bg-error/10 text-error enabled-hover:border-error enabled-hover:bg-error/20",
      success:
        "border-success/20 bg-success/10 text-success enabled-hover:border-success enabled-hover:bg-success/20",
      link: cn("text-primary underline-offset-4", restUnderlineClass),
    },
    size: {
      default: controlSize({
        size: "md",
        fit: "label",
        class: [
          labelClass,
          "[--button-h:var(--control-h-md)]",
          "px-[max(var(--control-px-button-md),var(--button-px-floor))] has-data-[icon=inline-end]:pr-(--control-px-button-icon-md) has-data-[icon=inline-start]:pl-(--control-px-button-icon-md)",
        ],
      }),
      xs: controlSize({
        size: "xs",
        fit: "label",
        class: [
          labelClass,
          "[--button-h:max(var(--control-h-xs),24px)]",
          "px-[max(var(--control-px-button-xs),var(--button-px-floor))] has-data-[icon=inline-end]:pr-(--control-px-button-icon-xs) has-data-[icon=inline-start]:pl-(--control-px-button-icon-xs) [&_svg:not([class*='size-'])]:size-3",
        ],
      }),
      sm: controlSize({
        size: "sm",
        fit: "label",
        class: [
          labelClass,
          "[--button-h:var(--control-h-sm)]",
          "px-[max(var(--control-px-button-sm),var(--button-px-floor))] has-data-[icon=inline-end]:pr-(--control-px-button-icon-sm) has-data-[icon=inline-start]:pl-(--control-px-button-icon-sm)",
        ],
      }),
      lg: controlSize({
        size: "lg",
        fit: "label",
        class: [
          labelClass,
          "[--button-h:var(--control-h-lg)]",
          "px-[max(var(--control-px-button-lg),var(--button-px-floor))] has-data-[icon=inline-end]:pr-(--control-px-button-icon-lg) has-data-[icon=inline-start]:pl-(--control-px-button-icon-lg)",
        ],
      }),
      icon: controlSize({ size: "md", fit: "square" }),
      "icon-xs": controlSize({ size: "xs", fit: "square", class: "[&_svg:not([class*='size-'])]:size-3" }),
      "icon-sm": controlSize({ size: "sm", fit: "square" }),
      // `1lh` resolves against the button's own line height, so the square inherits the line's
      // font, its family, weight, size and line height, and `1lh` matches the line, under
      // `line-height: normal` too, where the face's metrics set it. Italic and condensed faces
      // measured the same `normal` height, so style and stretch stay. Without preflight a native
      // <button> keeps the browser's own font, and Button's base is `font-medium`. The typed
      // `*-[...:inherit]` utilities let tailwind-merge group them with `font-sans`,
      // `font-bold`, `text-*` and `leading-*`, so a consumer class still wins. The square is
      // one line tall, so `align-top` fills the line box where baseline alignment would grow it.
      // The hit area extends the padding box, the `::before` containing block, by `hit-area-1`
      // or as far as the fixed 24px target needs. `100%` in an inset is that padding box, so
      // the border, of any variant or width, and a short line under a small host root cannot
      // take the target under 24px.
      "icon-inline":
        "hit-area-[max(0.25rem,calc((24px_-_100%)/2))] aspect-square h-lh w-auto align-top font-[family-name:inherit] text-[length:inherit] leading-[inherit] font-[weight:inherit]",
      "icon-lg": controlSize({ size: "lg", fit: "square" }),
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});
