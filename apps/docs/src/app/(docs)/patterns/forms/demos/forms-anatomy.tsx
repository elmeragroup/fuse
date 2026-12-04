"use client";

import { useState } from "react";

import { Button } from "@elmeragroup/fuse/button";
import { Form } from "@elmeragroup/fuse/form";
import type { FormProps } from "@elmeragroup/fuse/form";
import { TextField } from "@elmeragroup/fuse/text-field";

import { AnatomyMarker } from "../../../../../components/patterns/anatomy-marker";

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
      {/* The markers number the parts the page lists under the demo, in the gutter at the start. */}
      <div className="max-w-sm flex flex-col gap-4 ps-10">
        <div className="relative">
          <AnatomyMarker n={1} />
          <TextField label="Full name" name="name" defaultValue="Kari Nordmann" />
        </div>
        <div className="relative">
          <AnatomyMarker n={2} at="bottom" />
          <TextField
            label="Email"
            name="email"
            defaultValue="kari@example.no"
            description="We send the confirmation here."
          />
        </div>
        <div className="relative">
          <AnatomyMarker n={3} at="bottom" />
          <TextField
            label="Meter point ID"
            name="meterPoint"
            filter="numeric"
            defaultValue="70705750001234"
          />
        </div>
        <div className="relative">
          <AnatomyMarker n={4} />
          <TextField label="Phone (optional)" name="phone" filter="numeric" />
        </div>
        <div className="relative flex gap-2">
          <AnatomyMarker n={5} at="middle" />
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
