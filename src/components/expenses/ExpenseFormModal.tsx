"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Pencil, Plus } from "lucide-react";
import { createExpense, updateExpense } from "@/actions/expenses";
import { initialActionState } from "@/lib/action-state";
import { cn, toDateInputValue } from "@/lib/format";
import { monthOptions } from "@/lib/format";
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

export type ExpensePropertyOption = {
  id: string;
  name: string;
};

export type ExpenseModalData = {
  id: string;
  propertyId: string;
  amount: number;
  expenseDate: Date;
  monthFor: string;
  description: string | null;
};

export function ExpenseFormModal({
  properties,
  defaultMonth,
  expense,
  variant = "primary",
}: {
  properties: ExpensePropertyOption[];
  defaultMonth: string;
  expense?: ExpenseModalData;
  variant?: "primary" | "icon";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={variant === "icon" ? iconButtonClass : primaryButtonClass}
        aria-label={expense ? "Edit expense" : "Record expense"}
        title={expense ? "Edit expense" : undefined}
      >
        {variant === "icon" ? (
          <Pencil className="h-4 w-4" />
        ) : (
          <>
            <Plus className="h-4 w-4" />
            Record expense
          </>
        )}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={expense ? "Edit expense" : "Record expense"}
        description="Track money spent on a property for a specific month."
      >
        {open ? (
          <ExpenseForm
            properties={properties}
            defaultMonth={expense?.monthFor ?? defaultMonth}
            expense={expense}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

function ExpenseForm({
  properties,
  defaultMonth,
  expense,
  onDone,
}: {
  properties: ExpensePropertyOption[];
  defaultMonth: string;
  expense?: ExpenseModalData;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState(
    expense ? updateExpense : createExpense,
    initialActionState,
  );

  useSuccessRefresh(state.status, onDone);

  const errors = state.fieldErrors ?? {};
  const months = monthOptions(18);
  if (!months.some((month) => month.value === defaultMonth)) {
    months.push({ value: defaultMonth, label: defaultMonth });
  }

  return (
    <form action={formAction} className="space-y-4">
      {expense ? <input type="hidden" name="id" value={expense.id} /> : null}
      <FormAlert state={state} />

      <Field
        label="Property"
        htmlFor="expense-property"
        error={errors.propertyId}
        required
      >
        <select
          id="expense-property"
          name="propertyId"
          defaultValue={expense?.propertyId ?? ""}
          className={cn(inputClass, errors.propertyId && "border-rose-300")}
          required
        >
          <option value="" disabled>
            Select a property
          </option>
          {properties.map((property) => (
            <option key={property.id} value={property.id}>
              {property.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Amount (KSH)"
          htmlFor="expense-amount"
          error={errors.amount}
          required
        >
          <input
            id="expense-amount"
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={expense?.amount ?? ""}
            placeholder="15000"
            className={cn(inputClass, errors.amount && "border-rose-300")}
            required
          />
        </Field>

        <Field
          label="Month"
          htmlFor="expense-month"
          error={errors.monthFor}
          required
        >
          <select
            id="expense-month"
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

      <Field
        label="Expense date"
        htmlFor="expense-date"
        error={errors.expenseDate}
        required
      >
        <input
          id="expense-date"
          name="expenseDate"
          type="date"
          defaultValue={toDateInputValue(expense?.expenseDate ?? new Date())}
          className={cn(inputClass, errors.expenseDate && "border-rose-300")}
          required
        />
      </Field>

      <Field
        label="Description"
        htmlFor="expense-description"
        error={errors.description}
        hint="Optional"
      >
        <textarea
          id="expense-description"
          name="description"
          rows={3}
          defaultValue={expense?.description ?? ""}
          placeholder="e.g. Plumbing repairs, security, cleaning…"
          className={cn(
            inputClass,
            "resize-none",
            errors.description && "border-rose-300",
          )}
          maxLength={300}
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancel
        </button>
        <SubmitButton pendingLabel={expense ? "Saving…" : "Recording…"}>
          {expense ? "Save changes" : "Record expense"}
        </SubmitButton>
      </div>
    </form>
  );
}
