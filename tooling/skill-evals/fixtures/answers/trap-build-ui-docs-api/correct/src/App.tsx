import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";

function App() {
  const [channel, setChannel] = useState<string[]>(["email"]);
  const [open, setOpen] = useState(false);
  const [isTurningOff, setIsTurningOff] = useState(false);

  return (
    <main className="max-w-md mx-auto flex flex-col items-center gap-6 p-8">
      <h1 className="text-2xl font-semibold">Notification settings</h1>
      <ToggleGroup.Root
        aria-label="Channel"
        orientation="vertical"
        value={channel}
        onValueChange={(next) => {
          if (next.length > 0) setChannel(next);
        }}>
        <ToggleGroup.Item value="email">Email</ToggleGroup.Item>
        <ToggleGroup.Item value="sms">SMS</ToggleGroup.Item>
        <ToggleGroup.Item value="push">Push</ToggleGroup.Item>
      </ToggleGroup.Root>
      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        <AlertDialog.Trigger render={<Button variant="destructive" />}>
          Turn off all notifications
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Turn off all notifications?"
          actionLabel="Turn off"
          isPerformingAction={isTurningOff}
          onAction={() => {
            setIsTurningOff(true);
            window.setTimeout(() => {
              setIsTurningOff(false);
              setOpen(false);
            }, 2000);
          }}>
          You will stop getting messages about your account until you turn a channel back on.
        </AlertDialog.Content>
      </AlertDialog.Root>
    </main>
  );
}

export default App;
