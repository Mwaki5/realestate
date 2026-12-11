import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  Banknote,
  Gauge,
  Receipt,
  Wallet,
} from "lucide-react";
import { PaymentFilters } from "@/components/payments/PaymentFilters";
import { PaymentFormModal } from "@/components/payments/PaymentFormModal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import { StatCard } from "@/components/ui/StatCard";
import { ViewTabs } from "@/components/ui/ViewTabs";
import {
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_STYLES,
  isPaymentMethod,
} from "@/lib/constants";
import {
  cn,
  currentMonthKey,
  formatCurrency,
  formatDate,
  formatMonth,
  monthOptions,
  parseMonthKey,
} from "@/lib/format";
import { roundMoney } from "@/lib/forms";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { requireOwnerSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string | string[];
    property?: string | string[];
    page?: string | string[];
    ledger?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const showLedger = params.ledger === "1";
  const { ownerId } = await requireOwnerSession();
  const requestedPage = parsePage(params.page);
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = parseMonthKey(rawMonth) ? rawMonth : currentMonthKey();
  const parsedMonth = parseMonthKey(month)!;

  const properties = await prisma.property.findMany({
    where: { ownerId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  const rawProperty = typeof params.property === "string" ? params.property : "all";
  const propertyId =
    rawProperty !== "all" && properties.some((property) => property.id === rawProperty)
      ? rawProperty
      : "all";

  const monthStart = new Date(
    Date.UTC(parsedMonth.year, parsedMonth.month - 1, 1, 12),
  );
  const monthEnd = new Date(
    Date.UTC(parsedMonth.year, parsedMonth.month, 0, 12),
  );

  const leaseWhere: Prisma.LeaseWhereInput = {
    startDate: { lte: monthEnd },
    endDate: { gte: monthStart },
    unit: {
      property: {
        ownerId,
        ...(propertyId !== "all" ? { id: propertyId } : {}),
      },
    },
  };

  const paymentWhere: Prisma.PaymentWhereInput = {
    monthFor: month,
    lease: {
      unit: {
        property: {
          ownerId,
          ...(propertyId !== "all" ? { id: propertyId } : {}),
        },
      },
    },
  };

  const paymentTotals = await prisma.payment.aggregate({
    where: paymentWhere,
    _sum: { amount: true },
    _count: { _all: true },
  });
  const receiptCount = paymentTotals._count._all;
  const pageCount = Math.ceil(receiptCount / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));

  const [leases, activeLeases] = await Promise.all([
    prisma.lease.findMany({
      where: leaseWhere,
      include: {
        tenant: { select: { id: true, fullName: true, email: true } },
        unit: {
          include: { property: { select: { id: true, name: true } } },
        },
        payments: {
          where: { monthFor: month },
          select: { amount: true },
        },
      },
    }),
    prisma.lease.findMany({
      where: {
        isActive: true,
        unit: {
          property: {
            ownerId,
            ...(propertyId !== "all" ? { id: propertyId } : {}),
          },
        },
      },
      include: {
        tenant: { select: { fullName: true } },
        unit: {
          include: { property: { select: { name: true } } },
        },
      },
    }),
  ]);

  // Receipt rows load on demand; the aggregate above already provides the
  // count and sum used by the summary cards and the section header.
  const ledger = showLedger
    ? await prisma.payment.findMany({
        where: paymentWhere,
        orderBy: [
          { paymentDate: "desc" },
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: {
          lease: {
            include: {
              tenant: { select: { id: true, fullName: true } },
              unit: {
                include: { property: { select: { id: true, name: true } } },
              },
            },
          },
        },
      })
    : [];

  const balanceRows = leases
    .map((lease) => {
      const paid = roundMoney(
        lease.payments.reduce((total, payment) => total + payment.amount, 0),
      );
      const rent = lease.unit.rentAmount;
      const balance = roundMoney(rent - paid);

      return {
        id: lease.id,
        tenantName: lease.tenant.fullName,
        tenantId: lease.tenant.id,
        propertyName: lease.unit.property.name,
        unitNumber: lease.unit.unitNumber,
        isActive: lease.isActive,
        rent,
        paid,
        balance,
      };
    })
    .sort((a, b) =>
      `${a.propertyName}${a.unitNumber}`.localeCompare(
        `${b.propertyName}${b.unitNumber}`,
      ),
    );

  const expected = roundMoney(
    balanceRows.reduce((total, row) => total + row.rent, 0),
  );
  const collected = roundMoney(paymentTotals._sum.amount ?? 0);
  const outstanding = roundMoney(expected - collected);
  const collectionRate = expected > 0 ? (collected / expected) * 100 : 0;

  const months = monthOptions(18);
  if (!months.some((option) => option.value === month)) {
    months.push({ value: month, label: formatMonth(month) });
  }

  const leaseOptions = activeLeases
    .map((lease) => ({
      id: lease.id,
      tenantName: lease.tenant.fullName,
      unitNumber: lease.unit.unitNumber,
      propertyName: lease.unit.property.name,
      rentAmount: lease.unit.rentAmount,
    }))
    .sort((a, b) =>
      `${a.propertyName}${a.unitNumber}`.localeCompare(
        `${b.propertyName}${b.unitNumber}`,
      ),
    );

  const propertyLabel =
    propertyId === "all"
      ? "all properties"
      : (properties.find((property) => property.id === propertyId)?.name ??
        "this property");

  const filterQuery = new URLSearchParams({
    month,
    property: propertyId,
  }).toString();
  const ledgerHref = `/payments?${filterQuery}&ledger=1`;

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Record rent, track monthly balances and review receipts."
      >
        <PaymentFormModal leases={leaseOptions} defaultMonth={month} />
        <PdfExportButton
          report="payments"
          params={{ month, property: propertyId, view: showLedger ? "ledger" : "status" }}
          fileName={`rently-${showLedger ? "rent-receipts" : "rent-status"}-${month}`}
        />
      </PageHeader>

      <ViewTabs
        label="Payment views"
        tabs={[
          {
            href: `/payments?${filterQuery}`,
            label: "Rent status",
            active: !showLedger,
          },
          {
            href: ledgerHref,
            label: "Payments received",
            active: showLedger,
          },
        ]}
      />

      <div className="card p-4">
        <PaymentFilters
          months={months}
          properties={properties.map((property) => ({
            value: property.id,
            label: property.name,
          }))}
          month={month}
          propertyId={propertyId}
          showLedger={showLedger}
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Expected · ${formatMonth(month)}`}
          value={formatCurrency(expected)}
          hint={`For ${balanceRows.length} lease${balanceRows.length === 1 ? "" : "s"} · ${propertyLabel}`}
          icon={Banknote}
          accent="violet"
        />
        <StatCard
          label="Collected"
          value={formatCurrency(collected)}
          hint={`${receiptCount} payment${receiptCount === 1 ? "" : "s"} this month`}
          icon={Wallet}
          accent="emerald"
        />
        <StatCard
          label={outstanding < 0 ? "Credit balance" : "Outstanding"}
          value={formatCurrency(Math.abs(outstanding))}
          hint={
            outstanding < 0
              ? "Collected above expected rent"
              : "Rent still to be collected"
          }
          icon={Receipt}
          accent={outstanding > 0 ? "rose" : "emerald"}
        />
        <StatCard
          label="Collection rate"
          value={`${collectionRate.toFixed(0)}%`}
          hint={`${formatMonth(month)} rent collected`}
          icon={Gauge}
          accent="sky"
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-500"
              style={{ width: `${Math.min(100, Math.max(0, collectionRate))}%` }}
            />
          </div>
        </StatCard>
      </div>

      <section className="card mt-6 overflow-hidden" hidden={showLedger}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Rent status · {formatMonth(month)}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Rent due versus payments received for each lease active during the
            month.
          </p>
        </div>

        {balanceRows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Banknote}
              title="No rent due"
              description="No leases overlap the selected month for this property filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Tenant</th>
                  <th className={tableHeadClass}>Unit</th>
                  <th className={tableHeadClass}>Rent due</th>
                  <th className={tableHeadClass}>Paid</th>
                  <th className={tableHeadClass}>Balance</th>
                  <th className={tableHeadClass}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balanceRows.map((row) => {
                  const status =
                    row.balance < 0
                      ? {
                          label: "Credit",
                          className:
                            "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20",
                        }
                      : row.balance === 0
                        ? {
                            label: "Paid",
                            className:
                              "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
                          }
                        : row.paid > 0
                          ? {
                              label: "Partial",
                              className:
                                "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
                            }
                          : {
                              label: "Unpaid",
                              className:
                                "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
                            };

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className={tableCellClass}>
                        <Link
                          href={`/tenants/${row.tenantId}`}
                          className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {row.tenantName}
                        </Link>
                        {!row.isActive ? (
                          <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Ended
                          </span>
                        ) : null}
                      </td>
                      <td className={tableCellClass}>
                        <p className="text-sm text-slate-800">
                          {row.propertyName}
                        </p>
                        <p className="text-xs text-slate-500">
                          Unit {row.unitNumber}
                        </p>
                      </td>
                      <td className={tableCellClass}>
                        {formatCurrency(row.rent)}
                      </td>
                      <td className={tableCellClass}>
                        {formatCurrency(row.paid, true)}
                      </td>
                      <td
                        className={cn(
                          tableCellClass,
                          "font-semibold",
                          row.balance > 0
                            ? "text-rose-600"
                            : row.balance < 0
                              ? "text-teal-600"
                              : "text-emerald-600",
                        )}
                      >
                        {row.balance < 0
                          ? `${formatCurrency(Math.abs(row.balance), true)} credit`
                          : formatCurrency(row.balance, true)}
                      </td>
                      <td className={tableCellClass}>
                        <Badge className={status.className}>{status.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/80">
                  <td className={cn(tableCellClass, "font-semibold text-slate-900")} colSpan={2}>
                    Totals
                  </td>
                  <td className={cn(tableCellClass, "font-semibold text-slate-900")}>
                    {formatCurrency(expected)}
                  </td>
                  <td className={cn(tableCellClass, "font-semibold text-slate-900")}>
                    {formatCurrency(collected, true)}
                  </td>
                  <td
                    className={cn(
                      tableCellClass,
                      "font-semibold",
                      outstanding > 0 ? "text-rose-600" : "text-emerald-600",
                    )}
                  >
                    {formatCurrency(outstanding, true)}
                  </td>
                  <td className={tableCellClass} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="card mt-6 overflow-hidden" hidden={!showLedger}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Payments received · {formatMonth(month)}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {receiptCount} receipt{receiptCount === 1 ? "" : "s"} totalling{" "}
            {formatCurrency(collected, true)}.
          </p>
        </div>

        {showLedger ? (
          receiptCount === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Receipt}
                title="No payments this month"
                description={`No rent receipts have been recorded for ${formatMonth(month)}${propertyId !== "all" ? ` at ${propertyLabel}` : ""}.`}
              >
                <PaymentFormModal leases={leaseOptions} defaultMonth={month} />
              </EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className={tableHeadClass}>Date</th>
                    <th className={tableHeadClass}>Tenant</th>
                    <th className={tableHeadClass}>Unit</th>
                    <th className={tableHeadClass}>Amount</th>
                    <th className={tableHeadClass}>Method</th>
                    <th className={tableHeadClass}>Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50/60">
                      <td className={cn(tableCellClass, "whitespace-nowrap")}>
                        {formatDate(payment.paymentDate)}
                      </td>
                      <td className={tableCellClass}>
                        <Link
                          href={`/tenants/${payment.lease.tenant.id}`}
                          className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {payment.lease.tenant.fullName}
                        </Link>
                      </td>
                      <td className={tableCellClass}>
                        <p className="text-sm text-slate-800">
                          {payment.lease.unit.property.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Unit {payment.lease.unit.unitNumber}
                        </p>
                      </td>
                      <td
                        className={cn(
                          tableCellClass,
                          "font-semibold text-slate-900",
                        )}
                      >
                        {formatCurrency(payment.amount, true)}
                      </td>
                      <td className={tableCellClass}>
                        {isPaymentMethod(payment.method) ? (
                          <Badge
                            className={PAYMENT_METHOD_STYLES[payment.method]}
                          >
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
          )
        ) : null}

        {showLedger ? (
          <Pagination
            pathname="/payments"
            page={page}
            pageCount={pageCount}
            total={receiptCount}
            query={{ month, property: propertyId, ledger: "1" }}
          />
        ) : null}
      </section>
    </div>
  );
}
