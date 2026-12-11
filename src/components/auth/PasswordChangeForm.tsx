"use client";

import { useActionState } from "react";
import { changeOwnerPassword } from "@/actions/password";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";
import { inputClass } from "@/components/ui/styles";

export function PasswordChangeForm() {
  const [state, formAction] = useActionState(
    changeOwnerPassword,
    initialActionState,
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />
      <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword} required>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          className={cn(inputClass, errors.currentPassword && "border-rose-300")}
          required
        />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={errors.newPassword} hint="At least 12 characters" required>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          className={cn(inputClass, errors.newPassword && "border-rose-300")}
          required
        />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword} required>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          className={cn(inputClass, errors.confirmPassword && "border-rose-300")}
          required
        />
      </Field>
      <div className="border-t border-slate-100 pt-4">
        <SubmitButton pendingLabel="Updating password…">Update password</SubmitButton>
      </div>
    </form>
  );
}