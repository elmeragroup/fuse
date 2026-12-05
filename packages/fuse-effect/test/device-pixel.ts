/**
 * `value` rounded to the nearest device pixel: Floating UI's `roundByDPR`, which places Base UI's
 * anchored popups, written out by hand as a test oracle.
 */
export const toDevicePixel = (value: number): number => {
  const ratio = window.devicePixelRatio || 1;
  return Math.round(value * ratio) / ratio;
};

/** Whether `value` sits between device pixels, so a placement that rounds it moves it. */
export const betweenDevicePixels = (value: number): boolean => toDevicePixel(value) !== value;
