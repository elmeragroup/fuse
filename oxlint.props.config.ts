import { defineConfig } from "oxlint";

export default defineConfig({
  jsPlugins: ["./tooling/oxlint-plugin-fuse/src/plugin.ts"],
  categories: { correctness: "off" },
  overrides: [
    {
      files: ["packages/fuse/src/components/**/*.{ts,tsx}"],
      rules: { "fuse/redeclared-props": "error" },
    },
  ],
});
