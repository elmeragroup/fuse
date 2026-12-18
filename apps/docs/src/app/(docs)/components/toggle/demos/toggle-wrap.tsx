"use client";

import { Toggle } from "@elmeragroup/fuse/toggle";

export function ToggleWrap() {
  return (
    <div className="w-48">
      <Toggle wrap>Show the annual consumption report</Toggle>
    </div>
  );
}
