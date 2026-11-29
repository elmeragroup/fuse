self.addEventListener("message", () => {
  self.setTimeout(() => self.postMessage("disabled"), 2000);
});
