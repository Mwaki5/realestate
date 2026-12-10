"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Pencil, Plus } from "lucide-react";
import { createTenant, updateTenant } from "@/actions/tenants";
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

export type TenantModalData = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  idNumber: string | null;
};

export function TenantFormModal({
  tenant,
  variant = "primary",
}: {
  tenant?: TenantModalData;
  variant?: "primary" | "icon";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={variant === "icon" ? iconButtonClass : primaryButtonClass}
        aria-label={tenant ? `Edit ${tenant.fullName}` : "Add tenant"}
        title={tenant ? "Edit tenant" : undefined}
      >
        {variant === "icon" ? (
          <Pencil className="h-4 w-4" />
        ) : tenant ? (
          <>
            <Pencil className="h-4 w-4" />
            Edit tenant
          </>
        ) : (
          <>
            <Plus className="h-4 w-4" />
            Add tenant
          </>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={tenant ? "Edit tenant" : "Add tenant"}
        description={
          tenant
            ? "Keep contact details current so statements reach the right person."
            : "Add a tenant to the directory before assigning a lease."
        }
      >
        {open ? (
          <TenantForm tenant={tenant} onDone={() => setOpen(false)} />
        ) : null}
      </Modal>
    </>
  );
}

function TenantForm({
  tenant,
  onDone,
}: {
  tenant?: TenantModalData;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    tenant ? updateTenant : createTenant,
    initialActionState,
  );

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      {tenant ? <input type="hidden" name="id" value={tenant.id} /> : null}
      <FormAlert state={state} />

      <Field
        label="Full name"
        htmlFor="fullName"
        error={errors.fullName}
        required
      >
        <input
          id="fullName"
          name="fullName"
          type="text"
          defaultValue={tenant?.fullName ?? ""}
          placeholder="e.g. Sarah Mitchell"
          className={cn(inputClass, errors.fullName && "border-rose-300")}
          autoComplete="off"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="email" error={errors.email} required>
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={tenant?.email ?? ""}
            placeholder="tenant@example.com"
            className={cn(inputClass, errors.email && "border-rose-300")}
            autoComplete="off"
            required
          />
        </Field>

        <Field label="Phone" htmlFor="phone" error={errors.phone} required>
          <input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={tenant?.phone ?? ""}
            placeholder="(512) 555-0142"
            className={cn(inputClass, errors.phone && "border-rose-300")}
            autoComplete="off"
            required
          />
        </Field>
      </div>

      <Field
        label="ID / passport number"
        htmlFor="idNumber"
        error={errors.idNumber}
        hint="Optional"
      >
        <input
          id="idNumber"
          name="idNumber"
          type="text"
          defaultValue={tenant?.idNumber ?? ""}
          placeholder="TX-DL-482193"
          className={cn(inputClass, errors.idNumber && "border-rose-300")}
          autoComplete="off"
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Saving…">
          {tenant ? "Save changes" : "Add tenant"}
        </SubmitButton>
      </div>
    </form>
  );
}
