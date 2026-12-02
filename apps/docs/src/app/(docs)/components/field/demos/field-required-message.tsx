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
        <Field.Root name="email" requiredMessage="Enter the email for your receipts.">
          <Field.Label>Email</Field.Label>
          <Input type="email" required />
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
