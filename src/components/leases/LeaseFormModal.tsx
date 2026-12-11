"use client";

import { useState } from "react";
import { useActionState } from "react";
import { FilePlus2 } from "lucide-react";
import { createLease } from "@/actions/leases";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { initialActionState } from "@/lib/action-state";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/format";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { Modal } from "@/components/ui/Modal";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useSuccessRefresh } from "@/components/ui/useSuccessRefresh";
import {
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";

export type VacantUnitOption = {
  id: string;
  unitNumber: string;
  type: string;
  rentAmount: number;
  propertyName: string;
};

export type TenantOption = {
  id: string;
  fullName: string;
  email: string;
};

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function LeaseFormModal({
  vacantUnits,
  tenants,
}: {
  vacantUnits: VacantUnitOption[];
  tenants: TenantOption[];
}) {
  const [open, setOpen] = useState(false);
  const disabled = vacantUnits.length === 0 || tenants.length === 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={primaryButtonClass}
        title={
          disabled
            ? "Add a vacant unit and a tenant before creating a lease"
            : undefined
        }
      >
        <FilePlus2 className="h-4 w-4" />
        New lease
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create lease"
        description="Only vacant units are available. Starting a lease marks the unit as occupied."
      >
        {open ? (
          <LeaseForm
            vacantUnits={vacantUnits}
            tenants={tenants}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function LeaseForm({
  vacantUnits,
  tenants,
  onDone,
}: {
  vacantUnits: VacantUnitOption[];
  tenants: TenantOption[];
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(createLease, initialActionState);
  const [unitId, setUnitId] = useState("");
  const [deposit, setDeposit] = useState("0");
  const [depositReceived, setDepositReceived] = useState("0");

  const today = new Date();
  const nextYear = new Date(
    today.getFullYear() + 1,
    today.getMonth(),
    today.getDate(),
  );

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};
  const selectedUnit = vacantUnits.find((unit) => unit.id === unitId);

  function handleUnitChange(value: string) {
    setUnitId(value);
    const unit = vacantUnits.find((item) => item.id === value);
    if (unit) {
      setDeposit(String(unit.rentAmount));
      setDepositReceived(String(unit.rentAmount));
    }
  }

  function handleDepositChange(value: string) {
    if (Number(depositReceived) === Number(deposit)) {
      setDepositReceived(value);
    }
    setDeposit(value);
  }

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />

      <Field
        label="Vacant unit"
        htmlFor="unitId"
        error={errors.unitId}
        required
        hint={`${vacantUnits.length} available`}
      >
        <select
          id="unitId"
          name="unitId"
          value={unitId}
          onChange={(event) => handleUnitChange(event.target.value)}
          className={cn(inputClass, errors.unitId && "border-rose-300")}
          required
        >
          <option value="" disabled>
            Select a vacant unit
          </option>
          {vacantUnits.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.propertyName} · {unit.unitNumber} ({unit.type}) —{" "}
              {formatCurrency(unit.rentAmount)}/mo
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Tenant"
        htmlFor="tenantId"
        error={errors.tenantId}
        required
      >
        <select
          id="tenantId"
          name="tenantId"
          defaultValue=""
          className={cn(inputClass, errors.tenantId && "border-rose-300")}
          required
        >
          <option value="" disabled>
            Select a tenant
          </option>
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>
              {tenant.fullName} — {tenant.email}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Start date"
          htmlFor="startDate"
          error={errors.startDate}
          required
        >
          <input
            id="startDate"
            name="startDate"
            type="date"
            defaultValue={toIsoDate(today)}
            className={cn(inputClass, errors.startDate && "border-rose-300")}
            required
          />
        </Field>

        <Field
          label="End date"
          htmlFor="endDate"
          error={errors.endDate}
          required
        >
          <input
            id="endDate"
            name="endDate"
            type="date"
            defaultValue={toIsoDate(nextYear)}
            className={cn(inputClass, errors.endDate && "border-rose-300")}
            required
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Security deposit (KSH)"
          htmlFor="depositAmount"
          error={errors.depositAmount}
          hint={selectedUnit ? `Rent ${formatCurrency(selectedUnit.rentAmount)}/mo` : undefined}
          required
        >
          <input
            id="depositAmount"
            name="depositAmount"
            type="number"
            min="0"
            step="0.01"
            value={deposit}
            onChange={(event) => handleDepositChange(event.target.value)}
            className={cn(inputClass, errors.depositAmount && "border-rose-300")}
            required
          />
        </Field>

        <Field
          label="Deposit received now (KSH)"
          htmlFor="depositReceivedAmount"
          error={errors.depositReceivedAmount}
          hint="Any remaining amount can be recorded later."
          required
        >
          <input
            id="depositReceivedAmount"
            name="depositReceivedAmount"
            type="number"
            min="0"
            max={deposit}
            step="0.01"
            value={depositReceived}
            onChange={(event) => setDepositReceived(event.target.value)}
            className={cn(inputClass, errors.depositReceivedAmount && "border-rose-300")}
            required
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Deposit receipt date" htmlFor="depositReceivedDate" required>
          <input
            id="depositReceivedDate"
            name="depositReceivedDate"
            type="date"
            defaultValue={toIsoDate(today)}
            className={inputClass}
            required
          />
        </Field>
        <Field label="Deposit payment method" htmlFor="depositMethod" required>
          <select
            id="depositMethod"
            name="depositMethod"
            defaultValue="BANK_TRANSFER"
            className={inputClass}
            required
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Deposit receipt reference" htmlFor="depositReference" hint="Optional">
        <input
          id="depositReference"
          name="depositReference"
          type="text"
          className={inputClass}
          autoComplete="off"
        />
      </Field>

      {selectedUnit ? (
        <div className="rounded-lg bg-indigo-50/70 px-3 py-2.5 text-xs leading-relaxed text-indigo-900 ring-1 ring-inset ring-indigo-100">
          <span className="font-semibold">
            {selectedUnit.propertyName} · Unit {selectedUnit.unitNumber}
          </span>{" "}
          will be marked as occupied and this lease will become active.
        </div>
      ) : null}

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Creating lease…">Create lease</SubmitButton>
      </div>
    </form>
  );
}
