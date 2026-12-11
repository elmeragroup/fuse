// The motion host that every chart family's runtime builds from the host's animation frames.
import type * as HtmlSubscription from "effect/ui/html/HtmlSubscription";

import type { MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";

/**
 * The motion loop's host over the host's animation frames. `BrowserHost` provides the window's
 * frames at the root, and the default source never fires, so a chart outside a browser host
 * draws every mark at rest.
 */
export const motionHost = (frames: HtmlSubscription.AnimationFrames): MotionHost => {
  const pending = new Map<number, () => void>();
  let handles = 0;
  return {
    now: frames.now,
    requestFrame: (callback) => {
      handles += 1;
      const handle = handles;
      let fired = false;
      const off = frames.listen((time) => {
        if (fired) return;
        fired = true;
        pending.get(handle)?.();
        pending.delete(handle);
        callback(time);
      });
      pending.set(handle, off);
      return handle;
    },
    cancelFrame: (handle) => {
      pending.get(handle)?.();
      pending.delete(handle);
    },
  };
};
