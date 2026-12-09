"use client";

import { Button } from "@elmeragroup/fuse/button";

export function ButtonMainAction() {
  return (
    <div className="max-w-md flex w-full flex-col gap-4 text-start">
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium">Move your agreement?</p>
        <p className="text-sm text-muted-foreground">We will move it to your new address from 1 December.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline">Cancel</Button>
        <Button>Move agreement</Button>
      </div>
    </div>
  );
}
