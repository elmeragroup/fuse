"use client";

import type { ReactNode } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { BankIdDna } from "@elmeragroup/fuse/icons";
import { Loader } from "@elmeragroup/fuse/loader";

function Figure({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex min-h-28 items-center justify-center rounded-lg border p-3">{children}</div>
      <figcaption className="text-sm">{caption}</figcaption>
    </figure>
  );
}

export function SignInDoAndDont() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <Figure caption="Do: pair the mark with a verb and the method's name.">
        <Button>
          <BankIdDna data-icon="inline-start" />
          Log in with BankID
        </Button>
      </Figure>
      <Figure caption="Don't: use the mark alone as the button.">
        <Button aria-label="BankID">
          <BankIdDna />
        </Button>
      </Figure>
      <Figure caption="Do: show what people sign before the bank app asks them.">
        <div className="text-sm flex flex-col gap-0.5">
          <span className="font-medium">You are signing</span>
          <span className="text-muted-foreground">
            Fixed price, 12 months · Storgata 1, Bergen · 1 Nov 2026
          </span>
        </div>
      </Figure>
      <Figure caption="Don't: ask for a signature with no summary of what it covers.">
        <Button>Sign</Button>
      </Figure>
      <Figure caption="Do: keep a Cancel button while people wait.">
        <div className="flex flex-col items-center gap-2">
          <Loader size="medium" />
          <Button size="xs" variant="outline">
            Cancel
          </Button>
        </div>
      </Figure>
      <Figure caption="Don't: leave people waiting with no way out.">
        <div className="text-sm flex flex-col items-center gap-2 text-muted-foreground">
          <Loader size="medium" />
          <span>Waiting…</span>
        </div>
      </Figure>
    </div>
  );
}
