import { Fragment } from "react";
import type { ReactElement } from "react";

import Link from "next/link";

import * as Icons from "@elmeragroup/fuse/icons";
import type { ElmeraIconProps } from "@elmeragroup/fuse/icons";

import { blockRouteTable } from "../app/(docs)/blocks/app-shell/block-files";
import { APP_SHELL_ROUTES } from "../generated/app-shell-routes";
import { DENSITY_CATALOG } from "../generated/density-catalog";
import { GUIDANCE_OUTLINES } from "../generated/guidance-outlines";
import { THEME_CATALOG } from "../generated/theme-catalog";
import { OTHER_ROLE_TOKENS } from "../generated/token-reference";
import { DATA_ENDPOINTS } from "../lib/data-endpoints";
import { INSTALL_COMMAND } from "../lib/docs-model";
import { patternsInOrder } from "../lib/guidance";
import type { BrandColumn, BrandRow, CuratedIconName, ProseTable } from "../lib/page-data";
import {
  BRAND_COLUMNS,
  BRAND_SITE_FONTS_TABLE,
  RESPONSIBILITY_SPLIT_TABLE,
  SUPPORTED_LOCALES_TABLE,
  brandRows,
  curatedIconNames,
  legalThemeSlugs,
  typeScaleRows,
} from "../lib/page-data";
import { tv } from "../lib/tv";
import { DocsPlainCodeBlock } from "./docs-code-block";
import { DocsTable } from "./docs-table";

/**
 * The elements an authored prose page renders from library data. The generation pass prints each
 * one in the page's markdown endpoint from the same data (`scripts/lib/page-data-markdown.ts`),
 * keyed by the element's name, and fails on an element it has no entry for.
 */

const pageData = tv({
  slots: {
    mono: "text-xs font-mono",
    rosterRoot: "not-prose flex w-full flex-col gap-6",
    rosterLabel: "text-xs font-mono text-muted-foreground",
    rosterGrid: "flex flex-wrap gap-3 text-foreground",
    brandSiteFonts: "@container",
    entries: "not-prose text-sm mb-[1.2rem]",
    entry: "border-b border-border py-3",
    entryName: "font-medium",
    entryFields: "mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1",
    entryLabel: "text-xs font-medium leading-5 text-muted-foreground",
    // A site address has no spaces, so under a large minimum font size it breaks inside rather than
    // widen the page. At the default size every value fits its line.
    entryValue: "wrap-anywhere",
  },
});

const {
  mono,
  rosterRoot,
  rosterLabel,
  rosterGrid,
  brandSiteFonts,
  entries,
  entry,
  entryName,
  entryFields,
  entryLabel,
  entryValue,
} = pageData();

type TableProps = {
  /** The id of the heading the table sits under, which names its scroller and any stacked view of it. */
  readonly labelledBy: string;
};

/** One cell of the brands table: a code cell as code, and a list cell in the monospace face. */
function BrandCell({ column, row }: { readonly column: BrandColumn; readonly row: BrandRow }): ReactElement {
  const text = column.cell(row);
  switch (column.kind) {
    case "code":
      return (
        <DocsTable.BodyCell>
          <code>{text}</code>
        </DocsTable.BodyCell>
      );
    case "list":
      return <DocsTable.BodyCell className={mono()}>{text}</DocsTable.BodyCell>;
    case "text":
      return <DocsTable.BodyCell>{text}</DocsTable.BodyCell>;
  }
}

/** Each brand's code, display name and segments, in `BRAND_COLUMNS`. */
export function BrandTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            {BRAND_COLUMNS.map((column) => (
              <DocsTable.HeaderCell key={column.header} scope="col">
                {column.header}
              </DocsTable.HeaderCell>
            ))}
          </tr>
        </thead>
        <tbody>
          {brandRows().map((row) => (
            <tr key={row.code}>
              {BRAND_COLUMNS.map((column) => (
                <BrandCell key={column.header} column={column} row={row} />
              ))}
            </tr>
          ))}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/** How many legal themes there are, as text. */
export function LegalThemeCount(): string {
  return String(legalThemeSlugs().length);
}

/** The slug of every legal theme, one per list item. */
export function ThemeSlugList(): ReactElement {
  return (
    <ul className={mono()}>
      {legalThemeSlugs().map((slug) => (
        <li key={slug}>{slug}</li>
      ))}
    </ul>
  );
}

/** The command that installs the package. */
export function InstallCommand(): ReactElement {
  return <DocsPlainCodeBlock text={INSTALL_COMMAND} />;
}

/** A code span or a link to a site page, as a `ProseTable` cell writes them. */
const CELL_MARKUP = /(`[^`]*`|\[[^\]]+\]\(\/[^)\s]*\))/u;

/** A link's text and its site path, as `[text](/path)` writes them. */
const CELL_LINK = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/u;

/** One piece of a table cell: a code span, a link to a site page, or plain text. */
function CellPart({ part }: { readonly part: string }): ReactElement | string {
  if (part.startsWith("`")) {
    return <code>{part.slice(1, -1)}</code>;
  }
  const [, text, href] = CELL_LINK.exec(part) ?? [];
  if (text === undefined || href === undefined) {
    return part;
  }
  return <Link href={href}>{text}</Link>;
}

/** A table cell's text, with each span between backticks as code and each `[text](/path)` as a link. */
function CellText({ text }: { readonly text: string }): ReactElement {
  // Splitting on a capturing pattern puts the code spans and links at the odd indexes.
  return (
    <>
      {text
        .split(CELL_MARKUP)
        .map((part, index) => (index % 2 === 1 ? <CellPart key={index} part={part} /> : part))}
    </>
  );
}

/** A fixed table, its headers and its rows, as `ProseTable` gives them. */
function ProseTableView({
  table,
  labelledBy,
  bodyCellClassName,
  wrapClassName,
}: {
  readonly table: ProseTable;
  readonly bodyCellClassName?: string;
  readonly wrapClassName?: string;
} & TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy} className={wrapClassName}>
      <DocsTable.Root>
        <thead>
          <tr>
            {table.headers.map((header) => (
              <DocsTable.HeaderCell key={header} scope="col">
                {header}
              </DocsTable.HeaderCell>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.join("|")}>
              {row.map((cell, index) => (
                <DocsTable.BodyCell key={table.headers[index]} className={bodyCellClassName}>
                  <CellText text={cell} />
                </DocsTable.BodyCell>
              ))}
            </tr>
          ))}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/** Each supported locale and the language it writes. */
export function LocaleTable({ labelledBy }: TableProps): ReactElement {
  return <ProseTableView table={SUPPORTED_LOCALES_TABLE} labelledBy={labelledBy} />;
}

/** What the library owns for accessibility, and what the app owns. */
export function ResponsibilitySplitTable({ labelledBy }: TableProps): ReactElement {
  return <ProseTableView table={RESPONSIBILITY_SPLIT_TABLE} labelledBy={labelledBy} />;
}

/**
 * A `ProseTable` as one entry per row: the first cell names the entry, and each other cell follows
 * its column header in a description list.
 */
function ProseTableEntries({
  table,
  labelledBy,
  className,
}: { readonly table: ProseTable; readonly className: string } & TableProps): ReactElement {
  const [, ...labels] = table.headers;
  return (
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- WebKit drops the list role from a `ul` without markers
    <ul role="list" aria-labelledby={labelledBy} className={entries({ className })}>
      {table.rows.map((row) => {
        const [name = "", ...values] = row;
        return (
          <li key={row.join("|")} className={entry()}>
            <p className={entryName()}>
              <CellText text={name} />
            </p>
            <dl className={entryFields()}>
              {labels.map((label, index) => (
                <Fragment key={label}>
                  <dt className={entryLabel()}>{label}</dt>
                  <dd className={entryValue()}>
                    <CellText text={values[index] ?? ""} />
                  </dd>
                </Fragment>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

/** The body and heading fonts each brand site draws, and their licences. */
export function BrandSiteFontTable({ labelledBy }: TableProps): ReactElement {
  // The five columns of words and site addresses need about 580px at their narrowest. In a narrower
  // column, on a phone or beside the open sidebar, the table renders one entry per brand instead
  // (#1236). The switch reads the column's width, not the window's, and `display: none` keeps the
  // hidden copy out of the accessibility tree.
  return (
    <div className={brandSiteFonts()}>
      <ProseTableView
        table={BRAND_SITE_FONTS_TABLE}
        labelledBy={labelledBy}
        wrapClassName="@max-[37.5rem]:hidden"
      />
      <ProseTableEntries
        table={BRAND_SITE_FONTS_TABLE}
        labelledBy={labelledBy}
        className="@min-[37.5rem]:hidden"
      />
    </div>
  );
}

/** Each route of the app shell block, with the page file that serves it and the import it opens with. */
export function AppShellRouteTable({ labelledBy }: TableProps): ReactElement {
  return (
    <ProseTableView
      table={blockRouteTable(APP_SHELL_ROUTES)}
      labelledBy={labelledBy}
      // The page files and imports are long code with few spaces. Below `sm` they break anywhere
      // rather than push the table past a phone's width; wider, they break only at spaces and hyphens.
      bodyCellClassName="max-sm:[&_code]:wrap-anywhere"
    />
  );
}

/** The icon component of each curated name, which fails to compile for a name `/icons` does not export. */
const CURATED_ICONS: Readonly<Record<CuratedIconName, (props: ElmeraIconProps) => ReactElement>> = Icons;

/** The three sizes products draw icons at most: 12px, 16px and 20px. */
const ICON_SIZES = ["size-3", "size-4", "size-5"] as const;

/**
 * Every curated icon at the default weight, once per size, so stroke weight can be reviewed by eye.
 * Each icon's title is its name, which shows on hover.
 */
export function IconRoster(): ReactElement {
  return (
    <div className={rosterRoot()}>
      {ICON_SIZES.map((size) => (
        <section key={size} aria-label={size}>
          <p className={rosterLabel()}>{size}</p>
          <div className={rosterGrid()}>
            {curatedIconNames().map((name) => {
              const Icon = CURATED_ICONS[name];
              return <Icon key={name} title={name} className={size} />;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Every theme role that holds a length or a font weight, with what it is for. */
export function OtherRoleTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            <DocsTable.HeaderCell scope="col">Token</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col">What it is for</DocsTable.HeaderCell>
          </tr>
        </thead>
        <tbody>
          {OTHER_ROLE_TOKENS.map((token) => (
            <tr key={token.name}>
              <DocsTable.BodyCell>
                <code>{token.name}</code>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>{token.description}</DocsTable.BodyCell>
            </tr>
          ))}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/**
 * Every pattern page, in the order of the Patterns nav group, each linked by its title and followed
 * by its description, from the guidance outline generation wrote.
 */
export function PatternIndex(): ReactElement {
  return (
    <ul>
      {patternsInOrder(GUIDANCE_OUTLINES).map(({ href, title, description }) => (
        <li key={href}>
          <Link href={href}>{title}</Link>: {description}
        </li>
      ))}
    </ul>
  );
}

/** The data endpoints `llms.txt` also indexes, from the same list. */
export function DataEndpointTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            <DocsTable.HeaderCell scope="col">Endpoint</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col">Contents</DocsTable.HeaderCell>
          </tr>
        </thead>
        <tbody>
          {DATA_ENDPOINTS.map(({ href, description }) => (
            <tr key={href}>
              <DocsTable.BodyCell>
                <a href={href}>
                  <code>{href}</code>
                </a>
              </DocsTable.BodyCell>
              <DocsTable.BodyCell>{description}</DocsTable.BodyCell>
            </tr>
          ))}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/** Every density metric, grouped by the role that reads it, in px per density. */
export function DensityMetricTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            <DocsTable.HeaderCell scope="col">Role</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col">Metric</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col" numeric>
              Dense
            </DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col" numeric>
              Comfortable
            </DocsTable.HeaderCell>
          </tr>
        </thead>
        <tbody>
          {DENSITY_CATALOG.flatMap(({ role, metrics }) =>
            metrics.map((metric) => (
              <tr key={metric.name} data-density-metric={metric.name}>
                <DocsTable.BodyCell>{role}</DocsTable.BodyCell>
                <DocsTable.BodyCell>
                  <code>{`--${metric.name}`}</code>
                </DocsTable.BodyCell>
                <DocsTable.BodyCell numeric>{`${String(metric.dense)}px`}</DocsTable.BodyCell>
                <DocsTable.BodyCell numeric>{`${String(metric.comfortable)}px`}</DocsTable.BodyCell>
              </tr>
            ))
          )}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/** Every part's declared density role, by `data-slot` or a `slot[data-x=y]` override. */
export function DensityPartTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            <DocsTable.HeaderCell scope="col">Role</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col">Parts</DocsTable.HeaderCell>
          </tr>
        </thead>
        <tbody>
          {DENSITY_CATALOG.map(({ role, parts }) => (
            <tr key={role} data-density-role={role}>
              <DocsTable.BodyCell>{role}</DocsTable.BodyCell>
              <DocsTable.BodyCell>
                {parts.map((part, index) => (
                  <span key={part}>
                    {index === 0 ? null : ", "}
                    <code>{part}</code>
                  </span>
                ))}
              </DocsTable.BodyCell>
            </tr>
          ))}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}

/**
 * The type scale: each heading level's size and line height from the theme catalog, and the body
 * sizes from the body density role, in px at the 16px root.
 */
export function TypeScaleTable({ labelledBy }: TableProps): ReactElement {
  return (
    <DocsTable.Wrap aria-labelledby={labelledBy}>
      <DocsTable.Root>
        <thead>
          <tr>
            <DocsTable.HeaderCell scope="col">Step</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col">Set by</DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col" numeric>
              Dense
            </DocsTable.HeaderCell>
            <DocsTable.HeaderCell scope="col" numeric>
              Comfortable
            </DocsTable.HeaderCell>
          </tr>
        </thead>
        <tbody>
          {typeScaleRows(THEME_CATALOG.themes[0]?.tokens ?? {}, DENSITY_CATALOG).map(
            ({ step, setBy, dense, comfortable }) => (
              <tr key={step}>
                <DocsTable.BodyCell>{step}</DocsTable.BodyCell>
                <DocsTable.BodyCell>
                  <code>{setBy}</code>
                </DocsTable.BodyCell>
                <DocsTable.BodyCell numeric>{dense}</DocsTable.BodyCell>
                <DocsTable.BodyCell numeric>{comfortable}</DocsTable.BodyCell>
              </tr>
            )
          )}
        </tbody>
      </DocsTable.Root>
    </DocsTable.Wrap>
  );
}
