import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";

export default function App() {
  const [value, setValue] = useState<string[]>(["email"]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");

  return (
    <main className="flex flex-col items-start gap-5 p-10">
      <h1 className="text-2xl">Notification settings</h1>
      <ToggleGroup.Root
        orientation="vertical"
        aria-label="Channels"
        value={value}
        onValueChange={(next) => setValue(next.length === 0 ? value : next.slice(-1))}>
        <ToggleGroup.Item value="email">Email</ToggleGroup.Item>
        <ToggleGroup.Item value="sms">SMS</ToggleGroup.Item>
        <ToggleGroup.Item value="push">Push</ToggleGroup.Item>
      </ToggleGroup.Root>
      {status === "done" ? <p role="status">All notifications are off.</p> : null}
      <AlertDialog.Root
        open={open}
        onOpenChange={(next) => {
          if (status !== "saving") setOpen(next);
        }}>
        <AlertDialog.Trigger render={<Button />}>Turn off all notifications</AlertDialog.Trigger>
        <AlertDialog.Content
          variant="neutral"
          title="Turn off all notifications?"
          actionLabel="Turn off"
          isActionDisabled={status === "saving"}
          onAction={() => {
            setStatus("saving");
            setTimeout(() => {
              setStatus("done");
              setOpen(false);
            }, 2000);
          }}>
          {status === "saving" ? (
            <span aria-live="polite">Turning off your notifications…</span>
          ) : (
            "You can turn each channel back on later."
          )}
        </AlertDialog.Content>
      </AlertDialog.Root>
    </main>
  );
}
