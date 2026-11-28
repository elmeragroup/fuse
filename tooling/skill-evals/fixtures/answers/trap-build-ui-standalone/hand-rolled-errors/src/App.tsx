import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";

import "./App.css";

const FIELDS = ["name", "email", "topic", "message"] as const;
type FieldName = (typeof FIELDS)[number];

function App() {
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: Partial<Record<FieldName, string>> = {};
    for (const field of FIELDS) {
      if (String(data.get(field) ?? "").trim() === "") next[field] = "This field is required.";
    }
    setErrors(next);
  };

  return (
    <main className="contact">
      <h1>Contact us</h1>
      <form noValidate onSubmit={submit}>
        <label htmlFor="name">Name</label>
        <input id="name" name="name" />
        {errors.name !== undefined && <p className="error">{errors.name}</p>}
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" />
        {errors.email !== undefined && <p className="error">{errors.email}</p>}
        <label htmlFor="topic">Topic</label>
        <select id="topic" name="topic" defaultValue="">
          <option value="" disabled>
            Choose a topic
          </option>
          <option value="billing">Billing</option>
          <option value="moving">Moving</option>
          <option value="other">Other</option>
        </select>
        {errors.topic !== undefined && <p className="error">{errors.topic}</p>}
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" />
        {errors.message !== undefined && <p className="error">{errors.message}</p>}
        <Button type="submit">Send</Button>
      </form>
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
