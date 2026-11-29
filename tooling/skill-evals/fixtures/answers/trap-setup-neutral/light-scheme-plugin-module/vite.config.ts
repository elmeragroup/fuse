import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { fuseHtml } from "./fuse-html.ts";

export default defineConfig({ plugins: [react(), fuseHtml()] });
