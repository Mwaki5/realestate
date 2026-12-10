import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { OwnerRegistrationForm } from "@/components/auth/OwnerRegistrationForm";
import { getSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Register as a rental owner" };

export default async function RegisterPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "SUPER_ADMIN" ? "/super-admin/owners" : "/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <Link href="/login" className="mb-6 inline-flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600">
            <Building2 className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-semibold text-slate-900">Rently</span>
        </Link>

        <section className="card p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Register as a rental owner
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Submit your details to request access. A super admin must approve
            your account before you can sign in.
          </p>
          <div className="mt-6">
            <OwnerRegistrationForm />
          </div>
        </section>

        <p className="mt-5 text-center text-sm text-slate-500">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-500"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
