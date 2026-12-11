import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Building2,
  CalendarClock,
  Gauge,
  Receipt,
  ReceiptText,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  currentMonthKey,
  daysFromNow,
  formatCurrency,
  formatDate,
  formatMonth,
  initials,
} from "@/lib/format";
import {
  PAYMENT_METHOD_LABELS,
  isPaymentMethod,
} from "@/lib/constants";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { requireOwnerSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { absolute: "Dashboard · Rently" } };

export default async function DashboardPage() {
  const { ownerId } = await requireOwnerSession();
  const month = currentMonthKey();
  const in90Days = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  const [
    propertyCount,
    units,
    monthAggregate,
    recentPayments,
    expiringLeases,
    monthExpenses,
  ] = await Promise.all([
      prisma.property.count({ where: { ownerId } }),
      prisma.unit.findMany({
        where: { property: { ownerId } },
        select: { status: true, rentAmount: true },
      }),
      prisma.payment.aggregate({
        where: {
          monthFor: month,
          lease: { unit: { property: { ownerId } } },
        },
        _sum: { amount: true },
      }),
      prisma.payment.findMany({
        where: { lease: { unit: { property: { ownerId } } } },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        take: 6,
        include: {
          lease: {
            include: {
              tenant: { select: { fullName: true } },
              unit: {
                select: {
                  unitNumber: true,
                  property: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
      prisma.lease.findMany({
        where: {
          isActive: true,
          endDate: { gte: new Date(), lte: in90Days },
          unit: { property: { ownerId } },
        },
        orderBy: { endDate: "asc" },
        take: 5,
        include: {
          tenant: { select: { fullName: true } },
          unit: {
            select: {
              unitNumber: true,
              property: { select: { name: true } },
            },
          },
        },
      }),
      prisma.expense.aggregate({
        where: {
          monthFor: month,
          property: { ownerId },
        },
        _sum: { amount: true },
      }),
    ]);

  const totalUnits = units.length;
  const occupiedUnits = units.filter((unit) => unit.status === "OCCUPIED").length;
  const occupancyRate =
    totalUnits > 0 ? (occupiedUnits / totalUnits) * 100 : 0;
  const expectedRent = units
    .filter((unit) => unit.status === "OCCUPIED")
    .reduce((total, unit) => total + unit.rentAmount, 0);
  const collected = monthAggregate._sum.amount ?? 0;
  const expenses = monthExpenses._sum.amount ?? 0;
  const netIncome = collected - expenses;
  const collectionRate =
    expectedRent > 0 ? (collected / expectedRent) * 100 : 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="A snapshot of your portfolio, rent roll and collection performance."
      >
        <Link href="/expenses" className={secondaryButtonClass}>
          <ReceiptText className="h-4 w-4" />
          Record expense
        </Link>
        <Link href="/payments" className={primaryButtonClass}>
          <Receipt className="h-4 w-4" />
          Record payment
        </Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Properties"
          value={String(propertyCount)}
          hint={`${totalUnits} total unit${totalUnits === 1 ? "" : "s"} across the portfolio`}
          icon={Building2}
          accent="indigo"
        />
        <StatCard
          label="Occupancy rate"
          value={`${occupancyRate.toFixed(0)}%`}
          hint={`${occupiedUnits} of ${totalUnits} units occupied`}
          icon={Gauge}
          accent="sky"
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-500 transition-all"
              style={{ width: `${Math.min(100, occupancyRate)}%` }}
            />
          </div>
        </StatCard>
        <StatCard
          label="Expected monthly rent"
          value={formatCurrency(expectedRent)}
          hint={`Based on ${occupiedUnits} occupied unit${occupiedUnits === 1 ? "" : "s"}`}
          icon={Banknote}
          accent="violet"
        />
        <StatCard
          label="Collected this month"
          value={formatCurrency(collected)}
          hint={`${collectionRate.toFixed(0)}% of ${formatMonth(month)} expected rent`}
          icon={Wallet}
          accent="emerald"
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(100, collectionRate)}%` }}
            />
          </div>
        </StatCard>
        <StatCard
          label="Expenses this month"
          value={formatCurrency(expenses)}
          hint={`Running costs recorded for ${formatMonth(month)}`}
          icon={ReceiptText}
          accent="rose"
        />
        <StatCard
          label="Net income"
          value={
            netIncome < 0
              ? `-${formatCurrency(Math.abs(netIncome))}`
              : formatCurrency(netIncome)
          }
          hint={
            netIncome < 0
              ? "Expenses exceed collected rent"
              : "Collected rent after expenses"
          }
          icon={TrendingDown}
          accent={netIncome < 0 ? "rose" : "indigo"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent payments
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Latest rent receipts across all properties.
              </p>
            </div>
            <Link
              href="/payments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentPayments.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Receipt}
                title="No payments yet"
                description="Record a rent payment from an active lease to see it here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentPayments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex items-center gap-3 px-5 py-3.5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                    {initials(payment.lease.tenant.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {payment.lease.tenant.fullName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {payment.lease.unit.property.name} · Unit{" "}
                      {payment.lease.unit.unitNumber} ·{" "}
                      {formatMonth(payment.monthFor)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatCurrency(payment.amount, true)}
                    </p>
                    <div className="flex items-center gap-2">
                      {isPaymentMethod(payment.method) ? (
                        <span className="text-[11px] text-slate-500">
                          {PAYMENT_METHOD_LABELS[payment.method]}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-slate-400">
                        {formatDate(payment.paymentDate)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Expiring leases
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">Next 90 days</p>
            </div>
            <Link
              href="/leases"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {expiringLeases.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={CalendarClock}
                title="No leases expiring soon"
                description="Active leases ending in the next 90 days will appear here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {expiringLeases.map((lease) => {
                const days = daysFromNow(lease.endDate);
                const urgent = days <= 30;

                return (
                  <li key={lease.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {lease.tenant.fullName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {lease.unit.property.name} · Unit{" "}
                          {lease.unit.unitNumber}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          Ends {formatDate(lease.endDate)}
                        </p>
                      </div>
                      <Badge
                        className={
                          urgent
                            ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
                            : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20"
                        }
                      >
                        {days <= 0 ? "Overdue" : `${days} day${days === 1 ? "" : "s"}`}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
