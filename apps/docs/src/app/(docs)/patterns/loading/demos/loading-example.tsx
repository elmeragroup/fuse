"use client";

import { useEffect, useId, useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

type Invoice = { readonly period: string; readonly state: string; readonly amount: string };

const INVOICES: readonly Invoice[] = [
  { period: "September 2026", state: "Due 20 Oct", amount: "NOK 864" },
  { period: "August 2026", state: "Paid", amount: "NOK 712" },
  { period: "July 2026", state: "Paid", amount: "NOK 655" },
];

export function LoadingExample() {
  const headingId = useId();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!isLoading) return;
    // Stands in for the request.
    const timer = window.setTimeout(() => {
      setIsLoading(false);
      setStatus("Invoices loaded.");
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  return (
    <div className="max-w-sm flex w-full flex-col items-start gap-3">
      <section aria-labelledby={headingId} aria-busy={isLoading} className="w-full rounded-lg border p-4">
        <h3 id={headingId} className="font-medium">
          Invoices
        </h3>
        <ul className="mt-2 divide-y">
          {INVOICES.map((invoice) => (
            // A row and its skeleton share one box, so nothing moves when the data arrives.
            <li key={invoice.period} className="text-sm flex items-center justify-between gap-4 py-2">
              {isLoading ? (
                <>
                  <Skeleton className="my-0.5 h-4 w-28" />
                  <Skeleton className="my-0.5 h-4 w-16" />
                </>
              ) : (
                <>
                  <span>{invoice.period}</span>
                  <span className="text-muted-foreground">
                    {invoice.state} · {invoice.amount}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
      <Button
        variant="outline"
        isPending={isLoading}
        onClick={() => {
          setStatus("Loading invoices.");
          setIsLoading(true);
        }}>
        <span>Reload invoices</span>
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {status}
      </p>
    </div>
  );
}
