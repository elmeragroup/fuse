"use client";

import { Button } from "@elmeragroup/fuse/button";
import { BankIdDna } from "@elmeragroup/fuse/icons";
import { Loader } from "@elmeragroup/fuse/loader";

import { DoDontCard, DoDontGrid } from "../../../../../components/do-dont-card";

export function SignInDoAndDont() {
  return (
    <DoDontGrid caseWidth="wide">
      <DoDontCard tone="do" caption="Pair the mark with a verb and the method's name.">
        <Button>
          <BankIdDna data-icon="inline-start" />
          Log in with BankID
        </Button>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Use the mark alone as the button.">
        <Button aria-label="BankID">
          <BankIdDna />
        </Button>
      </DoDontCard>
      <DoDontCard tone="do" caption="Show what people sign before the bank app asks them.">
        <div className="text-sm flex flex-col gap-0.5">
          <span className="font-medium">You are signing</span>
          <span className="text-muted-foreground">
            Fixed price, 12 months · Storgata 1, Bergen · 1 Nov 2026
          </span>
        </div>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Ask for a signature with no summary of what it covers.">
        <Button>Sign</Button>
      </DoDontCard>
      <DoDontCard tone="do" caption="Keep a Cancel button while people wait.">
        <div className="flex flex-col items-center gap-2">
          <Loader size="medium" />
          <Button size="xs" variant="outline">
            Cancel
          </Button>
        </div>
      </DoDontCard>
      <DoDontCard tone="dont" caption="Leave people waiting with no way out.">
        <div className="text-sm flex flex-col items-center gap-2 text-muted-foreground">
          <Loader size="medium" />
          <span>Waiting…</span>
        </div>
      </DoDontCard>
    </DoDontGrid>
  );
}
