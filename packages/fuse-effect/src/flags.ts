/**
 * Fuse's flag assets for Effect UI: a URL for each two-letter country flag, as React Fuse's
 * `@elmeragroup/fuse/flags` gives them. Each URL resolves to an SVG this package ships beside core's
 * manifest, so a bundler emits only the flags a page reads. The SVGs keep their MIT license, which
 * `core/flags/LICENSE` holds.
 */
export { flagAssets } from "@elmeragroup/fuse-core/flags/manifest";
export type { FlagAssetCode } from "@elmeragroup/fuse-core/flags/manifest";
