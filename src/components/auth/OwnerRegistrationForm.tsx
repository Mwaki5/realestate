"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Check, Lock, Mail, User, Building2 } from "lucide-react";
import { registerOwner } from "@/actions/auth";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { initialActionState } from "@/lib/action-state";
import { cn } from "@/lib/format";

export function OwnerRegistrationForm() {
  const [state, formAction] = useActionState(registerOwner, initialActionState);
  const errors = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <Check className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{state.message}</p>
        </div>
        <Link href="/login" className={cn(secondaryButtonClass, "w-full")}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormAlert state={state} />

      <Field label="Your name" htmlFor="name" error={errors.name} required>
        <div className="relative">
          <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="name"
            name="name"
            autoComplete="name"
            className={cn(inputClass, "pl-9", errors.name && "border-rose-300")}
            required
          />
        </div>
      </Field>

      <Field
        label="Rental business or portfolio name"
        htmlFor="businessName"
        error={errors.businessName}
        required
      >
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="businessName"
            name="businessName"
            autoComplete="organization"
            className={cn(
              inputClass,
              "pl-9",
              errors.businessName && "border-rose-300",
            )}
            required
          />
        </div>
      </Field>

      <Field label="Email" htmlFor="email" error={errors.email} required>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            className={cn(inputClass, "pl-9", errors.email && "border-rose-300")}
            required
          />
        </div>
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password}
        hint="At least 12 characters"
        required
      >
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            className={cn(
              inputClass,
              "pl-9",
              errors.password && "border-rose-300",
            )}
            required
          />
        </div>
      </Field>

      <Field
        label="Confirm password"
        htmlFor="confirmPassword"
        error={errors.confirmPassword}
        required
      >
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            className={cn(
              inputClass,
              "pl-9",
              errors.confirmPassword && "border-rose-300",
            )}
            required
          />
        </div>
      </Field>

      <SubmitButton pendingLabel="Submitting…" className={cn(primaryButtonClass, "w-full")}>
        Submit registration
      </SubmitButton>
    </form>
  );
}
