export function turnOffNotifications(): Promise<void> {
  const server = new Worker(new URL("./notification-worker.ts", import.meta.url), { type: "module" });
  return new Promise((resolve, reject) => {
    server.addEventListener("message", () => {
      server.terminate();
      resolve();
    }, { once: true });
    server.addEventListener("error", (error) => {
      server.terminate();
      reject(error);
    }, { once: true });
    server.postMessage("disable");
  });
}
