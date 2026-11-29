import { Button } from "@elmeragroup/fuse/button";
import { Card } from "@elmeragroup/fuse/card";
import { Popover } from "@elmeragroup/fuse/popover";
import { ThemeScope } from "@elmeragroup/fuse/theme";
import type { ThemeInput } from "@elmeragroup/fuse/theme";

const movingTheme = { identity: "branded", brand: "tkas", segment: "company" } satisfies ThemeInput;

function AccountSummary() {
  return (
    <Card.Root>
      <Card.Header>
        <Card.Title level={2}>Your account</Card.Title>
        <Card.Description>Your next invoice is due on 15 December.</Card.Description>
      </Card.Header>
      <Card.Content>
        <Button>View invoices</Button>
      </Card.Content>
    </Card.Root>
  );
}

function MovingOffer() {
  return (
    <Card.Root>
      <ThemeScope theme={movingTheme}>
        <Card.Header>
          <Card.Title level={2}>Moving soon?</Card.Title>
          <Card.Description>Take your power deal with you, and get the first month free.</Card.Description>
        </Card.Header>
      </ThemeScope>
      <Card.Content>
        <ThemeScope theme={movingTheme}>
          <Popover.Root>
            <Popover.Trigger render={<Button variant="outline" />}>Offer details</Popover.Trigger>
            <Popover.Content>
              <Popover.Header>
                <Popover.Title>Offer details</Popover.Title>
                <Popover.Description>
                  The offer is for new addresses in Norway, for contracts signed before 31 January.
                </Popover.Description>
              </Popover.Header>
            </Popover.Content>
          </Popover.Root>
        </ThemeScope>
      </Card.Content>
    </Card.Root>
  );
}

function App() {
  return (
    <main className="max-w-2xl mx-auto flex flex-col gap-4 p-8">
      <h1 className="text-3xl font-semibold">My page</h1>
      <AccountSummary />
      <MovingOffer />
    </main>
  );
}

export default App;
