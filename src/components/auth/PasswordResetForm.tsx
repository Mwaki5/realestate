"use client";

import { useActionState } from "react";
import { completePasswordReset } from "@/actions/password";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";
import { inputClass } from "@/components/ui/styles";

export function PasswordResetForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(
    completePasswordReset,
    initialActionState,
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert state={state} />
      <input type="hidden" name="token" value={token} />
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
      <SubmitButton pendingLabel="Resetting password…" className="w-full">
        Set new password
      </SubmitButton>
    </form>
  );
}