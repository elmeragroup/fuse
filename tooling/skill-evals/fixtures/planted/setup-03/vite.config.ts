import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { configureDocument } from "./build/document-plugin.ts";

export default defineConfig({ plugins: [configureDocument(), react()] });
