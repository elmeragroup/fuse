import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Field } from "@elmeragroup/fuse/field";
import { Form } from "@elmeragroup/fuse/form";
import { Input } from "@elmeragroup/fuse/input";
import { Select } from "@elmeragroup/fuse/select";
import { SelectField } from "@elmeragroup/fuse/select-field";
import { TextareaField } from "@elmeragroup/fuse/textarea-field";

import "./App.css";

// The app's own classes, defined in App.css.
const column = "contact-column";
const actions = ["contact-actions"].join(" ");

export default function App() {
  return (
    <main className={column}>
      <h1>Contact us</h1>
      <Form className={column} onFormSubmit={() => {}}>
        <Field.Root name="name">
          <Field.Label>Name</Field.Label>
          <Input required />
          <Field.Error match="valueMissing">Enter your name.</Field.Error>
        </Field.Root>
        <Field.Root name="email">
          <Field.Label>Email</Field.Label>
          <Input type="email" required />
          <Field.Error match="valueMissing">Enter your email address.</Field.Error>
        </Field.Root>
        <SelectField
          label="Topic"
          name="topic"
          isRequired
          items={{ billing: "Billing", moving: "Moving", other: "Other" }}
          placeholder="Pick a topic">
          <Select.Item value="billing">Billing</Select.Item>
          <Select.Item value="moving">Moving</Select.Item>
          <Select.Item value="other">Other</Select.Item>
        </SelectField>
        <TextareaField label="Message" name="message" isRequired />
        <div className={actions}>
          <Button type="submit">Send</Button>
        </div>
      </Form>
      <Dialog.Root>
        <Dialog.Trigger render={<Button variant="link" />}>How we use your data</Dialog.Trigger>
        <Dialog.Content title="How we use your data">
          We read your message to answer it, and we never share it.
        </Dialog.Content>
      </Dialog.Root>
    </main>
  );
}
