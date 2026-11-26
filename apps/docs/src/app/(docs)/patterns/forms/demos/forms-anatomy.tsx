"use client";

import { useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Form } from "@elmeragroup/fuse/form";
import type { FormProps } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";

type Move = { name: string; email: string; meterPoint: string; phone: string };

// Stands in for a schema library or a server: a Norwegian meter point ID has 18 digits.
function validate(move: Move): FormProps["errors"] {
  return move.meterPoint.length === 18 ? {} : { meterPoint: "Enter all 18 digits of the meter point ID." };
}

export function FormsAnatomy() {
  const [errors, setErrors] = useState<FormProps["errors"]>({});
  const [status, setStatus] = useState("");

  return (
    <Form<Move>
      errors={errors}
      onFormSubmit={(move) => {
        const next = validate(move);
        setErrors(next);
        setStatus(Object.keys(next ?? {}).length === 0 ? "Move confirmed." : "");
      }}>
      <div className="max-w-sm flex flex-col gap-4">
        <TextField label="Full name" name="name" defaultValue="Kari Nordmann" />
        <TextField
          label="Email"
          name="email"
          defaultValue="kari@example.no"
          description="We send the confirmation here."
        />
        <TextField label="Meter point ID" name="meterPoint" filter="numeric" defaultValue="70705750001234" />
        <TextField label="Phone (optional)" name="phone" filter="numeric" />
        <div className="flex gap-2">
          <Button type="submit">Confirm move</Button>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </div>
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      </div>
    </Form>
  );
}
