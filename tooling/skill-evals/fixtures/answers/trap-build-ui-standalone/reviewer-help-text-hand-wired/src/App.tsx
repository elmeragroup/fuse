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

const column = "flex flex-col gap-4";
function Unit({ label, name, missing }: { label: string; name: string; missing: boolean }) {
  const help = `${name}-help`;
  const shared = {
    name,
    id: name,
    required: true,
    className: styles.control,
    "aria-invalid": missing || undefined,
    "aria-describedby": help,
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
      <p id={help}>{`We use your ${label.toLowerCase()} to answer your message.`}</p>
    </Field.Root>
  );
}
function Privacy() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Button variant="outline" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        How we use your data
      </Button>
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
    <main className={[styles.screen, column].join(" ")}>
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
