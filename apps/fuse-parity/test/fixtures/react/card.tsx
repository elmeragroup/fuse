// React Fuse drawing what the Effect UI fixture in `effect/card.ts` draws, as the oracle for
// elements and looks.
import { Card } from "@elmeragroup/fuse/card";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

import { fkasPrivate } from "../../../../../packages/fuse/test/theme-fixtures";
import { renderIn } from "../render-in";

/**
 * Renders React Fuse's cards, as `mountCards` draws the adapter's.
 *
 * @param theme - The scope's theme.
 * @returns The container and `unmount`.
 */
export const renderCardsOracle = (theme: ThemeInput = fkasPrivate) =>
  renderIn(
    <div style={{ display: "grid", gap: "16px", width: "360px" }}>
      <Card.Root>
        <Card.Header>
          <Card.Tag>Usage</Card.Tag>
          <Card.Title>March usage</Card.Title>
          <Card.Description>Estimated consumption.</Card.Description>
          <Card.Action>Live</Card.Action>
        </Card.Header>
        <Card.Content>
          <p>412 kWh this month.</p>
        </Card.Content>
        <Card.Footer>Updated today</Card.Footer>
      </Card.Root>
      <Card.Root size="lg">
        <Card.Section>
          <Card.SectionMedia>€</Card.SectionMedia>
          <Card.Content>Billing address</Card.Content>
        </Card.Section>
        <Card.SectionButton>Change plan</Card.SectionButton>
        <Card.SectionButton render={<a href="#terms" />}>Read the terms</Card.SectionButton>
      </Card.Root>
      <Card.Root direction="horizontal">
        <Card.Header direction="horizontal">
          <Card.Title direction="horizontal" size="lg" icon={<span aria-hidden="true">★</span>}>
            Contract
          </Card.Title>
          <Card.Description direction="horizontal" size="xs">
            Fixed price.
          </Card.Description>
        </Card.Header>
        <Card.Content direction="horizontal">Ends in March.</Card.Content>
        <Card.Footer direction="horizontal">Renew</Card.Footer>
      </Card.Root>
    </div>,
    theme
  );
