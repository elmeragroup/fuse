import type { ReactElement } from "react";

import Link from "next/link";

import { DemoFrame } from "../../../../components/demo-frame";
import { DocsPage, pageMetadata } from "../../../../components/docs-page";
import { DocsTable } from "../../../../components/docs-table";
import { DataDisplayAnatomy } from "./demos/data-display-anatomy";

const HREF = "/patterns/data-display";

/** The id of the `when-to-use` heading, which names the table under it. */
const WHEN_TO_USE_ID = "when-to-use";
/** The id of the `behaviour` heading, which names the table under it. */
const BEHAVIOUR_ID = "behaviour";
/** The id of the `do-and-dont` heading, which names the table under it. */
const DO_AND_DONT_ID = "do-and-dont";

export const metadata = pageMetadata(HREF);

export default function DataDisplayPatternPage(): ReactElement {
  return (
    <DocsPage href={HREF}>
      <h2 id={WHEN_TO_USE_ID}>When to use</h2>
      <p>
        Show records so people can scan, compare and act on them. Pick the lightest component that does the
        job, and plan for a narrow screen.
      </p>
      <DocsTable.Wrap aria-labelledby={WHEN_TO_USE_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">What you show</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Use</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">For</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>One record</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/description-list">DescriptionList</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The fields of one customer, meter or agreement, as label and value pairs.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A few rows</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/table">Table</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                A short, fixed set of rows that nobody needs to sort, page or select, such as a month&apos;s
                consumption.
              </DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Many rows</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <Link href="/components/data-table">DataTable</Link>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Rows to sort, page, select or hide columns from. It is built on TanStack Table.
              </DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <DemoFrame
        section="patterns"
        slug="data-display"
        id="anatomy"
        title="Anatomy"
        file="data-display-anatomy.tsx">
        <DataDisplayAnatomy />
      </DemoFrame>
      <p>
        Search for a customer, sort by a column header, or search for something that matches nothing to see
        the empty state. The parts:
      </p>
      <ol>
        <li>
          <strong>Toolbar.</strong> Search and filters above the table. Your app builds it, from{" "}
          <Link href="/components/search-field">SearchField</Link> and, for filters on columns,{" "}
          <Link href="/components/data-table-filter">DataTableFilter</Link>.
        </li>
        <li>
          <strong>Sort button.</strong> <code>header.SortButton</code> in a column header. The header cell
          carries <code>aria-sort</code>.
        </li>
        <li>
          <strong>Status.</strong> A <Link href="/components/badge">Badge</Link> whose word says the status,
          so colour is never the only signal.
        </li>
        <li>
          <strong>Amounts.</strong> <code>cell.CurrencyCell</code> formats for the locale with tabular
          figures. Right-align the cell and its header, so the digits line up.
        </li>
        <li>
          <strong>Row actions.</strong> <code>actionsColumn</code> puts a menu in each row, named after the
          row through <code>getRowName</code>.
        </li>
        <li>
          <strong>Pagination.</strong> <code>table.Pagination</code> reads &ldquo;Page N of M&rdquo; and
          offers the page sizes you pass.
        </li>
        <li>
          <strong>Empty state.</strong> Content&apos;s <code>empty</code> replaces the &ldquo;No
          results.&rdquo; row, here with an <Link href="/components/empty">Empty</Link> and a way back.
        </li>
      </ol>
      <p>
        For selection and column visibility, add <code>selectColumn</code>, which draws a checkbox in each
        row, and <code>table.ColumnToggle</code>, which hides and shows columns.
      </p>

      <h2 id={BEHAVIOUR_ID}>Behaviour</h2>
      <p>
        Fuse draws the markup, the sort buttons, pagination, the column menu, selection and the default cells.
        Your app chooses the TanStack features, holds the state and fetches the data.
      </p>
      <DocsTable.Wrap aria-labelledby={BEHAVIOUR_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Moment</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">What happens</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Owner</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>The server pages the rows</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Pass <code>total</code> to <code>table.Pagination</code>. A known <code>pageCount</code> reads
                &ldquo;Page N of M&rdquo;. An unknown total with <code>hasMore</code>, for a cursor API, reads
                &ldquo;Page N&rdquo; and keeps Last disabled.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A row is clicked</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                <code>table.Row</code>&apos;s <code>onPress</code> ignores clicks on links, buttons, inputs
                and open menus in the row. Give keyboard users the same action as a link or button in the row.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>The data changes identity</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                TanStack resets the page index, so keep <code>data</code> stable between renders: at module
                level, or memoized on what filters it.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Rendered on the server</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                Pass <code>timeZone</code> to date cells, or to <code>LocaleProvider</code>. Without one, the
                server and the browser each use their own zone, and the text can differ.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Your app</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>A narrow screen</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The table scrolls sideways inside its own box, and the page size, page status and page buttons
                wrap onto more lines.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Nothing matches</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                The table shows one row with <code>empty</code>, or &ldquo;No results.&rdquo;. Say why, and
                offer a way back. See{" "}
                <Link href="/patterns/empty-and-error-states">Empty and error states</Link>.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Fuse and your app</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id={DO_AND_DONT_ID}>Do and don&apos;t</h2>
      <DocsTable.Wrap aria-labelledby={DO_AND_DONT_ID}>
        <DocsTable.Root>
          <thead>
            <tr>
              <DocsTable.HeaderCell scope="col">Do</DocsTable.HeaderCell>
              <DocsTable.HeaderCell scope="col">Don&apos;t</DocsTable.HeaderCell>
            </tr>
          </thead>
          <tbody>
            <tr>
              <DocsTable.BodyCell>
                Right-align amounts in one format with tabular figures, so the digits line up.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Left-align amounts, or mix formats in one column.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>
                Put a link or button in the row, so a row click has a keyboard twin.
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>Make the row click the only way to open the record.</DocsTable.BodyCell>
            </tr>
            <tr>
              <DocsTable.BodyCell>Use a DescriptionList for the fields of one record.</DocsTable.BodyCell>
              <DocsTable.BodyCell>Lay out one record as a table with a single row.</DocsTable.BodyCell>
            </tr>
          </tbody>
        </DocsTable.Root>
      </DocsTable.Wrap>

      <h2 id="accessibility">Accessibility</h2>
      <p>Fuse handles:</p>
      <ul>
        <li>
          <code>aria-sort</code> on the header of the sorted column.
        </li>
        <li>Row action triggers named after their row, such as &ldquo;Actions for invoice 1042&rdquo;.</li>
        <li>An &ldquo;Actions&rdquo; column header for assistive technology, with no visible text.</li>
        <li>
          <code>aria-busy</code> on a loading table, and the page status in a live region.
        </li>
      </ul>
      <p>Your app:</p>
      <ul>
        <li>
          Names the table with <code>aria-label</code> on <code>table.Content</code>, or a caption.
        </li>
        <li>Gives every row click a link or button twin.</li>
        <li>Labels the search field, and announces the result count after filtering.</li>
      </ul>

      <h2 id="components-used">Components used</h2>
      <ul>
        <li>
          <Link href="/components/data-table">DataTable</Link> and{" "}
          <Link href="/components/data-table-filter">DataTableFilter</Link>
        </li>
        <li>
          <Link href="/components/table">Table</Link> and{" "}
          <Link href="/components/description-list">DescriptionList</Link>
        </li>
        <li>
          <Link href="/components/pagination">Pagination</Link> and{" "}
          <Link href="/components/search-field">SearchField</Link>
        </li>
        <li>
          <Link href="/components/badge">Badge</Link>,{" "}
          <Link href="/components/dropdown-menu">DropdownMenu</Link> and{" "}
          <Link href="/components/empty">Empty</Link>
        </li>
      </ul>

      <h2 id="related">Related</h2>
      <ul>
        <li>
          <Link href="/patterns/empty-and-error-states">Empty and error states</Link>, for no rows or a failed
          load.
        </li>
        <li>
          <Link href="/patterns/loading">Loading</Link>, for skeleton rows while the data arrives.
        </li>
        <li>
          <Link href="/patterns/destructive-actions">Destructive actions</Link>, for removing a row.
        </li>
        <li>
          <Link href="/blocks/app-shell">The app-shell block</Link> shows these tables in a whole app, with a
          filter bar, selection and a Sheet for each invoice.
        </li>
      </ul>
    </DocsPage>
  );
}
