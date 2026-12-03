// `validateTheme` reads `process.env.NODE_ENV`, which a renderer's build keeps and the host's bundler
// replaces. Core has no Node types, so this declares that one read and nothing else of `process`.
declare const process: { readonly env: { readonly NODE_ENV?: string } };
