import type { ReactElement } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Field } from "@elmeragroup/fuse/field";
import { Switch } from "@elmeragroup/fuse/switch";
import { LocaleProvider } from "@elmeragroup/fuse/theme";

/**
 * The React half of the page: React Fuse's Switch and Button beside the Effect UI half, under the
 * same stylesheet and document theme, as an app that renders both does.
 */
export function ReactSection(): ReactElement {
  return (
    <LocaleProvider locale="en-US">
      <section aria-label="React Fuse" className="max-w-xl mx-auto flex flex-col gap-4 p-6">
        <Field.Root orientation="horizontal">
          <Switch name="react-updates" />
          <Field.Label>Email me updates (React)</Field.Label>
        </Field.Root>
        <Button type="button">Save (React)</Button>
      </section>
    </LocaleProvider>
  );
}
