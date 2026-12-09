"use client";

import { useRef, useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";

export function EndAgreement() {
  const [open, setOpen] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [ended, setEnded] = useState(false);
  const summary = useRef<HTMLParagraphElement>(null);
  const endedRef = useRef(false);

  function endAgreement() {
    setIsEnding(true);
    // Stands in for the request. The dialog stays open, pending, until it succeeds.
    window.setTimeout(() => {
      endedRef.current = true;
      setIsEnding(false);
      setEnded(true);
      setOpen(false);
    }, 800);
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p
        ref={summary}
        tabIndex={-1}
        className="text-sm rounded-md focus-visible:outline-2 focus-visible:outline-ring">
        {ended ? "The agreement for Storgata 1 ends on 31 October." : "Storgata 1 · Electricity · Active"}
      </p>
      {/* The root stays mounted after the trigger goes, so the dialog can close and place focus. */}
      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        {ended ? null : (
          <AlertDialog.Trigger render={<Button variant="destructive" />}>End agreement</AlertDialog.Trigger>
        )}
        <AlertDialog.Content
          title="End the agreement for Storgata 1?"
          actionLabel="End agreement"
          isPerformingAction={isEnding}
          onAction={endAgreement}
          // Cancel returns focus to the trigger. Once the trigger is gone, focus lands on the summary.
          finalFocus={() => (endedRef.current ? summary.current : true)}>
          Electricity to Storgata 1 stops on 31 October unless someone else takes over. You can&apos;t undo
          this.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </div>
  );
}
