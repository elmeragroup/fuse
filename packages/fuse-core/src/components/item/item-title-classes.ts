/**
 * The `Item.Title` class string. `Alert.Title` shares it, so the alert heading keeps the same weight
 * and layout while staying an `h*`. `Alert.Title` swaps the fixed `text-sm` for the density's
 * `--label-text`, and sizes its own media line to match. Titles wrap and do not clamp, because
 * `Alert.Title` and a selection row's title must show every line.
 * A title of text alone lays out as a block, at most its column's width, so the `wrap-break-word`
 * it inherits from the row root, `itemRootClass`, breaks a word wider than the column. A block
 * `::before` on such a title sits above its text. A title with an element child, such as a Badge
 * or a link, lays out as a flex row at its content's width, as before, with no cap, because a cap
 * would shrink a leading icon to nothing. Its text beside the child is an anonymous flex item that
 * no class reaches, so a word wider than the column runs past a narrow row there. The `flex` and
 * the cap sit in `:where()`, so a consumer's display or `max-w-*` class wins, and
 * `SelectionItem.Title` draws its own `grid` over this string.
 * `Alert.Title` renders an `h1` to `h6`, so the string resets block margins that a host without
 * Tailwind's preflight would otherwise keep. `Item.Media` sizes itself to one line of this type,
 * `text-sm` at `leading-snug`, beside a description. Change both together.
 * It is package-private and not on the `@elmeragroup/fuse/item` facade.
 */
import { cn } from "@elmeragroup/fuse-core/styles/cn";

export const ITEM_TITLE_CLASSES = cn(
  "text-sm leading-snug font-medium m-0 w-fit items-center gap-2 underline-offset-4 [:where(&:has(>*))]:flex [:where(&:not(:has(>*)))]:max-w-full"
);
