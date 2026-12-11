import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  FileText,
  Mail,
  Phone,
  Receipt,
  Wallet,
} from "lucide-react";
import { TenantFormModal } from "@/components/tenants/TenantFormModal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import { StatCard } from "@/components/ui/StatCard";
import {
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import {
  formatCurrency,
  formatDate,
  formatMonth,
  initials,
} from "@/lib/format";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_STYLES,
  isPaymentMethod,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/format";
import { requireOwnerSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tenant" };

export default async function TenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { ownerId } = await requireOwnerSession();

  const tenant = await prisma.tenant.findUnique({
    where: { id, ownerId },
    include: {
      leases: {
        orderBy: { startDate: "desc" },
        include: {
          unit: { include: { property: true } },
          payments: { orderBy: { paymentDate: "desc" } },
          depositTransactions: {
            select: { type: true, amount: true, reason: true },
          },
        },
      },
    },
  });

  if (!tenant) notFound();

  const activeLease = tenant.leases.find((lease) => lease.isActive);
  const allPayments = tenant.leases
    .flatMap((lease) =>
      lease.payments.map((payment) => ({
        ...payment,
        unitNumber: lease.unit.unitNumber,
        propertyName: lease.unit.property.name,
      })),
    )
    .sort((a, b) => b.paymentDate.getTime() - a.paymentDate.getTime());
  const totalPaid = allPayments.reduce(
    (total, payment) => total + payment.amount,
    0,
  );

  return (
    <div>
      <Link
        href="/tenants"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All tenants
      </Link>

      <PageHeader
        title={tenant.fullName}
        description={`Tenant since ${formatDate(tenant.createdAt)} · ${tenant.email}`}
      >
        <PdfExportButton
          report="tenant-statement"
          params={{ id: tenant.id }}
          fileName={`rently-tenant-statement-${tenant.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
          label="Export statement PDF"
        />
        <TenantFormModal
          tenant={{
            id: tenant.id,
            fullName: tenant.fullName,
            email: tenant.email,
            phone: tenant.phone,
            idNumber: tenant.idNumber,
          }}
        />
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active lease"
          value={activeLease ? `Unit ${activeLease.unit.unitNumber}` : "None"}
          hint={
            activeLease
              ? activeLease.unit.property.name
              : "Not currently leasing a unit"
          }
          icon={FileText}
          accent="indigo"
        />
        <StatCard
          label="Total rent paid"
          value={formatCurrency(totalPaid)}
          hint={`${allPayments.length} payment${allPayments.length === 1 ? "" : "s"} recorded`}
          icon={Wallet}
          accent="emerald"
        />
        <StatCard
          label="Lease agreements"
          value={String(tenant.leases.length)}
          hint={`${tenant.leases.filter((lease) => lease.isActive).length} active`}
          icon={Calendar}
          accent="sky"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-linear-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-sm">
              {initials(tenant.fullName)}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-slate-900">
                {tenant.fullName}
              </h2>
              <div className="mt-0.5">
                {activeLease ? (
                  <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                    Active tenant
                  </Badge>
                ) : (
                  <Badge className="bg-slate-100 text-slate-600">
                    No active lease
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Email
                </dt>
                <dd className="truncate text-sm text-slate-700">
                  {tenant.email}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Phone
                </dt>
                <dd className="text-sm text-slate-700">{tenant.phone}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  ID / passport
                </dt>
                <dd className="text-sm text-slate-700">
                  {tenant.idNumber ?? "Not provided"}
                </dd>
              </div>
            </div>
          </dl>

          {activeLease ? (
            <div className="mt-5 rounded-xl bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-900 ring-1 ring-inset ring-indigo-100">
              <p className="font-semibold">Current home</p>
              <p className="mt-0.5">
                {activeLease.unit.property.name} · Unit{" "}
                {activeLease.unit.unitNumber} ({activeLease.unit.type})
              </p>
              <p className="mt-1 text-indigo-700">
                {formatCurrency(activeLease.unit.rentAmount)}/mo ·{" "}
                {formatDate(activeLease.startDate)} —{" "}
                {formatDate(activeLease.endDate)}
              </p>
            </div>
          ) : null}
        </section>

        <section className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Lease history
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Every agreement on record for this tenant.
            </p>
          </div>

          {tenant.leases.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={FileText}
                title="No leases yet"
                description="Create a lease from the Leases page to assign this tenant to a vacant unit."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className={tableHeadClass}>Unit</th>
                    <th className={tableHeadClass}>Term</th>
                    <th className={tableHeadClass}>Rent</th>
                    <th className={tableHeadClass}>Deposit status</th>
                    <th className={tableHeadClass}>Paid</th>
                    <th className={tableHeadClass}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenant.leases.map((lease) => {
                    const paid = lease.payments.reduce(
                      (total, payment) => total + payment.amount,
                      0,
                    );
                    const depositReceived = lease.depositTransactions
                      .filter((transaction) => transaction.type === "RECEIVED")
                      .reduce((total, transaction) => total + transaction.amount, 0);
                    const depositHeld = lease.depositTransactions.reduce(
                      (total, transaction) =>
                        total +
                        (transaction.type === "RECEIVED"
                          ? transaction.amount
                          : -transaction.amount),
                      0,
                    );

                    return (
                      <tr key={lease.id} className="hover:bg-slate-50/60">
                        <td className={tableCellClass}>
                          <p className="text-sm font-medium text-slate-900">
                            {lease.unit.property.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Unit {lease.unit.unitNumber}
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
                            {formatCurrency(Math.max(0, depositHeld))} held
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatCurrency(depositReceived)} received · {formatCurrency(lease.depositAmount)} agreed
                          </p>
                        </td>
                        <td className={tableCellClass}>
                          {formatCurrency(paid)}
                        </td>
                        <td className={tableCellClass}>
                          <Badge
                            className={
                              lease.isActive
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                                : "bg-slate-100 text-slate-600"
                            }
                          >
                            {lease.isActive ? "Active" : "Ended"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Payment history
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {allPayments.length} payment{allPayments.length === 1 ? "" : "s"} ·{" "}
              {formatCurrency(totalPaid)} total
            </p>
          </div>
          <Receipt className="h-5 w-5 text-slate-300" />
        </div>

        {allPayments.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Receipt}
              title="No payments recorded"
              description="Rent receipts for this tenant will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Date</th>
                  <th className={tableHeadClass}>For month</th>
                  <th className={tableHeadClass}>Unit</th>
                  <th className={tableHeadClass}>Amount</th>
                  <th className={tableHeadClass}>Method</th>
                  <th className={tableHeadClass}>Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-slate-50/60">
                    <td className={cn(tableCellClass, "whitespace-nowrap")}>
                      {formatDate(payment.paymentDate)}
                    </td>
                    <td className={tableCellClass}>
                      {formatMonth(payment.monthFor)}
                    </td>
                    <td className={tableCellClass}>
                      <span className="text-sm text-slate-700">
                        {payment.propertyName}
                      </span>
                      <span className="ml-1.5 text-xs text-slate-400">
                        · {payment.unitNumber}
                      </span>
                    </td>
                    <td className={cn(tableCellClass, "font-semibold text-slate-900")}>
                      {formatCurrency(payment.amount, true)}
                    </td>
                    <td className={tableCellClass}>
                      {isPaymentMethod(payment.method) ? (
                        <Badge className={PAYMENT_METHOD_STYLES[payment.method]}>
                          {PAYMENT_METHOD_LABELS[payment.method]}
                        </Badge>
                      ) : (
                        payment.method
                      )}
                    </td>
                    <td className={tableCellClass}>
                      {payment.reference ?? (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
