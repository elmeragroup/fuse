// The packed icons consumer: one icon from `@elmeragroup/fuse/icons`. A bundler must leave every
// other icon's path data out, as it did when each icon was its own Phosphor module.
import { createElement } from "react";

import { renderToStaticMarkup } from "react-dom/server";

import { Check } from "@elmeragroup/fuse/icons";

document.body.innerHTML = renderToStaticMarkup(createElement(Check, { title: "Done" }));
