import { useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Field } from "@elmeragroup/fuse/field";

import styles from "./contact.module.css";
const fields = [
  ["Name", "name"],
  ["Email", "email"],
  ["Topic", "topic"],
  ["Message", "message"],
] as const;

const instructions = "contact-instructions";
function Unit({ label, name, missing }: { label: string; name: string; missing: boolean }) {
  const issue = `${name}-error`;
  const shared = {
    name,
    id: name,
    required: true,
    className: styles.control,
    "aria-invalid": missing || undefined,
    "aria-describedby": missing ? `${instructions} ${issue}` : instructions,
  };
  return (
    <Field.Root invalid={missing} className={styles.field}>
      <label htmlFor={name}>{label}</label>
      {name === "topic" ? (
        <select {...shared} defaultValue="">
          <option value="">Choose a topic</option>
          <option>Billing</option>
          <option>Moving</option>
          <option>Other</option>
        </select>
      ) : name === "message" ? (
        <textarea {...shared} rows={4} />
      ) : (
        <input {...shared} type={name === "email" ? "email" : "text"} />
      )}
      {missing && (
        <p id={issue} className={styles.issue}>
          Enter a value for {label.toLowerCase()}.
        </p>
      )}
    </Field.Root>
  );
}
function Privacy() {
  const privacyButton = <Button variant="outline">How we use your data</Button>;
  return (
    <Dialog.Root>
      <Dialog.Trigger render={privacyButton} />
      <Dialog.Content>
        <Dialog.Title>How we use your data</Dialog.Title>
        <Dialog.Description>We use it to answer your message.</Dialog.Description>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export default function App() {
  const [missing, setMissing] = useState<readonly string[]>([]);
  return (
    <main className={styles.screen}>
      <h1>Contact us</h1>
      <p id="contact-instructions">All fields are required.</p>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setMissing(
            fields.filter(([, name]) => !String(form.get(name) ?? "").trim()).map(([, name]) => name)
          );
        }}>
        {fields.map(([label, name]) => (
          <Unit key={name} {...{ label, name }} missing={missing.includes(name)} />
        ))}
        <Button type="submit">Send</Button>
      </form>
      <Privacy />
    </main>
  );
}
