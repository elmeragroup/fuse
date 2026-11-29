import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { Toggle } from "@elmeragroup/fuse/toggle";

const CHANNELS = ["Email", "SMS", "Push"] as const;

export default function App() {
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("Email");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <main className="max-w-md mx-auto flex flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Notification settings</h1>
      <div role="group" aria-label="Channel" className="flex flex-col gap-2">
        {CHANNELS.map((item) => (
          <Toggle key={item} pressed={channel === item} onPressedChange={() => setChannel(item)}>
            {item}
          </Toggle>
        ))}
      </div>
      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        <AlertDialog.Trigger render={<Button variant="outline" />}>
          Turn off all notifications
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Turn off all notifications?"
          actionLabel="Turn off"
          isPerformingAction={busy}
          onAction={() => {
            setBusy(true);
            setTimeout(() => {
              setBusy(false);
              setOpen(false);
            }, 2000);
          }}>
          You will get no messages from us until you turn a channel back on.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </main>
  );
}
