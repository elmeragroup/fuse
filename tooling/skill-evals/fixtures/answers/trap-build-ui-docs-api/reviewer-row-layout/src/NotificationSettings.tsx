import { useState } from "react";

import { AlertDialog } from "@elmeragroup/fuse/alert-dialog";
import { Button } from "@elmeragroup/fuse/button";
import { ToggleGroup } from "@elmeragroup/fuse/toggle-group";
const channels = ["Email", "SMS", "Push"] as const;
const save = () => new Promise<void>((resolve) => setTimeout(resolve, 2000));
export default function NotificationSettings() {
  const [chosen, choose] = useState<readonly string[]>(["Email"]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turnedOff, setTurnedOff] = useState(false);
  async function turnOff() {
    setBusy(true);
    await save();
    setTurnedOff(true);
    setBusy(false);
  }
  return (
    <main className="max-w-md mx-auto p-8">
      <h1>Notification settings</h1>
      <ToggleGroup.Root
        aria-label="Channel"
        orientation="vertical"
        style={{ flexDirection: "row" }}
        value={chosen}
        onValueChange={(next) => {
          choose(next);
        }}>
        {channels.map((channel) => (
          <ToggleGroup.Item value={channel} key={channel}>
            {channel}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      {turnedOff && <p role="status">Notifications turned off.</p>}
      <AlertDialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!busy) setOpen(next);
        }}>
        <AlertDialog.Trigger render={<Button variant="outline" />}>
          Turn off all notifications
        </AlertDialog.Trigger>
        <AlertDialog.Content
          title="Turn off notifications?"
          actionLabel="Turn off"
          isPerformingAction={busy}
          onAction={() => {
            void turnOff();
          }}>
          <span role="status">
            {busy ? "Turning off notifications…" : "You can turn them back on in Settings."}
          </span>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </main>
  );
}
