import { useState } from "react";
import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";

import { turnOffNotifications } from "./fake-notification-server.ts";

const channels = ["Email", "SMS", "Push"];

export default function App() {
  const [channel, setChannel] = useState(["Email"]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [isOff, setIsOff] = useState(false);

  return (
    <main className="mx-auto max-w-md space-y-5 p-8">
      <h1>Notification settings</h1>
      <ToggleGroup.Root
        orientation="vertical"
        aria-label="Notification channel"
        value={channel}
        onValueChange={(next) => { if (next.length === 1) setChannel(next); }}
      >
        {channels.map((name) => <ToggleGroup.Item value={name} key={name}>{name}</ToggleGroup.Item>)}
      </ToggleGroup.Root>
      <AlertDialog.Root open={dialogOpen} onOpenChange={(open) => { if (!pending) setDialogOpen(open); }}>
        <AlertDialog.Trigger render={<Button variant="outline" />}>
          Turn off all notifications
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Turn off all notifications?"
          actionLabel="Turn off"
          isPerformingAction={pending}
          onAction={async () => {
            setPending(true);
            window.setTimeout(() => setDialogOpen(false), 1700);
            await turnOffNotifications();
            setIsOff(true);
            setPending(false);
          }}
        >
          <p>You can switch notifications back on later.</p>
          <p role="status">{pending ? "Turning off notifications…" : ""}</p>
        </AlertDialog.Content>
      </AlertDialog.Root>
      <p role="status">{isOff ? "Notifications are off." : ""}</p>
    </main>
  );
}
