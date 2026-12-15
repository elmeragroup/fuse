"use client";

import { Button } from "@elmeragroup/fuse/button";

const VARIANTS = [
  { variant: "default", label: "Save", caption: "Default: the main action, one per view." },
  { variant: "secondary", label: "Add another", caption: "Secondary: a supporting action." },
  { variant: "outline", label: "Cancel", caption: "Outline: the alternative to the main action." },
  { variant: "ghost", label: "Edit", caption: "Ghost: a quiet action repeated in rows and toolbars." },
  {
    variant: "destructive",
    label: "Delete agreement",
    caption: "Destructive: an action that cannot be undone.",
  },
  { variant: "success", label: "Approve", caption: "Success: a positive decision, used rarely." },
  {
    variant: "link",
    label: "Show details",
    caption: "Link: an action that reads as a link, beside other buttons.",
  },
] as const;

export function ButtonVariants() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      {VARIANTS.map(({ variant, label, caption }) => (
        <figure key={variant} className="flex flex-col gap-3">
          <div className="flex min-h-20 items-center justify-center rounded-lg border p-3">
            <Button variant={variant}>{label}</Button>
          </div>
          <figcaption className="text-sm">{caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}
