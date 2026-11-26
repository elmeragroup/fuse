"use client";

import { useEffect, useRef, useState } from "react";

import { Alert } from "@elmeragroup/fuse/alert";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

const INVOICES = ["Invoice 1043 · October 2026", "Invoice 1031 · September 2026"];

type Load = "failed" | "loading" | "loaded";

export function EmptyFailedLoad() {
  // The demo starts with a failed load, and the retry succeeds. In your app, a failed retry
  // brings the Alert back.
  const [load, setLoad] = useState<Load>("failed");
  const region = useRef<HTMLElement>(null);

  useEffect(() => {
    if (load !== "loading") {
      return undefined;
    }
    const timer = window.setTimeout(() => setLoad("loaded"), 800);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Try again unmounts with the Alert, so focus moves to the region first.
  function retry() {
    region.current?.focus();
    setLoad("loading");
  }

  return (
    <section
      ref={region}
      tabIndex={-1}
      aria-label="Invoices"
      aria-busy={load === "loading"}
      className="max-w-md w-full rounded-md focus-visible:outline-2 focus-visible:outline-ring">
      {load === "failed" ? (
        <Alert.Root variant="destructive" actionLabel="Try again" onAction={retry}>
          <Alert.Title>We couldn&apos;t load your invoices</Alert.Title>
          <Alert.Description>Check your connection and try again.</Alert.Description>
        </Alert.Root>
      ) : null}
      {load === "loading" ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : null}
      {load === "loaded" ? (
        <ul className="text-sm flex flex-col gap-2">
          {INVOICES.map((invoice) => (
            <li key={invoice} className="rounded-md border border-border px-3 py-2">
              {invoice}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
