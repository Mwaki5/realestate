"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Pencil, Plus } from "lucide-react";
import { createUnit, updateUnit } from "@/actions/units";
import { UNIT_STATUSES, UNIT_STATUS_LABELS, UNIT_TYPES } from "@/lib/constants";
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

export type UnitModalData = {
  id: string;
  unitNumber: string;
  type: string;
  rentAmount: number;
  status: string;
};

export function UnitFormModal({
  propertyId,
  propertyName,
  unit,
  variant = "secondary",
}: {
  propertyId: string;
  propertyName: string;
  unit?: UnitModalData;
  variant?: "primary" | "secondary" | "icon";
}) {
  const [open, setOpen] = useState(false);

  const label = unit ? `Edit unit ${unit.unitNumber}` : "Add unit";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          variant === "icon"
            ? iconButtonClass
            : variant === "primary"
              ? primaryButtonClass
              : secondaryButtonClass
        }
        aria-label={label}
        title={unit ? "Edit unit" : "Add unit"}
      >
        {unit ? (
          variant === "icon" ? (
            <Pencil className="h-4 w-4" />
          ) : (
            <>
              <Pencil className="h-4 w-4" />
              Edit unit
            </>
          )
        ) : (
          <>
            <Plus className="h-4 w-4" />
            Add unit
          </>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={unit ? `Edit unit ${unit.unitNumber}` : "Add unit"}
        description={`${propertyName} — unit details and availability.`}
      >
        {open ? (
          <UnitForm
            propertyId={propertyId}
            unit={unit}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function UnitForm({
  propertyId,
  unit,
  onDone,
}: {
  propertyId: string;
  unit?: UnitModalData;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    unit ? updateUnit : createUnit,
    initialActionState,
  );

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="propertyId" value={propertyId} />
      {unit ? <input type="hidden" name="id" value={unit.id} /> : null}
      <FormAlert state={state} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Unit number"
          htmlFor="unitNumber"
          error={errors.unitNumber}
          required
        >
          <input
            id="unitNumber"
            name="unitNumber"
            type="text"
            defaultValue={unit?.unitNumber ?? ""}
            placeholder="e.g. A101"
            className={cn(inputClass, errors.unitNumber && "border-rose-300")}
            autoComplete="off"
            required
          />
        </Field>

        <Field label="Unit type" htmlFor="type" error={errors.type} required>
          <select
            id="type"
            name="type"
            defaultValue={unit?.type ?? "1BR"}
            className={cn(inputClass, errors.type && "border-rose-300")}
          >
            {UNIT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Monthly rent (USD)"
          htmlFor="rentAmount"
          error={errors.rentAmount}
          required
        >
          <input
            id="rentAmount"
            name="rentAmount"
            type="number"
            min="1"
            step="0.01"
            defaultValue={unit?.rentAmount ?? ""}
            placeholder="1450"
            className={cn(inputClass, errors.rentAmount && "border-rose-300")}
            required
          />
        </Field>

        {unit ? (
          <Field
            label="Status"
            htmlFor="status"
            error={errors.status}
            hint="Occupied is set automatically by leases"
            required
          >
            <select
              id="status"
              name="status"
              defaultValue={unit.status}
              className={cn(inputClass, errors.status && "border-rose-300")}
            >
              {UNIT_STATUSES.filter(
                (status) => status !== "OCCUPIED" || unit.status === "OCCUPIED",
              ).map((status) => (
                <option key={status} value={status}>
                  {UNIT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div>
            <span className="block text-[13px] font-semibold text-slate-700">
              Status
            </span>
            <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/10">
              New units start as Vacant. A lease marks them Occupied
              automatically.
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Saving…">
          {unit ? "Save changes" : "Add unit"}
        </SubmitButton>
      </div>
    </form>
  );
}
