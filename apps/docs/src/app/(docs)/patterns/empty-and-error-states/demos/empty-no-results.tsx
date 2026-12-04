"use client";

import { useRef, useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Empty } from "@elmeragroup/fuse/empty";
import { MagnifyingGlass } from "@elmeragroup/fuse/icons";
import { SearchField } from "@elmeragroup/fuse/search-field";

import { AnatomyMarker } from "../../../../../components/patterns/anatomy-marker";

const INVOICES = [
  "Invoice 1043 · October 2026",
  "Invoice 1031 · September 2026",
  "Invoice 1019 · August 2026",
];

export function EmptyNoResults() {
  const [query, setQuery] = useState("2025");
  const searchInput = useRef<HTMLInputElement>(null);
  const matches = INVOICES.filter((invoice) => invoice.includes(query.trim()));

  // Clearing the filters keeps focus on the search field, where people type the next query.
  function clearFilters() {
    setQuery("");
    searchInput.current?.focus();
  }

  return (
    <div className="max-w-md flex w-full flex-col gap-4">
      <SearchField ref={searchInput} label="Search invoices" value={query} onChange={setQuery} />
      {/* A status region announces the count, including when it drops to zero. */}
      <p role="status" className="text-sm text-muted-foreground">
        {matches.length === 1 ? "1 invoice" : `${matches.length} invoices`}
      </p>
      {matches.length === 0 ? (
        <Empty.Root variant="outline">
          {/* The markers number the parts the page lists under the demo. */}
          <Empty.Header>
            <div className="relative">
              <AnatomyMarker n={1} at="middle" />
              <Empty.Media variant="icon">
                <MagnifyingGlass aria-hidden />
              </Empty.Media>
            </div>
            <div className="relative">
              <AnatomyMarker n={2} at="middle" />
              <Empty.Title>No invoices match “{query}”</Empty.Title>
            </div>
            <div className="relative">
              <AnatomyMarker n={3} at="middle" />
              <Empty.Description>Try another year, or clear the filters.</Empty.Description>
            </div>
          </Empty.Header>
          <Empty.Content>
            <div className="relative">
              <AnatomyMarker n={4} at="middle" />
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          </Empty.Content>
        </Empty.Root>
      ) : (
        <ul aria-label="Invoices" className="text-sm flex flex-col gap-2">
          {matches.map((invoice) => (
            <li key={invoice} className="rounded-md border border-border px-3 py-2">
              {invoice}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
