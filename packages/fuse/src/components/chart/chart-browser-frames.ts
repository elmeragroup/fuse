import type { MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";

/** The browser's clock and frames, which every Root's loop and a scatter Root's domain glide run on. */
export const BROWSER_FRAMES: MotionHost = {
  now: () => performance.now(),
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (handle) => {
    cancelAnimationFrame(handle);
  },
};
