"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  DoorOpen,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { logout } from "@/actions/auth";
import type { SessionUser } from "@/lib/auth/session";
import { cn } from "@/lib/format";

const navigation = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/properties", label: "Properties", icon: Building2 },
  { href: "/units", label: "Units", icon: DoorOpen },
  { href: "/tenants", label: "Tenants", icon: Users },
  { href: "/leases", label: "Leases", icon: FileText },
  { href: "/payments", label: "Payments", icon: Wallet },
  { href: "/expenses", label: "Expenses", icon: ReceiptText },
];

const adminNavigation = [
  { href: "/super-admin/owners", label: "Rental owners", icon: ShieldCheck },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({
  user,
  onNavigate,
  tone = "dark",
}: {
  user: SessionUser;
  onNavigate?: () => void;
  tone?: "dark" | "light";
}) {
  const pathname = usePathname();
  const items = user.role === "SUPER_ADMIN" ? adminNavigation : navigation;

  return (
    <nav
      className={cn(
        "flex-1",
        tone === "dark"
          ? "space-y-1 px-3 py-6"
          : "flex min-w-0 items-center justify-center gap-1",
      )}
      aria-label="Main navigation"
    >
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center rounded-lg text-sm font-medium transition-colors",
              tone === "dark"
                ? "gap-3 px-3 py-2.5"
                : "gap-2 whitespace-nowrap px-2.5 py-2",
              tone === "dark"
                ? active
                  ? "bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-400/25"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                : active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon
              className={cn(
                "h-5 w-5 shrink-0",
                tone === "dark"
                  ? active
                    ? "text-indigo-300"
                    : "text-slate-500 group-hover:text-slate-300"
                  : active
                    ? "text-indigo-600"
                    : "text-slate-400 group-hover:text-slate-600",
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-950/40">
        <Building2 className="h-5 w-5 text-white" />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "text-base font-semibold tracking-tight",
            tone === "dark" ? "text-white" : "text-slate-900",
          )}
        >
          Rently
        </span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Rental management
        </span>
      </span>
    </Link>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function AccountPanel({ user }: { user: SessionUser }) {
  return (
    <div className="border-t border-white/5 p-4">
      <div className="rounded-xl bg-white/5 p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-100">
              {user.name}
            </p>
            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
            {user.role}
          </span>
          <form action={logout}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function DesktopAccount({ user }: { user: SessionUser }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-l border-slate-200 pl-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
        {initials(user.name)}
      </div>
      <div className="min-w-0">
        <p className="max-w-48 truncate text-xs font-semibold text-slate-800">
          {user.name}
        </p>
        <p className="max-w-48 truncate text-[10px] text-slate-500">
          {user.email}
        </p>
      </div>
      <span className="hidden rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-semibold uppercase text-indigo-700 sm:inline-flex">
        {user.role.toLowerCase()}
      </span>
      <form action={logout}>
        <button
          type="submit"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export function Sidebar({ user }: { user: SessionUser }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Desktop top navigation */}
      <header className="sticky top-0 z-40 ml-64 hidden h-16 border-b border-slate-200 bg-white/95 backdrop-blur lg:block">
        <div className="flex h-full items-center justify-end px-6 lg:px-8">
          <DesktopAccount user={user} />
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/5 bg-slate-950 lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-white/5 px-6">
          <Brand />
        </div>
        <NavLinks user={user} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Brand tone="light" />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="Open navigation menu"
        >
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="animate-overlay absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          />
          <div className="animate-modal absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-slate-950 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/5 px-4">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks
              user={user}
              onNavigate={() => setMobileOpen(false)}
            />
            <AccountPanel user={user} />
          </div>
        </div>
      ) : null}
    </>
  );
}
