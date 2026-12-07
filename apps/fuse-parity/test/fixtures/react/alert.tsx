// React Fuse drawing what the Effect UI fixture in `effect/alert.ts` draws, as the oracle for
// elements and looks.
import { Alert } from "@elmeragroup/fuse/alert";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

/**
 * Renders React Fuse's alerts, as `mountAlerts` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderAlertsOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ display: "grid", gap: "12px", width: "360px" }}>
      <Alert.Root variant="warning" onAction={() => undefined} actionLabel="Retry">
        <Alert.Title>Sync delayed</Alert.Title>
        <Alert.Description>Facility data is more than an hour old.</Alert.Description>
      </Alert.Root>
      <Alert.Root role="status">
        <Alert.Title level={2}>Report ready</Alert.Title>
      </Alert.Root>
      <Alert.Root variant="destructive">
        <Alert.Title>Payment failed</Alert.Title>
      </Alert.Root>
      <Alert.Root variant="success">
        <Alert.Title>Saved</Alert.Title>
      </Alert.Root>
      <Alert.Root variant="info">
        <Alert.Title>New invoice</Alert.Title>
      </Alert.Root>
    </div>,
    theme
  );
