import type { ReactElement } from "react";

import Link from "next/link";

import {
  ExampleGrid,
  RuleText,
  UsageExample,
  UsageHeading,
  UsagePage,
  usageMetadata,
  WhenToUse,
} from "../../../../../components/usage-page";
import {
  DataTableAnatomy,
  DataTableColumnsExample,
  DataTableEmptyExample,
  DataTableKnownTotal,
  DataTableLoadingExample,
  DataTableRowActionsExample,
  DataTableSelectedExample,
  DataTableSortingExample,
  DataTableUnknownTotal,
} from "./examples";

const SLUG = "data-table";

export const metadata = usageMetadata(SLUG);

export default function DataTableUsagePage(): ReactElement {
  return (
    <UsagePage slug={SLUG}>
      <UsageHeading slug={SLUG} id="when-to-use-it" />
      <WhenToUse
        useTitle="Use a data table"
        use={[
          "For records people scan, sort and page through, such as invoices, tickets or meter readings.",
          "When people pick rows, act on one row, or hide and widen columns.",
        ]}
        instead={[
          <>
            A short table nobody sorts or pages: a <Link href="/components/table">table</Link>. A data table
            is built on it.
          </>,
          <>
            Facts about one thing, each label beside its value: a{" "}
            <Link href="/components/description-list">description list</Link>.
          </>,
          <>
            Narrowing the rows: a <Link href="/components/data-table-filter">data table filter</Link>, placed
            above the data table.
          </>,
        ]}
      />

      <UsageHeading slug={SLUG} id="anatomy" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="anatomy-table"
          description="Sorted by amount, smallest first. The second row is selected and takes a muted fill.">
          <DataTableAnatomy />
        </UsageExample>
      </ExampleGrid>
      <ol>
        <li>
          <strong>Columns menu.</strong> Shows and hides columns. A column that must stay, such as the invoice
          number, is left out of it.
        </li>
        <li>
          <strong>Sortable header.</strong> A quiet button with the column name and an arrow for the
          direction.
        </li>
        <li>
          <strong>Resize handle.</strong> Sits at the end of a header cell. Drag it, or focus it and use the
          arrow keys.
        </li>
        <li>
          <strong>Selection.</strong> A checkbox per row, and one in the header for the rows on this page.
        </li>
        <li>
          <strong>Cells.</strong> Text, numbers, amounts and dates, formatted for the reader&apos;s language.
          Numbers line up in tabular figures.
        </li>
        <li>
          <strong>Row actions.</strong> A menu of what people can do with this one row.
        </li>
        <li>
          <strong>Pagination.</strong> Rows per page, which page you are on, and first, previous, next and
          last.
        </li>
      </ol>

      <UsageHeading slug={SLUG} id="sorting" />
      <p>People sort by pressing a column&apos;s header. The arrow shows the direction.</p>
      <ExampleGrid columns={1}>
        <UsageExample
          id="sorting-table"
          description="Customer and Amount sort. Invoice cannot, so it shows its plain name.">
          <DataTableSortingExample />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>A column that cannot sort shows its plain name, with no button.</li>
        <li>A long column name is cut short with an ellipsis rather than widening the column.</li>
        <li>
          The header tells screen readers whether the column is sorted ascending, descending or not at all.
        </li>
        <li>
          <RuleText level="should">
            Make a column sortable when people compare or look things up by it, such as amount or due date.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="hide-and-resize-columns" />
      <p>
        People hide columns from the Columns menu, and drag a column&apos;s edge to make it wider or narrower.
      </p>
      <ExampleGrid columns={1}>
        <UsageExample
          id="columns-table"
          description="Invoice stays out of the Columns menu and keeps its width. Customer and Amount can be hidden and resized.">
          <DataTableColumnsExample />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>The selection and actions columns have a fixed width. They cannot be hidden or resized.</li>
        <li>A column never gets narrower than its own minimum, and never narrower than 32 pixels.</li>
        <li>Double-click a handle to put the column back to its default width.</li>
        <li>
          Text wider than its column is cut short with an ellipsis. A table wider than its space scrolls
          sideways.
        </li>
        <li>
          <RuleText level="should">
            Keep the column that names the row, such as the invoice or ticket number, out of the Columns menu.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">Remember the widths people set when they come back to the table.</RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="pages" />
      <ExampleGrid columns={1}>
        <UsageExample id="pages-known" label="The total is known" description="The status reads Page 2 of 5.">
          <DataTableKnownTotal />
        </UsageExample>
        <UsageExample
          id="pages-unknown"
          label="The server only says whether more follow"
          description="The status reads Page 2, and Last stays unavailable.">
          <DataTableUnknownTotal />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          With a known total the status reads &ldquo;Page 2 of 5&rdquo;. When the server cannot count its
          rows, it reads &ldquo;Page 2&rdquo; and Last stays unavailable.
        </li>
        <li>Rows per page offers 10, 25, 50 and 100 unless you choose other sizes.</li>
        <li>A move that is not possible stays focusable but does nothing, so focus never drops.</li>
        <li>The header checkbox selects the rows on the current page only.</li>
        <li>
          <RuleText level="should" check="Checked in review.">
            Go back to the first page when people change the rows per page.
          </RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="states" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="state-loading"
          label="Loading"
          description="Placeholder rows show while the first rows load, as many as one page and at most ten. Screen readers hear that the table is busy.">
          <DataTableLoadingExample />
        </UsageExample>
        <UsageExample
          id="state-empty"
          label="Empty"
          description="One row across every column. It says “No results.” until you give it words of your own.">
          <DataTableEmptyExample label="Invoices this month" empty="No invoices this month." />
        </UsageExample>
        <UsageExample
          id="state-selected"
          label="Selected"
          description="A selected row takes a muted fill, and its checkbox is checked.">
          <DataTableSelectedExample />
        </UsageExample>
      </ExampleGrid>

      <UsageHeading slug={SLUG} id="open-a-row-act-on-a-row" />
      <ExampleGrid columns={1}>
        <UsageExample
          id="rows-actions"
          description="Each row's name is a link, and its actions menu holds Edit, Restock and Archive. Restock is unavailable for a product in stock, and Archive comes last.">
          <DataTableRowActionsExample />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>
          A whole row can open its record on click. Clicks on links, buttons, checkboxes and other controls in
          the row do their own thing, and selecting text does not open the row.
        </li>
        <li>
          <RuleText level="must" check="Checked in review.">
            Give keyboard users the same way in, such as a link on the name in the first cell. A row itself
            takes no focus.
          </RuleText>
        </li>
        <li>
          <RuleText
            level="must"
            check={
              <>
                Checked by TypeScript: <code>actionsColumn</code> requires <code>getRowName</code>.
              </>
            }>
            Each row&apos;s actions button has its own name, such as &ldquo;Actions for Wireless
            Headphones&rdquo;.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Show an action a row cannot take as unavailable rather than hiding it, so the menu keeps its
            shape.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">Put a destructive action last, after a separator.</RuleText>
        </li>
      </ul>

      <UsageHeading slug={SLUG} id="write-the-content" />
      <ExampleGrid>
        <UsageExample
          id="content-do"
          tone="do"
          description="The empty row says what is missing, in the words of the page.">
          <DataTableEmptyExample label="Invoices, a good empty row" empty="No invoices this month." />
        </UsageExample>
        <UsageExample
          id="content-dont"
          tone="dont"
          description="A generic message leaves people unsure whether something broke.">
          <DataTableEmptyExample label="Invoices, a vague empty row" empty="No data" />
        </UsageExample>
      </ExampleGrid>
      <ul>
        <li>Name columns with short nouns: Invoice, Customer, Due.</li>
        <li>Put the unit in the header, such as &ldquo;Price per kWh (øre)&rdquo;, not in every cell.</li>
        <li>Let the cells format numbers, amounts and dates. They follow the reader&apos;s language.</li>
      </ul>

      <UsageHeading slug={SLUG} id="accessibility" />
      <ul>
        <li>It is a real table, so screen readers read the column header with each cell.</li>
        <li>Sorting is announced from the header: ascending, descending or none.</li>
        <li>Every page change is announced.</li>
        <li>
          Each resize handle is named after its column, such as &ldquo;Resize Status column&rdquo;, and says
          its width in pixels.
        </li>
        <li>Every checkbox, actions button and resize handle has a name of its own.</li>
        <li>Its buttons and checkboxes keep the 24 by 24 pixel target at both densities.</li>
        <li>
          <RuleText
            level="must"
            check={
              <>
                Checked by TypeScript: <code>selectColumn</code> requires <code>getRowLabel</code>.
              </>
            }>
            Each row checkbox names its row, such as &ldquo;Select order 4711&rdquo;.
          </RuleText>
        </li>
        <li>
          <RuleText level="should">
            Give the table a name that says what it lists, such as &ldquo;Invoices&rdquo;.
          </RuleText>
        </li>
      </ul>
    </UsagePage>
  );
}
