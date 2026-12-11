"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Banknote } from "lucide-react";
import { recordDepositReceipt } from "@/actions/leases";
import { initialActionState } from "@/lib/action-state";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/format";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { Modal } from "@/components/ui/Modal";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { useSuccessRefresh } from "@/components/ui/useSuccessRefresh";
import {
  inputClass,
  secondaryButtonClass,
} from "@/components/ui/styles";

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function DepositReceiptModal({
  leaseId,
  remaining,
}: {
  leaseId: string;
  remaining: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={remaining <= 0}
        className={cn(
          secondaryButtonClass,
          "px-2.5 py-1.5 text-xs",
        )}
        title={remaining <= 0 ? "The agreed deposit is fully received" : undefined}
      >
        <Banknote className="h-3.5 w-3.5" />
        Record deposit
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record deposit receipt"
        description={`${formatCurrency(remaining)} remains on the agreed security deposit.`}
      >
        {open ? (
          <DepositReceiptForm
            leaseId={leaseId}
            remaining={remaining}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function DepositReceiptForm({
  leaseId,
  remaining,
  onDone,
}: {
  leaseId: string;
  remaining: number;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    recordDepositReceipt,
    initialActionState,
  );
  const [amount, setAmount] = useState(String(remaining));
  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};
  const today = toIsoDate(new Date());

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />
      <input type="hidden" name="leaseId" value={leaseId} />
      <Field label="Amount received (KSH)" htmlFor="amount" error={errors.amount} required>
        <input
          id="amount"
          name="amount"
          type="number"
          min="0.01"
          max={remaining}
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className={cn(inputClass, errors.amount && "border-rose-300")}
          required
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Receipt date" htmlFor="transactionDate" error={errors.transactionDate} required>
          <input
            id="transactionDate"
            name="transactionDate"
            type="date"
            defaultValue={today}
            className={cn(inputClass, errors.transactionDate && "border-rose-300")}
            required
          />
        </Field>
        <Field label="Payment method" htmlFor="method" error={errors.method} required>
          <select
            id="method"
            name="method"
            defaultValue="BANK_TRANSFER"
            className={cn(inputClass, errors.method && "border-rose-300")}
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
      <Field label="Reference" htmlFor="reference" error={errors.reference} hint="Optional">
        <input
          id="reference"
          name="reference"
          className={cn(inputClass, errors.reference && "border-rose-300")}
          autoComplete="off"
        />
      </Field>
      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Recording…">Record deposit</SubmitButton>
      </div>
    </form>
  );
}