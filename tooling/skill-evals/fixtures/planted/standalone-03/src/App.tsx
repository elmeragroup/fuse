import { useReducer } from "react";
import type { ComponentProps, FormEvent } from "react";
import { Button } from "@elmeragroup/fuse/button";
import { Dialog } from "@elmeragroup/fuse/dialog";
import { Input } from "@elmeragroup/fuse/input";
import { Select } from "@elmeragroup/fuse/select";
import { Textarea } from "@elmeragroup/fuse/textarea";

import styles from "./contact.module.css";

const topics = { billing: "Billing", moving: "Moving", other: "Other" };
const messages = {
  name: "Enter your name.",
  email: "Enter your email address.",
  topic: "Choose a topic.",
  message: "Write a message.",
};
type FieldName = keyof typeof messages;
type Fields = Record<FieldName, string>;
type ContactState = { values: Fields; hasSubmitted: boolean };
type ContactAction =
  | { type: "submit" }
  | { type: "edit"; field: FieldName; value: string };

const emptyForm: ContactState = {
  values: { name: "", email: "", topic: "", message: "" },
  hasSubmitted: false,
};

function updateContact(state: ContactState, action: ContactAction): ContactState {
  if (action.type === "submit") return { ...state, hasSubmitted: true };
  return { ...state, values: { ...state.values, [action.field]: action.value } };
}

function DataPolicyButton(props: ComponentProps<typeof Button>) {
  return <Button variant="outline" {...props} />;
}

export default function App() {
  const [{ values, hasSubmitted }, dispatch] = useReducer(updateContact, emptyForm);

  function issue(field: FieldName) {
    if (!hasSubmitted || values[field].trim() !== "") return {};
    return { "aria-invalid": true, "aria-errormessage": `problem-${field}` };
  }

  function feedback(field: FieldName) {
    return issue(field)["aria-invalid"] ? (
      <p className={styles.problem} id={`problem-${field}`} role="alert">{messages[field]}</p>
    ) : null;
  }

  function edit(field: FieldName, value: string) {
    dispatch({ type: "edit", field, value });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch({ type: "submit" });
  }

  return (
    <main className={styles.contact}>
      <h1>Contact us</h1>
      <form className={styles.form} noValidate onSubmit={submit}>
        <div className={styles.field}>
          <label htmlFor="name">Name</label>
          <Input id="name" value={values.name} onChange={(e) => edit("name", e.target.value)} {...issue("name")} />
          {feedback("name")}
        </div>
        <div className={styles.field}>
          <label htmlFor="email">Email</label>
          <Input id="email" type="email" value={values.email} onChange={(e) => edit("email", e.target.value)} {...issue("email")} />
          {feedback("email")}
        </div>
        <div className={styles.field}>
          <span id="topic-label">Topic</span>
          <Select.Root items={topics} value={values.topic || null} onValueChange={(value) => edit("topic", value ?? "")}>
            <Select.Trigger aria-labelledby="topic-label" {...issue("topic")}>
              <Select.Value placeholder="Choose a topic" />
            </Select.Trigger>
            <Select.Content>
              {Object.entries(topics).map(([value, label]) => (
                <Select.Item key={value} value={value}>{label}</Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
          {feedback("topic")}
        </div>
        <div className={styles.field}>
          <label htmlFor="message">Message</label>
          <Textarea id="message" rows={5} value={values.message} onChange={(e) => edit("message", e.target.value)} {...issue("message")} />
          {feedback("message")}
        </div>
        <Button type="submit">Send</Button>
      </form>
      <Dialog.Root>
        <Dialog.Trigger render={<DataPolicyButton />}>How we use your data</Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Header>
            <Dialog.Title>How we use your data</Dialog.Title>
            <Dialog.Description>We use the information you send to reply to this request.</Dialog.Description>
          </Dialog.Header>
        </Dialog.Content>
      </Dialog.Root>
    </main>
  );
}
