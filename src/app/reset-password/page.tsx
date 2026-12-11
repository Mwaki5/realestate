import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { PasswordResetForm } from "@/components/auth/PasswordResetForm";
import { secondaryButtonClass } from "@/components/ui/styles";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Set a new password</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Choose a new password with at least 12 characters.
        </p>
        {token ? (
          <div className="mt-6">
            <PasswordResetForm token={token} />
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-slate-600">
              This reset link is missing or invalid. Ask the administrator to create a new link.
            </p>
            <Link href="/login" className={secondaryButtonClass}>
              Return to sign in
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}