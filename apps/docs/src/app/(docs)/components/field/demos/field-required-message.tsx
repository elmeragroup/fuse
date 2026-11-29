"use client";

import { useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Field } from "@elmeragroup/fuse/field";
import { Form } from "@elmeragroup/fuse/form";
import { Input } from "@elmeragroup/fuse/input";

export function FieldRequiredMessage() {
  const [status, setStatus] = useState("");

  return (
    <Form
      onFormSubmit={(values) => {
        setStatus(`Receipts go to ${String(values.email)}.`);
      }}>
      <div className="flex flex-col gap-4">
        {/* `onSubmit` keeps this message on submit when the `Form` validates on blur. */}
        <Field.Root
          name="email"
          validationMode="onSubmit"
          validate={(value) => (value === "" ? "Enter the email for your receipts." : null)}>
          <Field.Label>Email</Field.Label>
          <Input type="email" required />
          {/* No `match`, so the browser's message for an invalid email still shows. */}
          <Field.Error />
        </Field.Root>
        <Button type="submit" className="self-start">
          Save
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      </div>
    </Form>
  );
}
