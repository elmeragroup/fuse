// Helpers for the cases that mount a component inside an open shadow root.
import { onTestFinished } from "vitest";

/** An open shadow root on a fresh host in the body, holding copies of the page's style sheets. */
export function shadowRoot(): ShadowRoot {
  const host = document.createElement("div");
  document.body.append(host);
  onTestFinished(() => {
    host.remove();
  });
  const shadow = host.attachShadow({ mode: "open" });
  for (const sheet of document.head.querySelectorAll("style, link[rel='stylesheet']")) {
    shadow.append(sheet.cloneNode(true));
  }
  return shadow;
}
