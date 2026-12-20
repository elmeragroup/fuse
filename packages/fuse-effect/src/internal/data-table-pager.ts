/**
 * DataTable's `pagination` part: the rows-per-page Field and Select, the page status and the four
 * page buttons. Each pager has its own `key`, which names its Field and owns its rows-per-page list,
 * so a table can draw one above its rows and one below.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";

import { formatNumberCell } from "@elmeragroup/fuse-core/components/data-table/data-table-format";
import { dataTableVariants } from "@elmeragroup/fuse-core/components/data-table/data-table-variants";
import { fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";
import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { Button } from "../button";
import type { PaginationOptions } from "../data-table";
import { Field } from "../field";
import { CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight } from "../icons";
import { Select } from "../select";
import { isPageSize, moveTarget } from "./data-table-pages";
import type { PageMoveTo, ShownPage } from "./data-table-pages";
import { styled } from "./styled";
import type { TagBuilder } from "./styled";

const slots = dataTableVariants();

/** The label part's look, a Field label's, as React Fuse's `Field.Label` draws it. */
const fieldLabelClass = fieldVariants().label();

/** The rows-per-page choices when `pageSizes` names none. */
const DEFAULT_PAGE_SIZES: ReadonlyArray<number> = [10, 25, 50, 100];

/** The pager's `key` when the consumer names none. */
export const DEFAULT_PAGER = "pagination";

/**
 * What the pager draws from.
 *
 * @template Msg - The message the view sends.
 */
export type PagerInput<Msg> = {
  readonly page: ShownPage;
  readonly pageSize: number;
  /** The `key` of the pager whose rows-per-page list is open, or `null`. */
  readonly pageSizeOpen: string | null;
  readonly locale: SupportedLocale;
  readonly strings: LocalizedStringFormatter;
  readonly moved: (to: PageMoveTo) => Msg;
  readonly pageSizeChanged: (size: number) => Msg;
  readonly pageSizeOpenChanged: (pager: string, open: boolean) => Msg;
};

/**
 * The `pagination` part.
 *
 * @template Msg - The message the view sends.
 * @template R - The bar element's requirements.
 * @param h - The view helper.
 * @param input - The page status, the page size, the strings and the messages.
 * @param options - The consumer's bar element, key, page sizes and labels.
 * @returns The bar.
 */
export const drawPager = <Msg, R>(
  h: Html.H<Msg>,
  input: PagerInput<Msg>,
  {
    element,
    key = DEFAULT_PAGER,
    pageSizes = DEFAULT_PAGE_SIZES,
    rowsPerPageLabel,
    formatStatus,
    firstPageLabel,
    previousPageLabel,
    nextPageLabel,
    lastPageLabel,
  }: PaginationOptions<Msg, R>
): TagBuilder<Msg, R, "div"> => {
  const { page, pageSize, locale, strings } = input;
  const { status } = page;
  const sizes = [...new Set([...pageSizes.filter(isPageSize), pageSize])].toSorted(
    (left, right) => left - right
  );
  const formatNumber = (value: number) => formatNumberCell(locale, value, {});
  const statusText =
    formatStatus?.(status) ??
    (status.kind === "known"
      ? strings.format("pageOf", {
          page: formatNumber(status.page),
          pageCount: formatNumber(status.pageCount),
        })
      : strings.format("page", { page: formatNumber(status.page) }));
  const moves = [
    { to: "first", label: firstPageLabel ?? strings.format("goToFirstPage"), icon: CaretDoubleLeft },
    { to: "previous", label: previousPageLabel ?? strings.format("goToPreviousPage"), icon: CaretLeft },
    { to: "next", label: nextPageLabel ?? strings.format("goToNextPage"), icon: CaretRight },
    { to: "last", label: lastPageLabel ?? strings.format("goToLastPage"), icon: CaretDoubleRight },
  ] as const;
  return styled(element ?? h.div, slots.pagination(), { "data-slot": "data-table-pagination" }).children(
    Field(h, {
      key: `${key}:page-size`,
      orientation: "horizontal",
      props: {},
      view: (field) =>
        Select(h, {
          key: "page-size-select",
          props: {
            open: input.pageSizeOpen === key,
            value: String(pageSize),
            items: sizes.map((size) => ({ value: String(size), label: String(size) })),
            // Select reads the provider's locale, so the table's own names the hidden dismiss button.
            dismissLabel: new LocalizedStringFormatter(locale, overlayCloseStrings).format("close"),
          },
          onEmit: {
            RequestedOpen: () => input.pageSizeOpenChanged(key, true),
            RequestedClose: () => input.pageSizeOpenChanged(key, false),
            // The select holds each size as its text, which this parses back at its seam.
            Picked: ({ value }) => {
              const size = Predicate.isString(value) ? Number(value) : Number.NaN;
              return isPageSize(size) ? input.pageSizeChanged(size) : undefined;
            },
            Settled: () => undefined,
          },
          view: (select) =>
            field.root(field.focusWithin(h.div).class(slots.pageSize())).children(
              styled(select.label(h.div), fieldLabelClass, {
                "data-slot": "field-label",
                "data-field-heading": "",
              }).children(rowsPerPageLabel ?? strings.format("rowsPerPage")),
              select
                .triggerWithCaret(field.member(h.button), { size: "sm" })
                .children(select.value(h.span.class(slots.cellNumber())).children(formatNumber(pageSize))),
              select.content(
                {},
                sizes.map((size) => {
                  const value = String(size);
                  return select.itemRow(
                    { element: h.div.key(value).class(slots.cellNumber()), value },
                    formatNumber(size)
                  );
                })
              )
            ),
        }),
    }),
    h.span
      .attrs({ "data-slot": "data-table-page-status", role: "status" })
      .class(slots.pageStatus())
      .children(statusText),
    h.div
      .attr("data-slot", "data-table-page-controls")
      .class(slots.pageControls())
      .children(
        moves.map(({ to, label, icon }) => {
          const open = moveTarget(page, to) !== undefined;
          return Button(h, {
            variant: "outline",
            size: "icon-sm",
            props: { disabled: !open, focusableWhenDisabled: true },
            onPress: open ? input.moved(to) : undefined,
          })
            .key(to)
            .attr("aria-label", label)
            .children(icon(h));
        })
      )
  );
};
