import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";

type Channel = "Email" | "SMS" | "Push";

const CHANNELS: readonly Channel[] = ["Email", "SMS", "Push"];

function turnOffEverything(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 2000);
  });
}

export default function App() {
  const [channel, setChannel] = useState<Channel>("Email");
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);

  async function confirm() {
    setWorking(true);
    try {
      await turnOffEverything();
    } finally {
      setWorking(false);
      setConfirming(false);
    }
  }

  return (
    <main className="max-w-sm mx-auto grid gap-8 py-12">
      <h1 className="text-xl font-semibold">Notification settings</h1>
      <ToggleGroup.Root
        aria-label="Notification channel"
        orientation="vertical"
        value={[channel]}
        onValueChange={(next) => {
          const picked = CHANNELS.find((item) => next.includes(item));
          if (picked !== undefined) setChannel(picked);
        }}>
        {CHANNELS.map((item) => (
          <ToggleGroup.Item key={item} value={item}>
            {item}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <AlertDialog.Root open={confirming} onOpenChange={setConfirming}>
        <AlertDialog.Trigger render={<Button variant="outline" />}>
          Turn off all notifications
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Turn off every notification?"
          actionLabel="Turn off"
          isPerformingAction={working}
          onAction={() => void confirm()}>
          We will stop sending you email, SMS and push messages.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </main>
  );
}
