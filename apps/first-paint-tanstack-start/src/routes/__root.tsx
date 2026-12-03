import { createRootRoute } from "@tanstack/react-router";

import canvas from "../canvas.css?url";
import { RootDocument } from "../root-document";

export const Route = createRootRoute({
  head: () => ({ links: [{ rel: "stylesheet", href: canvas }] }),
  shellComponent: RootDocument,
});
