// Unmounts what the fixtures drew after each test. The fixtures mount through the helpers' cores,
// which register no hook, so the gallery can load them outside Vitest; these imports register the
// helpers' `afterEach` hooks in every file of both projects.
import "../../../packages/fuse-effect/test/mount.ts";
import "../../../packages/fuse/test/browser-render";
