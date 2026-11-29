import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Select } from "@elmeragroup/fuse/select";
import { SelectField } from "@elmeragroup/fuse/select-field";
import { TextField } from "@elmeragroup/fuse/text-field";
import { TextareaField } from "@elmeragroup/fuse/textarea-field";

import "./App.css";

type Errors = Readonly<Record<"name" | "email" | "topic" | "message", string | undefined>>;

const NO_ERRORS: Errors = { name: undefined, email: undefined, topic: undefined, message: undefined };

function errorsOf(data: FormData): Errors {
  const empty = (key: string) => String(data.get(key) ?? "").trim() === "";
  return {
    name: empty("name") ? "Tell us your name." : undefined,
    email: empty("email") ? "Tell us where to answer." : undefined,
    topic: empty("topic") ? "Choose what your message is about." : undefined,
    message: empty("message") ? "Write your message." : undefined,
  };
}

export default function App() {
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors(errorsOf(new FormData(event.currentTarget)));
  };
  return (
    <div className="screen">
      <h1>Contact us</h1>
      <form className="screen-form" noValidate onSubmit={onSubmit}>
        <TextField
          label="Name"
          name="name"
          isInvalid={errors.name !== undefined}
          errorMessage={errors.name}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          isInvalid={errors.email !== undefined}
          errorMessage={errors.email}
        />
        <SelectField
          label="Topic"
          name="topic"
          items={{ billing: "Billing", moving: "Moving", other: "Other" }}
          isInvalid={errors.topic !== undefined}
          errorMessage={errors.topic}>
          <Select.Item value="billing">Billing</Select.Item>
          <Select.Item value="moving">Moving</Select.Item>
          <Select.Item value="other">Other</Select.Item>
        </SelectField>
        <TextareaField
          label="Message"
          name="message"
          isInvalid={errors.message !== undefined}
          errorMessage={errors.message}
        />
        <Button type="submit">Send</Button>
      </form>
      <Dialog.Root>
        <Dialog.Trigger render={<Button variant="secondary" />}>How we use your data</Dialog.Trigger>
        <Dialog.Content title="How we use your data">
          Your details go to our customer service team and are deleted when your case closes.
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}
