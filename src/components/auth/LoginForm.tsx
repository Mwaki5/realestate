"use client";

import { useActionState } from "react";
import { Lock, LogIn, Mail } from "lucide-react";
import { login } from "@/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";
import { Field } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { inputClass } from "@/components/ui/styles";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(login, initialActionState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />

      <FormAlert state={state} />

      <Field label="Email" htmlFor="email" error={errors.email} required>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@rently.app"
            className={cn(inputClass, "pl-9", errors.email && "border-rose-300")}
            required
          />
        </div>
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password}
        required
      >
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            className={cn(
              inputClass,
              "pl-9",
              errors.password && "border-rose-300",
            )}
            required
          />
        </div>
      </Field>

      <SubmitButton pendingLabel="Signing in…" className="w-full">
        <LogIn className="h-4 w-4" />
        Sign in
      </SubmitButton>
    </form>
  );
}
