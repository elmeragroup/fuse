import type { Plugin } from "@oxlint/plugins";

import { chartDemoTable } from "./rules/chart-demo-table.ts";
import { containerSurface } from "./rules/container-surface.ts";
import { declaredDensityRole } from "./rules/declared-density-role.ts";
import { definedPropsWiring } from "./rules/defined-props-wiring.ts";
import { effectUiClasses } from "./rules/effect-ui-classes.ts";
import { forcedStateArm } from "./rules/forced-state-arm.ts";
import { jsdocVoice } from "./rules/jsdoc-voice.ts";
import { motionSafeTransform } from "./rules/motion-safe-transform.ts";
import { namespaceIndexExports } from "./rules/namespace-index-exports.ts";
import { noAllAnimationsFinished } from "./rules/no-all-animations-finished.ts";
import { noBareHas } from "./rules/no-bare-has.ts";
import { noBaseUiPreviewMenu } from "./rules/no-base-ui-preview-menu.ts";
import { noClockMovingInput } from "./rules/no-clock-moving-input.ts";
import { noColorLiteral } from "./rules/no-color-literal.ts";
import { noConsumerLayerBehavior } from "./rules/no-consumer-layer-behavior.ts";
import { noDataSlotSelector } from "./rules/no-data-slot-selector.ts";
import { noDateOnlyFakeTimers } from "./rules/no-date-only-fake-timers.ts";
import { noDisplayNameAssignment } from "./rules/no-display-name-assignment.ts";
import { noEffectElementBuilderCheck } from "./rules/no-effect-element-builder-check.ts";
import { noEffectOwnedAccess } from "./rules/no-effect-owned-access.ts";
import { noEffectReaderInKitView } from "./rules/no-effect-reader-in-kit-view.ts";
import { noEffectTypeAssertion } from "./rules/no-effect-type-assertion.ts";
import { noEffectUnforwardedFailure } from "./rules/no-effect-unforwarded-failure.ts";
import { noEffectVnodeBuild } from "./rules/no-effect-vnode-build.ts";
import { noEffectVnodeWeakChannel } from "./rules/no-effect-vnode-weak-channel.ts";
import { noHookCalls } from "./rules/no-hook-calls.ts";
import { noHostInCheck } from "./rules/no-host-in-check.ts";
import { noKeptWindowCleanup } from "./rules/no-kept-window-cleanup.ts";
import { noRealmInstanceof } from "./rules/no-realm-instanceof.ts";
import { noRingShadowRead } from "./rules/no-ring-shadow-read.ts";
import { noTempDirAtCollection } from "./rules/no-temp-dir-at-collection.ts";
import { noThemeColorWrite } from "./rules/no-theme-color-write.ts";
import { noUseClient } from "./rules/no-use-client.ts";
import { oneBrowserTestPerModule } from "./rules/one-browser-test-per-module.ts";
import { overlayRootOverrideLast } from "./rules/overlay-root-override-last.ts";
import { ownedClassTokens } from "./rules/owned-class-tokens.ts";
import { packedCheckRoot } from "./rules/packed-check-root.ts";
import { readerFamily } from "./rules/reader-family.ts";
import { redeclaredProps } from "./rules/redeclared-props.ts";
import { renderAdjustedState } from "./rules/render-adjusted-state.ts";
import { renderElementWiring } from "./rules/render-element-wiring.ts";
import { restrictedImports } from "./rules/restricted-imports.ts";
import { saveFailureFirst } from "./rules/save-failure-first.ts";
import { sideOverlayState } from "./rules/side-overlay-state.ts";
import { skeletonPartMarker } from "./rules/skeleton-part-marker.ts";
import { startingTransformBothAxes } from "./rules/starting-transform-both-axes.ts";
import { stateFace } from "./rules/state-face.ts";
import { surfaceMutedForeground } from "./rules/surface-muted-foreground.ts";

/**
 * The repo's own lint rules: the source contracts Fuse holds its modules to, and the shapes a test
 * may not take. `oxlint.config.ts` loads this module by path and scopes each rule through its
 * overrides.
 */
const plugin: Plugin = {
  meta: { name: "fuse" },
  rules: {
    "chart-demo-table": chartDemoTable,
    "container-surface": containerSurface,
    "declared-density-role": declaredDensityRole,
    "defined-props-wiring": definedPropsWiring,
    "effect-ui-classes": effectUiClasses,
    "forced-state-arm": forcedStateArm,
    "jsdoc-voice": jsdocVoice,
    "motion-safe-transform": motionSafeTransform,
    "namespace-index-exports": namespaceIndexExports,
    "no-bare-has": noBareHas,
    "no-base-ui-preview-menu": noBaseUiPreviewMenu,
    "no-clock-moving-input": noClockMovingInput,
    "no-color-literal": noColorLiteral,
    "no-consumer-layer-behavior": noConsumerLayerBehavior,
    "no-data-slot-selector": noDataSlotSelector,
    "no-all-animations-finished": noAllAnimationsFinished,
    "no-date-only-fake-timers": noDateOnlyFakeTimers,
    "no-display-name-assignment": noDisplayNameAssignment,
    "no-effect-element-builder-check": noEffectElementBuilderCheck,
    "no-effect-owned-access": noEffectOwnedAccess,
    "no-effect-reader-in-kit-view": noEffectReaderInKitView,
    "no-effect-type-assertion": noEffectTypeAssertion,
    "no-effect-unforwarded-failure": noEffectUnforwardedFailure,
    "no-effect-vnode-build": noEffectVnodeBuild,
    "no-effect-vnode-weak-channel": noEffectVnodeWeakChannel,
    "no-hook-calls": noHookCalls,
    "no-host-in-check": noHostInCheck,
    "no-kept-window-cleanup": noKeptWindowCleanup,
    "no-realm-instanceof": noRealmInstanceof,
    "no-ring-shadow-read": noRingShadowRead,
    "no-temp-dir-at-collection": noTempDirAtCollection,
    "no-theme-color-write": noThemeColorWrite,
    "no-use-client": noUseClient,
    "one-browser-test-per-module": oneBrowserTestPerModule,
    "overlay-root-override-last": overlayRootOverrideLast,
    "packed-check-root": packedCheckRoot,
    "reader-family": readerFamily,
    "owned-class-tokens": ownedClassTokens,
    "redeclared-props": redeclaredProps,
    "render-adjusted-state": renderAdjustedState,
    "render-element-wiring": renderElementWiring,
    "restricted-imports": restrictedImports,
    "save-failure-first": saveFailureFirst,
    "side-overlay-state": sideOverlayState,
    "skeleton-part-marker": skeletonPartMarker,
    "starting-transform-both-axes": startingTransformBothAxes,
    "state-face": stateFace,
    "surface-muted-foreground": surfaceMutedForeground,
  },
};

export default plugin;
