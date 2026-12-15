"use client";

import { Link } from "@elmeragroup/fuse/link";

export function LinkAsButton() {
  return (
    <p className="text-sm max-w-md">
      The alert price is 1.20 kr per kWh. You can{" "}
      <Link render={<button type="button" />}>change the price</Link> at any time.
    </p>
  );
}
