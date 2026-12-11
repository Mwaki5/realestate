import type { Metadata } from "next";
import Link from "next/link";
import {
  Banknote,
  CalendarClock,
  FileText,
  Wallet,
} from "lucide-react";
import { DepositReceiptModal } from "@/components/leases/DepositReceiptModal";
import { LeaseFormModal } from "@/components/leases/LeaseFormModal";
import { TerminateLeaseModal } from "@/components/leases/TerminateLeaseModal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import { StatCard } from "@/components/ui/StatCard";
import { ViewTabs } from "@/components/ui/ViewTabs";
import {
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import {
  cn,
  daysFromNow,
  formatCurrency,
  formatDate,
  initials,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireOwnerSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Leases" };

type DepositEntry = {
  type: "RECEIVED" | "REFUNDED" | "WITHHELD";
  amount: number;
  reason?: string | null;
};

function depositTotal(entries: DepositEntry[], type: DepositEntry["type"]) {
  return Math.round(
    entries
      .filter((entry) => entry.type === type)
      .reduce((total, entry) => total + entry.amount, 0) * 100,
  ) / 100;
}

function depositHeld(entries: DepositEntry[]) {
  return Math.round(
    (depositTotal(entries, "RECEIVED") -
      depositTotal(entries, "REFUNDED") -
      depositTotal(entries, "WITHHELD")) *
      100,
  ) / 100;
}

export default async function LeasesPage({
  searchParams,
}: {
  searchParams: Promise<{ history?: string | string[] }>;
}) {
  const params = await searchParams;
  const showHistory = params.history === "1";
  const { ownerId } = await requireOwnerSession();
  const in90Days = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  const [activeLeases, vacantUnits, tenants] = await Promise.all([
    prisma.lease.findMany({
      where: { isActive: true, unit: { property: { ownerId } } },
      orderBy: { endDate: "asc" },
      include: {
        tenant: true,
        unit: { include: { property: true } },
        payments: { select: { amount: true } },
        depositTransactions: { select: { type: true, amount: true, reason: true } },
      },
    }),
    prisma.unit.findMany({
      where: { status: "VACANT", property: { ownerId } },
      include: { property: true },
    }),
    prisma.tenant.findMany({
      where: { ownerId },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, email: true },
    }),
  ]);

  const historicalLeases = showHistory
    ? await prisma.lease.findMany({
        where: { isActive: false, unit: { property: { ownerId } } },
        orderBy: { endDate: "desc" },
        take: 20,
        include: {
          tenant: true,
          unit: { include: { property: true } },
          payments: { select: { amount: true } },
          depositTransactions: { select: { type: true, amount: true, reason: true } },
        },
      })
    : [];

  const monthlyRent = activeLeases.reduce(
    (total, lease) => total + lease.unit.rentAmount,
    0,
  );
  const depositsHeld = activeLeases.reduce(
    (total, lease) => total + depositHeld(lease.depositTransactions),
    0,
  );
  const expiringSoon = activeLeases.filter(
    (lease) => lease.endDate <= in90Days,
  ).length;

  const unitOptions = vacantUnits
    .map((unit) => ({
      id: unit.id,
      unitNumber: unit.unitNumber,
      type: unit.type,
      rentAmount: unit.rentAmount,
      propertyName: unit.property.name,
    }))
    .sort((a, b) => a.propertyName.localeCompare(b.propertyName));

  return (
    <div>
      <PageHeader
        title="Leases"
        description="Assign vacant units, track active agreements and end tenancies."
      >
        <PdfExportButton
          report="leases"
          params={showHistory ? { history: "1" } : {}}
          fileName={showHistory ? "rently-lease-history" : "rently-active-leases"}
          label={showHistory ? "Export history PDF" : "Export leases PDF"}
        />
        <LeaseFormModal vacantUnits={unitOptions} tenants={tenants} />
      </PageHeader>

      <ViewTabs
        label="Lease views"
        tabs={[
          { href: "/leases", label: "Active leases", active: !showHistory },
          {
            href: "/leases?history=1",
            label: "Lease history",
            active: showHistory,
          },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active leases"
          value={String(activeLeases.length)}
          hint={`${vacantUnits.length} vacant unit${vacantUnits.length === 1 ? "" : "s"} available`}
          icon={FileText}
          accent="indigo"
        />
        <StatCard
          label="Monthly rent roll"
          value={formatCurrency(monthlyRent)}
          hint="From active leases"
          icon={Banknote}
          accent="violet"
        />
        <StatCard
          label="Deposits held"
          value={formatCurrency(depositsHeld)}
          hint="Across active leases"
          icon={Wallet}
          accent="sky"
        />
        <StatCard
          label="Expiring soon"
          value={String(expiringSoon)}
          hint="Within the next 90 days"
          icon={CalendarClock}
          accent={expiringSoon > 0 ? "amber" : "emerald"}
        />
      </div>

      <section
        className="card mt-6 overflow-hidden"
        hidden={showHistory}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Active leases
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ending a lease releases the unit back to the vacant pool.
            </p>
          </div>
          <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            {activeLeases.length} active
          </Badge>
        </div>

        {activeLeases.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No active leases"
              description="Assign a vacant unit to a tenant to create the first active lease."
            >
              <LeaseFormModal vacantUnits={unitOptions} tenants={tenants} />
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Tenant</th>
                  <th className={tableHeadClass}>Unit</th>
                  <th className={tableHeadClass}>Term</th>
                  <th className={tableHeadClass}>Rent</th>
                  <th className={tableHeadClass}>Deposit held / due</th>
                  <th className={tableHeadClass}>Expires</th>
                  <th className={cn(tableHeadClass, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLeases.map((lease) => {
                  const days = daysFromNow(lease.endDate);
                  const urgent = days <= 30;
                  const soon = days <= 90;
                  const received = depositTotal(lease.depositTransactions, "RECEIVED");
                  const held = depositHeld(lease.depositTransactions);
                  const depositRemaining = Math.max(
                    0,
                    Math.round((lease.depositAmount - received) * 100) / 100,
                  );

                  return (
                    <tr key={lease.id} className="hover:bg-slate-50/60">
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                            {initials(lease.tenant.fullName)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/tenants/${lease.tenant.id}`}
                              className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {lease.tenant.fullName}
                            </Link>
                            <p className="truncate text-xs text-slate-500">
                              {lease.tenant.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={tableCellClass}>
                        <p className="text-sm font-medium text-slate-800">
                          {lease.unit.property.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Unit {lease.unit.unitNumber} · {lease.unit.type}
                        </p>
                      </td>
                      <td className={cn(tableCellClass, "whitespace-nowrap")}>
                        {formatDate(lease.startDate)}
                        <span className="mx-1 text-slate-400">→</span>
                        {formatDate(lease.endDate)}
                      </td>
                      <td className={cn(tableCellClass, "whitespace-nowrap")}>
                        {formatCurrency(lease.unit.rentAmount)}
                        <span className="text-xs text-slate-400">/mo</span>
                      </td>
                      <td className={tableCellClass}>
                        <p className="font-medium text-slate-900">
                          {formatCurrency(held)} held
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatCurrency(received)} received of {formatCurrency(lease.depositAmount)} agreed
                        </p>
                      </td>
                      <td className={tableCellClass}>
                        <div className="flex flex-col gap-1">
                          <Badge
                            className={
                              urgent
                                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
                                : soon
                                  ? "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20"
                                  : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                            }
                          >
                            {days <= 0
                              ? "Due now"
                              : `${days} day${days === 1 ? "" : "s"} left`}
                          </Badge>
                          <span className="text-[11px] text-slate-400">
                            {formatDate(lease.endDate)}
                          </span>
                        </div>
                      </td>
                      <td className={cn(tableCellClass, "text-right")}>
                        <div className="flex items-center justify-end gap-2">
                          {depositRemaining > 0 ? (
                            <DepositReceiptModal
                              leaseId={lease.id}
                              remaining={depositRemaining}
                            />
                          ) : null}
                          <TerminateLeaseModal
                            leaseId={lease.id}
                            tenantName={lease.tenant.fullName}
                            unitLabel={`${lease.unit.property.name} · Unit ${lease.unit.unitNumber}`}
                            depositHeld={held}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section
        className="card mt-6 overflow-hidden"
        hidden={!showHistory}
      >
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Lease history
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ended agreements, newest first.
          </p>
        </div>

        {showHistory ? (
          historicalLeases.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={CalendarClock}
                title="No ended leases"
                description="Leases you terminate will be archived here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className={tableHeadClass}>Tenant</th>
                    <th className={tableHeadClass}>Unit</th>
                    <th className={tableHeadClass}>Term</th>
                    <th className={tableHeadClass}>Deposit agreed</th>
                    <th className={tableHeadClass}>Refund / deductions</th>
                    <th className={tableHeadClass}>Total paid</th>
                    <th className={tableHeadClass}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historicalLeases.map((lease) => {
                    const paid = lease.payments.reduce(
                      (total, payment) => total + payment.amount,
                      0,
                    );
                    const refunded = depositTotal(lease.depositTransactions, "REFUNDED");
                    const withheld = depositTotal(lease.depositTransactions, "WITHHELD");
                    const reasons = lease.depositTransactions
                      .filter((transaction) => transaction.type === "WITHHELD" && transaction.reason)
                      .map((transaction) => transaction.reason)
                      .join("; ");

                    return (
                      <tr key={lease.id} className="hover:bg-slate-50/60">
                        <td className={tableCellClass}>
                          <Link
                            href={`/tenants/${lease.tenant.id}`}
                            className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                          >
                            {lease.tenant.fullName}
                          </Link>
                        </td>
                        <td className={tableCellClass}>
                          {lease.unit.property.name}
                          <span className="text-xs text-slate-500">
                            {" "}
                            · Unit {lease.unit.unitNumber}
                          </span>
                        </td>
                        <td className={cn(tableCellClass, "whitespace-nowrap")}>
                          {formatDate(lease.startDate)}
                          <span className="mx-1 text-slate-400">→</span>
                          {formatDate(lease.endDate)}
                        </td>
                        <td className={tableCellClass}>
                          {formatCurrency(lease.depositAmount)}
                        </td>
                        <td className={tableCellClass}>
                          {lease.depositTransactions.length === 0 ? (
                            <span className="text-slate-400">No settlement recorded</span>
                          ) : (
                            <>
                              <p>{formatCurrency(refunded)} refunded</p>
                              <p>{formatCurrency(withheld)} withheld</p>
                              {reasons ? (
                                <p className="mt-1 max-w-56 truncate text-xs text-slate-500" title={reasons}>
                                  {reasons}
                                </p>
                              ) : null}
                            </>
                          )}
                        </td>
                        <td className={tableCellClass}>
                          {formatCurrency(paid)}
                        </td>
                        <td className={tableCellClass}>
                          <Badge className="bg-slate-100 text-slate-600">
                            Ended
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </section>
    </div>
  );
}
