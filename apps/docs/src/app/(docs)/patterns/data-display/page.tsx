import type { ReactElement } from "react";

import Link from "next/link";

import { DescriptionList } from "@elmeragroup/fuse/description-list";
import { Table } from "@elmeragroup/fuse/table";

import { pageMetadata } from "../../../../components/docs-page";
import { PatternDemo } from "../../../../components/patterns/pattern-demo";
import {
  AccessibilitySplit,
  Code,
  ComponentsUsed,
  DoDont,
  DoDontGrid,
  P,
  Part,
  PatternHeading,
  PatternPage,
  PatternTable,
  Related,
  Steps,
} from "../../../../components/patterns/pattern-kit";
import { DataDisplayAnatomy } from "./demos/data-display-anatomy";

const HREF = "/patterns/data-display";
const SLUG = "data-display";

export const metadata = pageMetadata(HREF);

/** One record's fields, as a Do and Don't pair poses them. */
const RECORD = [
  ["Customer", "Kari Nordmann"],
  ["Address", "Storgata 1"],
  ["Agreement", "Spot price"],
] as const;

export default function DataDisplayPatternPage(): ReactElement {
  return (
    <PatternPage href={HREF} source={`patterns/${SLUG}/page.tsx`}>
      <PatternHeading href={HREF} id="when-to-use" />
      <P>
        Show records so people can scan, compare and act on them. Pick the lightest component that does the
        job, and plan for a narrow screen.
      </P>
      <PatternTable
        labelledBy="when-to-use"
        columns={[
          { label: "What you show", width: "w-[22%]" },
          { label: "Use", width: "w-[22%]" },
          { label: "For" },
        ]}
        rows={[
          [
            "One record",
            <Link key="link" href="/components/description-list">
              DescriptionList
            </Link>,
            "The fields of one customer, meter or agreement, as label and value pairs.",
          ],
          [
            "A few rows",
            <Link key="link" href="/components/table">
              Table
            </Link>,
            "A short, fixed set of rows that nobody needs to sort, page or select, such as a month's consumption.",
          ],
          [
            "Many rows",
            <Link key="link" href="/components/data-table">
              DataTable
            </Link>,
            "Rows to sort, page, select or hide columns from. It is built on TanStack Table.",
          ],
        ]}
      />

      <PatternDemo href={HREF} slug={SLUG} id="anatomy" file="data-display-anatomy.tsx">
        <DataDisplayAnatomy />
      </PatternDemo>
      <P>
        Search for a customer, sort by a column header, or search for something that matches nothing to see
        the empty state. The parts:
      </P>
      <Steps
        items={[
          <>
            <Part>Toolbar.</Part> Search and filters above the table. Your app builds it, from{" "}
            <Link href="/components/search-field">SearchField</Link> and, for filters on columns,{" "}
            <Link href="/components/data-table-filter">DataTableFilter</Link>.
          </>,
          <>
            <Part>Sort button.</Part> <Code>header.SortButton</Code> in a column header. The header cell
            carries <Code>aria-sort</Code>.
          </>,
          <>
            <Part>Status.</Part> A <Link href="/components/badge">Badge</Link> whose word says the status, so
            colour is never the only signal.
          </>,
          <>
            <Part>Amounts.</Part> <Code>cell.CurrencyCell</Code> formats for the locale with tabular figures.
            Right-align the cell and its header, so the digits line up.
          </>,
          <>
            <Part>Row actions.</Part> <Code>actionsColumn</Code> puts a menu in each row, named after the row
            through <Code>getRowName</Code>.
          </>,
          <>
            <Part>Pagination.</Part> <Code>table.Pagination</Code> reads “Page N of M” and offers the page
            sizes you pass.
          </>,
          <>
            <Part>Empty state.</Part> Content&apos;s <Code>empty</Code> replaces the “No results.” row, here
            with an <Link href="/patterns/empty-and-error-states">Empty</Link> and a way back.
          </>,
        ]}
      />
      <P>
        For selection and column visibility, add <Code>selectColumn</Code>, which draws a checkbox in each
        row, and <Code>table.ColumnToggle</Code>, which hides and shows columns.
      </P>

      <PatternHeading href={HREF} id="behaviour" />
      <P>
        Fuse draws the markup, the sort buttons, pagination, the column menu, selection and the default cells.
        Your app chooses the TanStack features, holds the state and fetches the data.
      </P>
      <PatternTable
        labelledBy="behaviour"
        columns={[
          { label: "Moment", width: "w-[22%]" },
          { label: "What happens" },
          { label: "Owner", width: "w-[14%]" },
        ]}
        rows={[
          [
            "The server pages the rows",
            <>
              Pass <Code>total</Code> to <Code>table.Pagination</Code>. A known <Code>pageCount</Code> reads
              “Page N of M”. An unknown total with <Code>hasMore</Code>, for a cursor API, reads “Page N” and
              keeps Last disabled.
            </>,
            "Fuse and your app",
          ],
          [
            "A row is clicked",
            <>
              <Code>table.Row</Code>&apos;s <Code>onPress</Code> ignores clicks on links, buttons, inputs and
              open menus in the row. Give keyboard users the same action as a link or button in the row.
            </>,
            "Fuse and your app",
          ],
          [
            "The data changes identity",
            <>
              TanStack resets the page index, so keep <Code>data</Code> stable between renders: at module
              level, or memoized on what filters it.
            </>,
            "Your app",
          ],
          [
            "Rendered on the server",
            <>
              Pass <Code>timeZone</Code> to date cells, or to <Code>LocaleProvider</Code>. Without one, the
              server and the browser each use their own zone, and the text can differ.
            </>,
            "Your app",
          ],
          [
            "A narrow screen",
            "The table scrolls sideways inside its own box, and the page size, page status and page buttons wrap onto more lines.",
            "Fuse",
          ],
          [
            "Nothing matches",
            <>
              The table shows one row with <Code>empty</Code>, or “No results.”. Say why, and offer a way
              back. See <Link href="/patterns/empty-and-error-states">Empty and error states</Link>.
            </>,
            "Fuse and your app",
          ],
        ]}
      />

      <PatternHeading href={HREF} id="do-and-dont" />
      <DoDontGrid>
        <DoDont
          verdict="do"
          preview={
            <div className="text-sm flex flex-col items-end tabular-nums">
              <span>NOK 1,787.00</span>
              <span>NOK 412.00</span>
              <span>NOK 737.00</span>
            </div>
          }>
          Right-align amounts in one format with tabular figures, so the digits line up.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <div className="text-sm flex flex-col items-start">
              <span>1787 kr</span>
              <span>NOK 412</span>
              <span>737,0</span>
            </div>
          }>
          Left-align amounts, or mix formats in one column.
        </DoDont>
        <DoDont
          verdict="do"
          preview={
            <span className="text-sm">
              <span className="underline">Invoice 1042</span>
              <span className="text-muted-foreground"> · Oct 20, 2026 · NOK 412.00</span>
            </span>
          }>
          Put a link or button in the row, so a row click has a keyboard twin.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <span className="text-sm">
              <span>Invoice 1042</span>
              <span className="text-muted-foreground"> · Oct 20, 2026 · NOK 412.00</span>
            </span>
          }>
          Make the row click the only way to open the record.
        </DoDont>
        <DoDont
          verdict="do"
          preview={
            <DescriptionList.Root className="w-full">
              <DescriptionList.Content>
                {RECORD.map(([term, details]) => (
                  <DescriptionList.Item key={term}>
                    <DescriptionList.Term>{term}</DescriptionList.Term>
                    <DescriptionList.Details>{details}</DescriptionList.Details>
                  </DescriptionList.Item>
                ))}
              </DescriptionList.Content>
            </DescriptionList.Root>
          }>
          Use a DescriptionList for the fields of one record.
        </DoDont>
        <DoDont
          verdict="dont"
          preview={
            <Table.Root className="w-full">
              <Table.Header>
                <Table.Row>
                  {RECORD.map(([term]) => (
                    <Table.Head key={term}>{term}</Table.Head>
                  ))}
                </Table.Row>
              </Table.Header>
              <Table.Body>
                <Table.Row>
                  {RECORD.map(([term, details]) => (
                    <Table.Cell key={term}>{details}</Table.Cell>
                  ))}
                </Table.Row>
              </Table.Body>
            </Table.Root>
          }>
          Lay out one record as a table with a single row.
        </DoDont>
      </DoDontGrid>

      <PatternHeading href={HREF} id="accessibility" />
      <AccessibilitySplit
        fuse={[
          <>
            <Code>aria-sort</Code> on the header of the sorted column.
          </>,
          "Row action triggers named after their row, such as “Actions for invoice 1042”.",
          "An “Actions” column header for assistive technology, with no visible text.",
          <>
            <Code>aria-busy</Code> on a loading table, and the page status in a live region.
          </>,
        ]}
        app={[
          <>
            Names the table with <Code>aria-label</Code> on <Code>table.Content</Code>, or a caption.
          </>,
          "Gives every row click a link or button twin.",
          "Labels the search field, and announces the result count after filtering.",
        ]}
      />

      <PatternHeading href={HREF} id="components-used" />
      <ComponentsUsed
        rows={[
          {
            names: [
              "DataTable",
              "DataTableFilter",
              "Table",
              "DescriptionList",
              "Pagination",
              "SearchField",
              "Badge",
              "DropdownMenu",
              "Empty",
            ],
          },
        ]}
      />

      <PatternHeading href={HREF} id="related" />
      <Related
        links={[
          {
            eyebrow: "Pattern",
            title: "Empty and error states",
            description: "For no rows or a failed load",
            href: "/patterns/empty-and-error-states",
          },
          {
            eyebrow: "Pattern",
            title: "Loading",
            description: "For skeleton rows while the data arrives",
            href: "/patterns/loading",
          },
          {
            eyebrow: "Pattern",
            title: "Destructive actions",
            description: "For removing a row",
            href: "/patterns/destructive-actions",
          },
          {
            eyebrow: "Block",
            title: "App shell",
            description:
              "These tables in a whole app, with a filter bar, selection and a Sheet for each invoice",
            href: "/blocks/app-shell",
          },
        ]}
      />
    </PatternPage>
  );
}
