/**
 * The module-private recipe for Timeline's parts. The public entry does not export it, because
 * no other component borrows it.
 *
 * An Item in a plain vertical list is a flex row of its `Timeline.Indicator`, a lane wide, and
 * its `Timeline.Content`, which takes the rest. Every other Item is a grid whose cells take
 * fixed area names, `opposite`, `rail` and `content`: a vertical list with an opposite cell and an
 * alternate list lay them out with `grid-template-areas`, so swapping sides on even Items or
 * stacking the date in the fold is a template change, and a horizontal Item places them on the
 * Root's named rows through a row subgrid. An Item without an opposite cell keeps its rail where
 * its neighbors have theirs.
 *
 * The Indicator is the rail, a flex box along the direction of travel: the incoming connector, the
 * lane and the outgoing connector, which takes the rest. The lane holds the `Timeline.Mark` or
 * the consumer's node. The gap around the mark is a margin on the lane, so an empty lane, which is
 * hidden, leaves an unbroken line. The first incoming and the last outgoing connector keep their
 * space and paint nothing, through `opacity: 0`, which forced-colors mode keeps.
 *
 * The Root sets the values several parts share: `--timeline-line`, the 22px line of a Title from
 * level 3 down, `text-base leading-snug`; `--timeline-badge-lg`, the 30px height of a one-line `lg`
 * Badge; `--timeline-mark`, the lane size, 8px, 24px or 32px; `--timeline-gap`, the 4px rail gap;
 * and `--timeline-space`, the space between Items. Each Item sets `--timeline-head`, the height of
 * its Content's leading line: the line, or the `lg` Badge's height when its leading Badges row
 * shows one. It sets `--timeline-anchor`, the height of the line its mark centers on: the head, or
 * the line where a folded alternate list stacks the Item's date above its body. And it sets
 * `--timeline-lead`, the distance from its start to its mark's center,
 * `max(anchor / 2, mark / 2 + gap)`, which is 11px, 16px or 20px, or 15px, 16px or 20px under an
 * `lg` Badge. The Indicator sets `--timeline-drawn`, the length the lane draws along the rail: the
 * lane, or the 8px dot that a childless Mark in an Item without `status` draws. Its incoming
 * connector is `lead - drawn / 2 - gap` long, so the mark's top is `lead - drawn / 2` down and the
 * gap on both sides of it is `gap`. Every other length sits on the part that uses it, under the
 * variants in `styles/timeline-variants.css`, which match a part by its own list and its own Item,
 * so a list nested in a Content keeps its own layout, lane and status.
 *
 * The alignment rule: a vertical rail's mark centers on the Item's leading line, the first line box
 * of its text cell, whose center is `lead` down. In a Content that line is `--timeline-head` tall
 * and starts `lead - head / 2` down; in an Opposite it is `--timeline-line` tall and starts
 * `lead - line / 2` down. Each part that can lead a Content or an Opposite has that line: a Title
 * from level 3 down; a Time or a Description, which the leading place in a Content and any place in
 * an Opposite give the line through a rule of zero specificity, so a consumer's `leading-*` on the
 * part still wins; and a Badges row, whose flex lines are at least the head tall. An `lg` Badge in
 * a leading Badges row raises the head to its own height, through the Item's `timeline-tall-badges`
 * variant, so the mark and the row's other Badges center on it too. A row after the leading part
 * takes the line, or the `lg` Badge's height when it shows one. Each Badge sits half the difference
 * between its row's line and its own one-line height below the top of its box, so a one-line Badge
 * centers on the line, and a label that wraps inside its Badge grows the box and the row downward
 * while its first line stays centered on the line, beside the mark. Below a 16px root a one-line
 * default Badge is a fraction of a pixel taller than the Title's line, so it grows its box by that
 * fraction. A Badges row that is `hidden`, or whose Badges are all `hidden` or not rendered, takes
 * no room and counts as absent; so does a `template`, which React's streamed shell leaves for a
 * pending Suspense boundary. A class that hides a Badge, such as `hidden md:inline-flex`, hides the
 * pill and leaves its box. A horizontal rail's mark starts at the text's start instead, under a
 * dated cell whose height follows its text.
 *
 * In a vertical rail the mark's box sits on whole pixels within its Item. A root font size other
 * than 16px scales the line, the head, the lanes and the gap, so four values round with `round()`:
 * on the Root, `--timeline-mark`, the lane, to an even pixel, `--timeline-gap` to a whole one and
 * `--timeline-core`, the current mark's inner dot, down to an even one; on each Item,
 * `--timeline-lead` up to a whole one. The incoming connector, `lead - drawn / 2 - gap`, is then
 * whole too, so the mark's top is a whole number of pixels below its Item's start however the
 * browser rounds each box, and the inner dot a whole number inside the mark. The dot-size error
 * mark is a 6px square turned 45°, so its box is whole and its painted edges are diagonal by
 * nature. In a horizontal rail the mark's top follows the opposite cell above it, which can end on
 * a fraction of a pixel, as a one-line date at a 14px root does. The Item itself can start on a
 * fraction of a pixel, and an alternate list's tracks can split a fractional width, so the page can
 * still place the mark off the pixel grid. Rounding up keeps the leading cell's top padding,
 * `lead - head / 2` or `lead - line / 2`, at or above 0, so its first line still centers on the
 * lead. A folded alternate list's dated Item, whose anchor is the line, gives its Content no top
 * padding instead. A custom property that holds `round()` turns invalid wherever it is read in a
 * browser without it, so the rounded values sit in an `@supports` block, and older browsers keep
 * the unrounded ones. At dot size the error square is 6px and the current mark's inner dot 2px, so
 * each sits an even number of pixels smaller than the 8px dot and centers in it.
 *
 * - A horizontal list is the grid that owns the rows, and each Item spans them with a row
 *   subgrid, so a date that wraps moves every rail alike. Below Chrome 117 each Item lays out its
 *   own rows, the rail first, so the track stays straight.
 * - Only an alternate list is a container. Under 32rem its Items fold to one side; an Item with an
 *   opposite cell stacks it above the body, and the leading offset goes on the opposite cell.
 * - An opposite cell takes the Title's line height for bare text, and a direct `Timeline.Time`
 *   reads it in place of its 20px, so the date's first line centers on the mark as the title's
 *   does. Other children keep their own line height. A `::first-line` rule would leave later
 *   lines alone, but Chromium does not apply its line height to a block child.
 *
 * Marks draw through `mark-fill-*` and borders, which forced-colors mode paints in `CanvasText`. A
 * glyph on a filled mark takes `Canvas` there, so it stays visible on the `CanvasText` fill. Each
 * status has its own silhouette at dot size: a filled circle, a ring around a dot, a ring, and a
 * rotated square. The childless Mark renders the check, the cross and the current dot whatever
 * the size, and its status classes show one; the Root's `--timeline-glyph` hides the check and the
 * cross at dot size, and its `--timeline-error-*` properties turn the error circle into the
 * rotated square there.
 */
import { tv } from "@elmeragroup/fuse-core/styles/tv";

export const timelineVariants = tv({
  slots: {
    root: [
      "m-0 p-0",
      "[--timeline-dot:8px] [--timeline-gap:--spacing(1)] [--timeline-line:calc(var(--text-base)*var(--leading-snug))]",
      // A one-line `lg` Badge's height: its `text-sm` line, its `py-1` and its 1px border.
      "[--timeline-badge-lg:calc(var(--text-sm)*var(--text-sm--line-height)+--spacing(2)+2px)]",
      // The lane, the gap and the current mark's inner dot, unrounded below the browser floor for
      // `round()`, where a custom property that holds it would turn invalid wherever it is read.
      // Above it the lane rounds to an even pixel, the gap to a whole one and the inner dot down to
      // an even pixel, so the connector and the inner dot's inset are whole pixels.
      "[--timeline-mark:var(--timeline-lane)]",
      "supports-[width:round(1px,1px)]:[--timeline-gap:round(--spacing(1),1px)]",
      "supports-[width:round(1px,1px)]:[--timeline-core:round(down,calc(var(--timeline-mark)/2-var(--timeline-halo)),2px)]",
      "supports-[width:round(1px,1px)]:[--timeline-mark:round(var(--timeline-lane),2px)]",
      "[--timeline-core:50%] [--timeline-error-radius:calc(infinity*1px)] [--timeline-error-rotate:0deg] [--timeline-error-size:var(--timeline-mark)] [--timeline-glyph:block] [--timeline-halo:2px]",
    ],
    item: [
      // A plain vertical Item is a flex row, not a grid of two tracks: the Figma kit draws this
      // layout, and its build maps neither a grid whose items place themselves nor one whose row a
      // stretched rail and a cell of editable text share, in
      // `packages/fuse-figma/src/components/grid-layout.ts`.
      "flex gap-x-3",
      // Whether a shown Item comes before and after this one, `1` or `0`, and the Item's own lengths,
      // which its cells and rail parts read: the space after it, times `--timeline-has-next`, and
      // the horizontal start inset of its text and mark, times `--timeline-has-previous`. The
      // incoming connector paints at an opacity of `--timeline-has-previous`, and the outgoing one
      // at `--timeline-has-next`.
      "[--timeline-has-next:1] [--timeline-has-previous:1] timeline-first-item:[--timeline-has-previous:0] timeline-last-item:[--timeline-has-next:0]",
      "[--timeline-inset:0px] [--timeline-trail:calc(var(--timeline-space)*var(--timeline-has-next))] timeline-horizontal:[--timeline-inset:calc(var(--timeline-gap)*var(--timeline-has-previous))]",
      // The Item's head, the height of its Content's leading line: the Title's line, or a one-line
      // `lg` Badge's when its leading Badges row shows one. Its anchor, the height of the line its
      // mark centers on: the head, or the Title's line where a folded alternate list stacks the
      // Item's date above its body, since the date leads there. Its lead, the distance from its start
      // to its mark's center, is unrounded below the browser floor for `round()` and rounds up to a
      // whole pixel above it, so the mark's top is a whole number of pixels below the Item's start.
      "[--timeline-head:var(--timeline-line)] timeline-tall-badges:[--timeline-head:var(--timeline-badge-lg)]",
      "[--timeline-anchor:var(--timeline-head)] timeline-alternate:@max-[32rem]/timeline:timeline-dated:[--timeline-anchor:var(--timeline-line)]",
      "[--timeline-lead:max(calc(var(--timeline-anchor)/2),calc(var(--timeline-mark)/2+var(--timeline-gap)))]",
      "supports-[width:round(1px,1px)]:[--timeline-lead:round(up,max(calc(var(--timeline-anchor)/2),calc(var(--timeline-mark)/2+var(--timeline-gap))),1px)]",
      // Vertical with an opposite cell. The opposite track's maximum is a fixed 7rem, so a list that
      // sizes to its content counts 7rem for every Item, dated or not, as a plain `7rem` track did.
      // Its minimum is 1rem, the width of a full-width glyph at `text-base`, so a list held to its
      // min-content keeps a date column with every glyph inside it. The content track's minimum is
      // 5rem, or 75% of the Item less the mark and the two `gap-x-3` gaps, `2*--spacing(3)`, where
      // that is smaller. Below a 4rem row the 75% becomes the row less the opposite track's 1rem,
      // so the two minimums never add up past the row. Grid sizing grows the opposite track before
      // it gives the rest to the `1fr`, so the opposite cell takes what the body's minimum leaves,
      // from 1rem to 7rem: `min(7rem, max(1rem, 25%, row - mark - gaps - 5rem))`. At a 16px root a
      // list 320px wide or wider keeps 7rem. At a 32px root the body of a 320px Item keeps at least
      // 40% of it at every lane size, where a 7rem track left it 40px or less. In a list that sizes
      // to its content, the opposite cell is 2rem plus the widest body, up to 7rem: a body as wide
      // as "Delivered" keeps "12 March 2024" on one line, and one as short as "Paid" wraps it. A
      // 6rem minimum leaves that date 86px beside "Delivered", where it wraps at 82px, and a 4rem
      // one leaves an `lg` body 0.34 of a 375px Item at a 32px root, against 0.43 at 5rem. A parent
      // that holds the list below its content width shrinks the date column first: in a
      // `min-content` parent it is 1rem and "12 March 2024" takes 6 to 8 lines. In a 320px grid
      // whose two `auto` tracks hold the list and a wrapping paragraph, an `lg` list of "Paid" and
      // "Sent" is 159px wide, where a 7rem track kept it at 202px, and its date takes 4 lines. In
      // a 360px grid it is 179px wide, with the date on 3 lines.
      "timeline-opposite:grid timeline-opposite:grid-cols-[minmax(1rem,7rem)_var(--timeline-mark)_minmax(min(5rem,calc(min(75%,100%-1rem)-var(--timeline-mark)-2*--spacing(3))),1fr)] timeline-opposite:[grid-template-areas:'opposite_rail_content']",
      // Alternate, wide: the body and the opposite cell on either side of the rail, swapped on even
      // Items.
      "timeline-alternate:grid timeline-alternate:@min-[32rem]/timeline:grid-cols-[minmax(0,1fr)_var(--timeline-mark)_minmax(0,1fr)]",
      "timeline-alternate:@min-[32rem]/timeline:[grid-template-areas:'opposite_rail_content'] timeline-alternate:@min-[32rem]/timeline:timeline-even-item:[grid-template-areas:'content_rail_opposite']",
      // Alternate, folded: one side. An Item with an opposite cell stacks it above the body, with the
      // rail beside both; one without keeps a single row.
      "timeline-alternate:@max-[32rem]/timeline:grid-cols-[var(--timeline-mark)_minmax(0,1fr)] timeline-alternate:@max-[32rem]/timeline:[grid-template-areas:'rail_content']",
      "timeline-alternate:@max-[32rem]/timeline:timeline-dated:[grid-template-areas:'rail_opposite'_'rail_content']",
      // Horizontal: each Item spans the Root's named rows.
      "timeline-horizontal:row-span-full timeline-horizontal:grid timeline-horizontal:grid-cols-[minmax(0,1fr)] timeline-horizontal:grid-rows-subgrid timeline-horizontal:gap-x-0",
      "timeline-horizontal:supports-[not(grid-template-rows:subgrid)]:grid-rows-[[rail]_auto_[opposite]_auto_[content]_1fr]",
    ],
    opposite: [
      "min-w-0 [grid-area:opposite] timeline-horizontal-cell:max-w-64 timeline-horizontal-cell:[grid-area:opposite/1]",
      "text-end timeline-alternate-cell:@max-[32rem]/timeline:text-start timeline-even-cell:@min-[32rem]/timeline:text-start timeline-horizontal-cell:text-start",
      // Bare text takes the line here, and so does a direct Time, through a rule of zero specificity,
      // so a consumer's `leading-*` on the Time still wins.
      "leading-(--timeline-line) wrap-anywhere empty:hidden [:where(&>[data-timeline-part=time])]:leading-(--timeline-line)",
      "pbs-[calc(var(--timeline-lead)-var(--timeline-line)/2)] pbe-(--timeline-trail) timeline-alternate-cell:@max-[32rem]/timeline:pbe-0",
      "timeline-horizontal-cell:ps-(--timeline-inset) timeline-horizontal-cell:pe-(--timeline-trail) timeline-horizontal-cell:pbs-2 timeline-horizontal-cell:pbe-2",
    ],
    indicator: [
      // The length the lane draws along the rail: the lane, or the 8px dot of a childless Mark in
      // an Item without status. The incoming connector runs from the Item's start to the mark's
      // reach, half that length and the gap before the mark; an empty lane is hidden and reaches
      // nothing.
      "[--timeline-drawn:var(--timeline-mark)] timeline-dot:[--timeline-drawn:var(--timeline-dot)]",
      "[--timeline-reach:calc(var(--timeline-drawn)/2+var(--timeline-gap))] timeline-markless:[--timeline-reach:0px]",
      "flex w-(--timeline-mark) shrink-0 flex-col items-center timeline-placed:[grid-area:rail] timeline-horizontal-cell:[grid-area:rail/1]",
      "timeline-horizontal-cell:h-(--timeline-mark) timeline-horizontal-cell:w-auto timeline-horizontal-cell:flex-row",
    ],
    incoming: [
      "h-[calc(var(--timeline-lead)-var(--timeline-reach))] w-px shrink-0 mark-fill-border opacity-(--timeline-has-previous)",
      "timeline-horizontal-rail:h-px timeline-horizontal-rail:w-[max(0px,calc(var(--timeline-inset)-var(--timeline-reach)))]",
    ],
    outgoing:
      "w-px flex-1 mark-fill-border opacity-(--timeline-has-next) timeline-horizontal-rail:h-px timeline-horizontal-rail:w-auto",
    lane: [
      "mbs-(--timeline-gap) mbe-(--timeline-gap) flex h-(--timeline-drawn) w-(--timeline-mark) shrink-0 items-center justify-center empty:hidden",
      "timeline-horizontal-rail:ms-(--timeline-inset) timeline-horizontal-rail:me-(--timeline-gap) timeline-horizontal-rail:mbs-0 timeline-horizontal-rail:mbe-0 timeline-horizontal-rail:h-(--timeline-mark) timeline-horizontal-rail:w-(--timeline-drawn)",
    ],
    mark: [
      // The mark's size is the drawn length its Indicator sets, the lane or the dot; outside an
      // Indicator it falls back to the lane.
      "flex size-[var(--timeline-drawn,var(--timeline-mark))] flex-none items-center justify-center rounded-full",
      "timeline-complete:mark-fill-primary timeline-complete:text-primary-foreground",
      "timeline-current:border-(length:--timeline-halo) timeline-current:border-primary",
      "timeline-upcoming:border-(length:--timeline-halo) timeline-upcoming:border-muted-foreground",
      "timeline-error:mark-fill-error timeline-error:text-error-foreground",
    ],
    glyph: "hidden size-3/5 forced-colors:text-[Canvas]",
    halo: "hidden size-(--timeline-core) rounded-full mark-fill-primary",
    content: [
      "min-w-0 flex-1 wrap-anywhere timeline-placed:[grid-area:content] timeline-horizontal-cell:max-w-64 timeline-horizontal-cell:[grid-area:content/1]",
      // An even Item's body ends at the rail in a wide alternate list, so its text and its Badges row,
      // through a rule of zero specificity, line up at the end there.
      "text-start timeline-even-cell:@min-[32rem]/timeline:text-end timeline-even-cell:@min-[32rem]/timeline:[:where(&>[data-timeline-part=badges])]:justify-end",
      "pbs-[calc(var(--timeline-lead)-var(--timeline-head)/2)] pbe-(--timeline-trail)",
      // A Time or a Description that leads, with no shown part and no Badges row that shows a child
      // before it, takes the Title's line, so its first line centers on the mark. The rule has zero
      // specificity, so a consumer's `leading-*` on the part still wins, and it sets `--tw-leading`,
      // which the Time's `text-sm` reads for its line height.
      "timeline-leading-line:leading-(--timeline-line)",
      "timeline-alternate-cell:@max-[32rem]/timeline:[[data-timeline-part=opposite]:not(:empty,[hidden])~&]:pbs-0",
      "timeline-horizontal-cell:ps-(--timeline-inset) timeline-horizontal-cell:pe-(--timeline-trail) timeline-horizontal-cell:pbs-2 timeline-horizontal-cell:pbe-0",
    ],
    // Each Badge sits in a box at least `--timeline-badge-line` tall, so every flex line of the row is
    // that tall: the head in a leading row, so its first line centers on the mark; in a row after the
    // leading part, the Title's line, or a one-line `lg` Badge's height when the row shows one, so
    // its Badges center on one another. The boxes align to the line's start, so a Badge whose label
    // wraps grows its own box and leaves a shorter sibling's centered on the line. A row with no
    // child but `hidden` ones and `template`s, such as React's streamed shell leaves for a pending
    // Suspense boundary, shows nothing and takes no room.
    badges: [
      "mbe-1 flex flex-wrap items-start gap-1 [&:not(:has(>:not([hidden],template)))]:hidden",
      "[--timeline-badge-line:var(--timeline-head)] timeline-trailing-badges:[--timeline-badge-line:var(--timeline-line)]",
      "timeline-trailing-badges:has-[>[data-timeline-part=badge-line][data-size=lg]:not([hidden])]:[--timeline-badge-line:var(--timeline-badge-lg)]",
    ],
    // The Badge sits half the difference between the box's line and its own one-line height below
    // the box's top, so a one-line Badge centers on the line, and one whose label wraps grows the box
    // downward with its first line still centered on the line. A Badge's one-line height is its text
    // size's line, its block padding and its 1px border: 20px at `sm`, 22px at `default` and 30px at
    // `lg`.
    badgeLine: [
      "inline-flex min-h-(--timeline-badge-line) max-w-full min-w-0 items-start",
      "pbs-[max(0px,calc((var(--timeline-badge-line)-var(--timeline-badge))/2))]",
      "[--timeline-badge:calc(var(--text-xs)*var(--text-xs--line-height)+--spacing(1)+2px)] data-[size=lg]:[--timeline-badge:var(--timeline-badge-lg)] data-[size=sm]:[--timeline-badge:calc(var(--text-xs)*var(--text-xs--line-height)+4px)]",
    ],
    // The Title breaks anywhere, as the Content around it does, so a list in a flex row or a grid
    // track that sizes to its content shrinks below an unbroken word. Heading's own `break-word`
    // has zero specificity and gives way.
    title: "wrap-anywhere",
    time: "text-sm block text-foreground",
    description: "",
  },
  variants: {
    // The childless mark draws the status: the 8px dot without one, and at dot size the error's
    // rotated square. A mark with children is a lane-sized node in the status's colors, or a muted
    // fill without one; a glyph on a fill takes Canvas in forced-colors mode.
    kind: {
      default: {
        mark: [
          "timeline-unstated:mark-fill-foreground timeline-error:size-(--timeline-error-size) timeline-error:[rotate:var(--timeline-error-rotate)] timeline-error:rounded-(--timeline-error-radius)",
          // The glyph the status draws, a direct child the status classes show; `--timeline-glyph`
          // hides the check and the cross at dot size.
          "timeline-complete:[&>[data-glyph=check]]:[display:var(--timeline-glyph)] timeline-error:[&>[data-glyph=cross]]:[display:var(--timeline-glyph)] timeline-current:[&>[data-glyph=halo]]:block",
        ],
      },
      custom: {
        mark: [
          "timeline-unstated:mark-fill-muted timeline-unstated:text-foreground forced-colors:timeline-unstated:text-[Canvas] forced-colors:timeline-complete:text-[Canvas] forced-colors:timeline-error:text-[Canvas] [&>svg]:size-3/5",
          // A ringed mark's glyph takes the ring's color.
          "timeline-current:text-primary timeline-upcoming:text-muted-foreground",
        ],
      },
    },
    layout: {
      vertical: { root: "" },
      alternate: { root: "@container/timeline" },
      horizontal: {
        root: "grid auto-cols-[minmax(--spacing(40),1fr)] grid-flow-col grid-rows-[[rail]_auto_[content]_1fr] timeline-has-opposite:grid-rows-[[opposite]_auto_[rail]_auto_[content]_1fr]",
      },
    },
    spacing: {
      default: { root: "[--timeline-space:--spacing(8)]" },
      compact: { root: "[--timeline-space:--spacing(4)]" },
    },
    indicatorSize: {
      // At dot size the error square is 6px, about the dot over the square root of 2, and the
      // current mark's inner dot 2px, so both sit whole pixels inside the 8px dot.
      dot: {
        root: "[--timeline-core:2px] [--timeline-error-radius:0px] [--timeline-error-rotate:45deg] [--timeline-error-size:6px] [--timeline-glyph:none] [--timeline-halo:1px] [--timeline-lane:var(--timeline-dot)]",
      },
      md: { root: "[--timeline-lane:--spacing(6)]" },
      lg: { root: "[--timeline-lane:--spacing(8)]" },
    },
  },
  defaultVariants: {
    kind: "default",
    layout: "vertical",
    spacing: "default",
    indicatorSize: "dot",
  },
});
