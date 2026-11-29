export function turnOffNotifications(): Promise<void> {
  return new Promise((resolve) => { window.setTimeout(resolve, 2300); });
}
