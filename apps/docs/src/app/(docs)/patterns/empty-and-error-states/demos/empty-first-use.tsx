"use client";

import { useRef, useState } from "react";

import { flushSync } from "react-dom";

import { Button } from "@elmeragroup/fuse/button";
import { Empty } from "@elmeragroup/fuse/empty";
import { Plug } from "@elmeragroup/fuse/icons";

export function EmptyFirstUse() {
  const [agreements, setAgreements] = useState<string[]>([]);
  const firstAgreement = useRef<HTMLLIElement>(null);

  // The empty state's own action created the item, so focus moves to it. Without this, focus
  // would fall to the page when the button unmounts.
  function addAgreement() {
    flushSync(() => setAgreements(["Storgata 1 · Electricity"]));
    firstAgreement.current?.focus();
  }

  return (
    <section aria-label="Agreements" className="max-w-md w-full">
      {agreements.length === 0 ? (
        <Empty.Root variant="outline-dashed">
          <Empty.Header>
            <Empty.Media variant="icon">
              <Plug aria-hidden />
            </Empty.Media>
            <Empty.Title>No agreements yet</Empty.Title>
            <Empty.Description>Add an agreement to see its price and usage here.</Empty.Description>
          </Empty.Header>
          <Empty.Content>
            <Button onClick={addAgreement}>Add agreement</Button>
          </Empty.Content>
        </Empty.Root>
      ) : (
        <ul className="flex flex-col gap-2">
          {agreements.map((agreement, index) => (
            <li
              key={agreement}
              ref={index === 0 ? firstAgreement : undefined}
              tabIndex={-1}
              className="text-sm rounded-md border border-border px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring">
              {agreement}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
