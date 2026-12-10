"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Pencil, Plus } from "lucide-react";
import { createProperty, updateProperty } from "@/actions/properties";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { Modal } from "@/components/ui/Modal";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useSuccessRefresh } from "@/components/ui/useSuccessRefresh";
import {
  iconButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";

export type PropertyModalData = {
  id: string;
  name: string;
  address: string;
  description: string | null;
};

export function PropertyFormModal({
  property,
  variant = "primary",
}: {
  property?: PropertyModalData;
  variant?: "primary" | "icon";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={variant === "icon" ? iconButtonClass : primaryButtonClass}
        aria-label={property ? `Edit ${property.name}` : "Add property"}
        title={property ? "Edit property" : undefined}
      >
        {variant === "icon" ? (
          <Pencil className="h-4 w-4" />
        ) : property ? (
          <>
            <Pencil className="h-4 w-4" />
            Edit property
          </>
        ) : (
          <>
            <Plus className="h-4 w-4" />
            Add property
          </>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={property ? "Edit property" : "Add property"}
        description={
          property
            ? "Update the property details shown across the portfolio."
            : "Create a property, then add its units."
        }
      >
        {open ? (
          <PropertyForm property={property} onDone={() => setOpen(false)} />
        ) : null}
      </Modal>
    </>
  );
}

function PropertyForm({
  property,
  onDone,
}: {
  property?: PropertyModalData;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    property ? updateProperty : createProperty,
    initialActionState,
  );

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      {property ? <input type="hidden" name="id" value={property.id} /> : null}
      <FormAlert state={state} />

      <Field label="Property name" htmlFor="name" error={errors.name} required>
        <input
          id="name"
          name="name"
          type="text"
          defaultValue={property?.name ?? ""}
          placeholder="e.g. Riverside Apartments"
          className={cn(inputClass, errors.name && "border-rose-300")}
          autoComplete="off"
          required
        />
      </Field>

      <Field label="Address" htmlFor="address" error={errors.address} required>
        <input
          id="address"
          name="address"
          type="text"
          defaultValue={property?.address ?? ""}
          placeholder="128 Riverside Drive, Austin, TX"
          className={cn(inputClass, errors.address && "border-rose-300")}
          autoComplete="off"
          required
        />
      </Field>

      <Field
        label="Description"
        htmlFor="description"
        error={errors.description}
        hint="Optional"
      >
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={property?.description ?? ""}
          placeholder="Amenities, neighbourhood notes, management details…"
          className={cn(
            inputClass,
            "resize-none",
            errors.description && "border-rose-300",
          )}
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Saving…">
          {property ? "Save changes" : "Add property"}
        </SubmitButton>
      </div>
    </form>
  );
}
