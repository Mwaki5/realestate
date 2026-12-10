import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Building2, Check, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/auth/session";
import { getSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in" };

const highlights = [
  "Role-aware dashboard with live occupancy and rent KPIs",
  "Leases, tenants and units kept in sync by transactions",
  "JWT sessions in httpOnly cookies, never in localStorage",
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  if (await getSession()) redirect("/");

  const params = await searchParams;
  const next = safeNextPath(params.next);

  return (
    <div className="grid min-h-screen bg-slate-100 lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/40">
            <Building2 className="h-5 w-5 text-white" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-semibold tracking-tight text-white">
              Rently
            </span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Rental management
            </span>
          </span>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
            Operations hub
          </p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">
            Property management, without the busywork.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            One place for your portfolio, tenants, leases and monthly rent
            collection.
          </p>

          <ul className="mt-8 space-y-3">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20">
                  <Check className="h-3 w-3 text-indigo-300" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-4 w-4 text-slate-600" />
          Protected by signed JWT sessions and hardened security headers.
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/20">
              <Building2 className="h-5 w-5 text-white" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-semibold tracking-tight text-slate-900">
                Rently
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Rental management
              </span>
            </span>
          </div>

          <div className="rounded-2xl bg-white p-8 shadow-xl ring-1 ring-slate-900/5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Sign in to manage your portfolio.
            </p>

            <div className="mt-6">
              <LoginForm next={next} />
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-xs text-slate-600 backdrop-blur">
            <p className="font-semibold text-slate-700">Seeded demo accounts</p>
            <div className="mt-1.5 grid gap-1 font-mono text-[11px] text-slate-500">
              <p>admin@rently.app · rently-admin-2026</p>
              <p>manager@rently.app · rently-manager-2026</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
