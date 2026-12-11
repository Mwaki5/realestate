import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Change password" };

export default function PasswordSettingsPage() {
  return (
    <div>
      <PageHeader
        title="Change password"
        description="Update your sign-in password. You will need to sign in again on all devices."
      />
      <section className="card max-w-xl p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Password security</h2>
            <p className="mt-0.5 text-xs text-slate-500">Use at least 12 characters.</p>
          </div>
        </div>
        <PasswordChangeForm />
      </section>
    </div>
  );
}