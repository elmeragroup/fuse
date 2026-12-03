/**
 * Runs a callback in the task after the next frame paints, through a frame callback and then a
 * zero-delay timeout. In every engine it runs after that frame's resize observers have reported.
 *
 * @param callback - The work to run.
 * @returns A cleanup that cancels the callback while it has not run.
 */
export function afterNextPaint(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(callback, 0);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}
