// A form library's ref on a text control. Unit under test: `useEarlyInputRef` on Field.Control, whose
// `render` element holds the ref. Oracle: the value the ref wrote, which nobody typed, so it stays
// and reports no change.
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, onTestFinished, vi } from "vitest";

import { settleScheduledWork } from "../../test/browser-render";
import { Field } from "../components/field/index";
import { Textarea } from "../components/textarea/textarea";

function writeSaved(element: HTMLTextAreaElement | null): void {
  if (element) {
    element.value = "Saved";
  }
}

it.each(["a client mount", "hydration, over text typed before it"])(
  "keeps a value a consumer's ref writes on %s, and reports no change",
  async (mode) => {
    const onValueChange = vi.fn<(value: string) => void>();
    const element = (
      <Field.Root>
        <Field.Control onValueChange={onValueChange} render={<Textarea ref={writeSaved} />} />
      </Field.Root>
    );
    const host = document.createElement("div");
    document.body.append(host);
    onTestFinished(() => host.remove());
    if (mode === "a client mount") {
      const root = createRoot(host);
      onTestFinished(() => root.unmount());
      root.render(element);
    } else {
      host.innerHTML = renderToString(element);
      const served = host.querySelector("textarea");
      if (!served) throw new Error("expected the server's textarea");
      served.value = "Typed";
      const root = hydrateRoot(host, element);
      onTestFinished(() => root.unmount());
    }
    await expect.poll(() => host.querySelector("textarea")?.value).toBe("Saved");
    await settleScheduledWork();

    expect(host.querySelector("textarea")?.value).toBe("Saved");
    expect(onValueChange).not.toHaveBeenCalled();
  }
);
