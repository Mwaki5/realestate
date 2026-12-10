"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Receipt } from "lucide-react";
import { createPayment } from "@/actions/payments";
import { initialActionState } from "@/lib/action-state";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { formatCurrency, monthOptions } from "@/lib/format";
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

export type ActiveLeaseOption = {
  id: string;
  tenantName: string;
  unitNumber: string;
  propertyName: string;
  rentAmount: number;
};

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function PaymentFormModal({
  leases,
  defaultMonth,
}: {
  leases: ActiveLeaseOption[];
  defaultMonth: string;
}) {
  const [open, setOpen] = useState(false);
  const disabled = leases.length === 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={primaryButtonClass}
        title={disabled ? "Create an active lease first" : undefined}
      >
        <Receipt className="h-4 w-4" />
        Record payment
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record payment"
        description="Payments must be attached to an active lease."
      >
        {open ? (
          <PaymentForm
            leases={leases}
            defaultMonth={defaultMonth}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function PaymentForm({
  leases,
  defaultMonth,
  onDone,
}: {
  leases: ActiveLeaseOption[];
  defaultMonth: string;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(createPayment, initialActionState);
  const [leaseId, setLeaseId] = useState("");
  const [amount, setAmount] = useState("");

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};
  const months = monthOptions(18);
  const selectedLease = leases.find((lease) => lease.id === leaseId);

  function handleLeaseChange(value: string) {
    setLeaseId(value);
    const lease = leases.find((item) => item.id === value);
    if (lease) setAmount(String(lease.rentAmount));
  }

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />

      <Field
        label="Active lease"
        htmlFor="leaseId"
        error={errors.leaseId}
        required
      >
        <select
          id="leaseId"
          name="leaseId"
          value={leaseId}
          onChange={(event) => handleLeaseChange(event.target.value)}
          className={cn(inputClass, errors.leaseId && "border-rose-300")}
          required
        >
          <option value="" disabled>
            Select a tenant / unit
          </option>
          {leases.map((lease) => (
            <option key={lease.id} value={lease.id}>
              {lease.tenantName} — {lease.propertyName} · {lease.unitNumber} (
              {formatCurrency(lease.rentAmount)}/mo)
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Amount (USD)"
          htmlFor="amount"
          error={errors.amount}
          hint={selectedLease ? `Rent ${formatCurrency(selectedLease.rentAmount)}` : undefined}
          required
        >
          <input
            id="amount"
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="1450"
            className={cn(inputClass, errors.amount && "border-rose-300")}
            required
          />
        </Field>

        <Field
          label="Month"
          htmlFor="monthFor"
          error={errors.monthFor}
          required
        >
          <select
            id="monthFor"
            name="monthFor"
            defaultValue={defaultMonth}
            className={cn(inputClass, errors.monthFor && "border-rose-300")}
          >
            {months.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Payment date"
          htmlFor="paymentDate"
          error={errors.paymentDate}
          required
        >
          <input
            id="paymentDate"
            name="paymentDate"
            type="date"
            defaultValue={toIsoDate(new Date())}
            className={cn(inputClass, errors.paymentDate && "border-rose-300")}
            required
          />
        </Field>

        <Field
          label="Method"
          htmlFor="method"
          error={errors.method}
          required
        >
          <select
            id="method"
            name="method"
            defaultValue="BANK_TRANSFER"
            className={cn(inputClass, errors.method && "border-rose-300")}
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        label="Reference"
        htmlFor="reference"
        error={errors.reference}
        hint="Optional"
      >
        <input
          id="reference"
          name="reference"
          type="text"
          placeholder="Bank transaction / receipt number"
          className={cn(inputClass, errors.reference && "border-rose-300")}
          autoComplete="off"
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Recording…">Record payment</SubmitButton>
      </div>
    </form>
  );
}
