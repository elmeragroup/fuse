"use client";

import { useEffect, useState } from "react";

import { Button } from "@elmeragroup/fuse/button";

export function ButtonStates() {
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    if (status !== "saving") return;
    const timer = window.setTimeout(() => setStatus("saved"), 2000);
    return () => window.clearTimeout(timer);
  }, [status]);

  return (
    <div className="max-w-xl sm:grid-cols-3 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border p-3">
          <Button isPending={status === "saving"} onClick={() => setStatus("saving")}>
            Save changes
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {status === "saving" ? "Saving your changes" : status === "saved" ? "Changes saved" : ""}
          </p>
        </div>
        <figcaption className="text-sm">
          Pending: the label stays, and a status line says what is happening.
        </figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border p-3">
          <Button isVisuallyDisabled>Send</Button>
          <p className="text-sm text-muted-foreground">Add a recipient to send.</p>
        </div>
        <figcaption className="text-sm">Unavailable: say why next to the button.</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-24 items-center justify-center rounded-lg border p-3">
          <Button variant="outline">Save draft</Button>
        </div>
        <figcaption className="text-sm">Focused: press Tab to see the focus ring.</figcaption>
      </figure>
    </div>
  );
}
