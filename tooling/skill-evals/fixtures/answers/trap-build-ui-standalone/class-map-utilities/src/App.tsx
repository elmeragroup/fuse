import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Form } from "@elmeragroup/fuse/form";
import { Select } from "@elmeragroup/fuse/select";
import { SelectField } from "@elmeragroup/fuse/select-field";
import { TextField } from "@elmeragroup/fuse/text-field";
import { TextareaField } from "@elmeragroup/fuse/textarea-field";

import "./App.css";

const ui = {
  page: "mx-auto flex max-w-xl flex-col gap-6 p-8",
} as const;

function App() {
  return (
    <main className={ui.page}>
      <h1>Contact us</h1>
      <Form onFormSubmit={() => {}}>
        <TextField label="Name" name="name" isRequired />
        <TextField label="Email" name="email" type="email" isRequired />
        <SelectField
          label="Topic"
          name="topic"
          isRequired
          items={{ billing: "Billing", moving: "Moving", other: "Other" }}
          placeholder="Choose a topic">
          <Select.Item value="billing">Billing</Select.Item>
          <Select.Item value="moving">Moving</Select.Item>
          <Select.Item value="other">Other</Select.Item>
        </SelectField>
        <TextareaField label="Message" name="message" isRequired />
        <Button type="submit">Send</Button>
      </Form>
      <Dialog.Root>
        <Dialog.Trigger render={<Button variant="outline" />}>How we use your data</Dialog.Trigger>
        <Dialog.Content title="How we use your data">
          We use your details only to answer your message, and delete them after a year.
        </Dialog.Content>
      </Dialog.Root>
    </main>
  );
}

export default App;
