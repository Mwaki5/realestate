"use client";

import { useState } from "react";
import { useActionState } from "react";
import { LogOut } from "lucide-react";
import { terminateLease } from "@/actions/leases";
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

export function TerminateLeaseModal({
  leaseId,
  tenantName,
  unitLabel,
  depositHeld,
}: {
  leaseId: string;
  tenantName: string;
  unitLabel: string;
  depositHeld: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
      >
        <LogOut className="h-3.5 w-3.5" />
        End lease
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="End lease and settle deposit"
        description={`${tenantName} · ${unitLabel}`}
      >
        {open ? (
          <TerminationForm
            leaseId={leaseId}
            depositHeld={depositHeld}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function TerminationForm({
  leaseId,
  depositHeld,
  onDone,
}: {
  leaseId: string;
  depositHeld: number;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    terminateLease,
    initialActionState,
  );
  const [refundAmount, setRefundAmount] = useState(String(depositHeld));
  const [reason, setReason] = useState("");
  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};
  const refund = Number(refundAmount);
  const withheld = Number.isFinite(refund)
    ? Math.max(0, Math.round((depositHeld - refund) * 100) / 100)
    : 0;

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />
      <input type="hidden" name="id" value={leaseId} />
      <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Deposit held</p>
          <p className="mt-1 font-semibold text-slate-900">{formatCurrency(depositHeld)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Refund</p>
          <p className="mt-1 font-semibold text-emerald-700">{formatCurrency(Math.max(0, refund || 0))}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Withheld</p>
          <p className="mt-1 font-semibold text-amber-700">{formatCurrency(withheld)}</p>
        </div>
      </div>
      <Field label="Amount refunded (KSH)" htmlFor="refundAmount" error={errors.refundAmount} required>
        <input
          id="refundAmount"
          name="refundAmount"
          type="number"
          min="0"
          max={depositHeld}
          step="0.01"
          value={refundAmount}
          onChange={(event) => setRefundAmount(event.target.value)}
          className={cn(inputClass, errors.refundAmount && "border-rose-300")}
          required
        />
      </Field>
      {withheld > 0 ? (
        <Field label="Reason for deduction" htmlFor="reason" error={errors.reason} required>
          <textarea
            id="reason"
            name="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            className={cn(inputClass, "resize-y", errors.reason && "border-rose-300")}
            placeholder="Describe damage or other agreed deduction"
            required
          />
        </Field>
      ) : (
        <input type="hidden" name="reason" value="" />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Settlement date" htmlFor="transactionDate" error={errors.transactionDate} required>
          <input
            id="transactionDate"
            name="transactionDate"
            type="date"
            defaultValue={toIsoDate(new Date())}
            className={cn(inputClass, errors.transactionDate && "border-rose-300")}
            required
          />
        </Field>
        <Field label="Refund method" htmlFor="method" error={errors.method} required>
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
      <Field label="Refund reference" htmlFor="reference" error={errors.reference} hint="Optional">
        <input
          id="reference"
          name="reference"
          className={cn(inputClass, errors.reference && "border-rose-300")}
          autoComplete="off"
        />
      </Field>
      <p className="text-xs leading-relaxed text-slate-500">
        The refund and any deduction must account for the full deposit held. The unit will return to vacant after settlement.
      </p>
      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel="Ending lease…">End lease and settle</SubmitButton>
      </div>
    </form>
  );
}