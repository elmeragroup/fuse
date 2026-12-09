"use client";

import { Alert } from "@elmeragroup/fuse/alert";

export function AlertTitleDescriptionAndLists() {
  return (
    <div className="max-w-xl sm:grid-cols-2 grid w-full gap-6 text-start">
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="success" className="w-full">
            <Alert.Title>Changes saved</Alert.Title>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">Title only</figcaption>
      </figure>
      <figure className="flex flex-col gap-3">
        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 rounded-lg border p-3">
          <Alert.Root role="none" variant="warning" className="w-full">
            <Alert.Title>Before you move</Alert.Title>
            <Alert.Description>
              <p>Have these ready:</p>
              <ul className="list-disc ps-5">
                <li>The meter number</li>
                <li>The date you take over the keys</li>
              </ul>
            </Alert.Description>
          </Alert.Root>
        </div>
        <figcaption className="text-sm">With a list</figcaption>
      </figure>
    </div>
  );
}
