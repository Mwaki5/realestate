import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import {
  Building2,
  ReceiptText,
  Trash,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { deleteExpense } from "@/actions/expenses";
import { ExpenseFilters } from "@/components/expenses/ExpenseFilters";
import { ExpenseFormModal } from "@/components/expenses/ExpenseFormModal";
import { Badge } from "@/components/ui/Badge";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import { StatCard } from "@/components/ui/StatCard";
import { ViewTabs } from "@/components/ui/ViewTabs";
import {
  iconButtonClass,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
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

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({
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

  const properties = await prisma.property.findMany({
    where: { ownerId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  const rawProperty =
    typeof params.property === "string" ? params.property : "all";
  const propertyId =
    rawProperty !== "all" &&
    properties.some((property) => property.id === rawProperty)
      ? rawProperty
      : "all";

  const propertyFilter =
    propertyId !== "all" ? { id: propertyId } : undefined;

  const expenseWhere: Prisma.ExpenseWhereInput = {
    monthFor: month,
    property: { ownerId, ...(propertyFilter ?? {}) },
  };

  const paymentWhere: Prisma.PaymentWhereInput = {
    monthFor: month,
    lease: {
      unit: {
        property: { ownerId, ...(propertyFilter ?? {}) },
      },
    },
  };

  const [expenseTotals, expensesByProperty, monthPayments] = await Promise.all([
    prisma.expense.aggregate({
      where: expenseWhere,
      _sum: { amount: true },
    }),
    prisma.expense.groupBy({
      by: ["propertyId"],
      where: expenseWhere,
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.payment.findMany({
      where: paymentWhere,
      select: {
        amount: true,
        lease: {
          select: {
            unit: { select: { propertyId: true } },
          },
        },
      },
    }),
  ]);

  // The ledger's total is already available from the per-property grouping, so
  // no extra count query is needed. The rows themselves load on demand.
  const expenseCount = expensesByProperty.reduce(
    (total, row) => total + row._count._all,
    0,
  );
  const pageCount = Math.ceil(expenseCount / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));

  const ledger = showLedger
    ? await prisma.expense.findMany({
        where: expenseWhere,
        orderBy: [
          { expenseDate: "desc" },
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { property: { select: { name: true } } },
      })
    : [];

  const expensesByPropertyId = new Map(
    expensesByProperty.map((row) => [
      row.propertyId,
      roundMoney(row._sum.amount ?? 0),
    ]),
  );

  const incomeByPropertyId = new Map<string, number>();
  for (const payment of monthPayments) {
    const id = payment.lease.unit.propertyId;
    incomeByPropertyId.set(
      id,
      roundMoney((incomeByPropertyId.get(id) ?? 0) + payment.amount),
    );
  }

  const visibleProperties =
    propertyId !== "all"
      ? properties.filter((property) => property.id === propertyId)
      : properties;

  const propertyRows = visibleProperties
    .map((property) => {
      const expenseTotal = expensesByPropertyId.get(property.id) ?? 0;
      const income = incomeByPropertyId.get(property.id) ?? 0;

      return {
        id: property.id,
        name: property.name,
        income,
        expenses: expenseTotal,
        net: roundMoney(income - expenseTotal),
      };
    })
    .sort(
      (a, b) => b.expenses - a.expenses || a.name.localeCompare(b.name),
    );

  const totalExpenses = roundMoney(expenseTotals._sum.amount ?? 0);
  const totalIncome = roundMoney(
    monthPayments.reduce((total, payment) => total + payment.amount, 0),
  );
  const netIncome = roundMoney(totalIncome - totalExpenses);
  const propertiesWithSpend = propertyRows.filter(
    (row) => row.expenses > 0,
  ).length;

  const months = monthOptions(18);
  if (!months.some((option) => option.value === month)) {
    months.push({ value: month, label: formatMonth(month) });
  }

  const propertyLabel =
    propertyId === "all"
      ? "all properties"
      : (properties.find((property) => property.id === propertyId)?.name ??
        "this property");

  const filterQuery = new URLSearchParams({
    month,
    property: propertyId,
  }).toString();
  const ledgerHref = `/expenses?${filterQuery}&ledger=1`;

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Track running costs for each property, month by month."
      >
        <ExpenseFormModal
          properties={properties}
          defaultMonth={month}
        />
        <PdfExportButton
          report="expenses"
          params={{ month, property: propertyId, view: showLedger ? "ledger" : "summary" }}
          fileName={`rently-${showLedger ? "expense-ledger" : "property-performance"}-${month}`}
        />
      </PageHeader>

      <ViewTabs
        label="Expense views"
        tabs={[
          {
            href: `/expenses?${filterQuery}`,
            label: "Monthly totals",
            active: !showLedger,
          },
          {
            href: ledgerHref,
            label: "Expense ledger",
            active: showLedger,
          },
        ]}
      />

      <div className="card p-4">
        <ExpenseFilters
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
          label={`Expenses · ${formatMonth(month)}`}
          value={formatCurrency(totalExpenses)}
          hint={`${expenseCount} record${expenseCount === 1 ? "" : "s"} · ${propertyLabel}`}
          icon={ReceiptText}
          accent="rose"
        />
        <StatCard
          label="Rent collected"
          value={formatCurrency(totalIncome)}
          hint={`Rent received in ${formatMonth(month)}`}
          icon={Wallet}
          accent="emerald"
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
        <StatCard
          label="Properties with spend"
          value={`${propertiesWithSpend}`}
          hint={`of ${visibleProperties.length} propert${visibleProperties.length === 1 ? "y" : "ies"} in view`}
          icon={Building2}
          accent="sky"
        />
      </div>

      <section className="card mt-6 overflow-hidden" hidden={showLedger}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Per-property totals · {formatMonth(month)}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Expenses measured against rent collected during the month.
          </p>
        </div>

        {propertyRows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Building2}
              title="No properties to show"
              description="Add a property first, then record its running costs here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Property</th>
                  <th className={cn(tableHeadClass, "text-right")}>
                    Rent collected
                  </th>
                  <th className={cn(tableHeadClass, "text-right")}>Expenses</th>
                  <th className={cn(tableHeadClass, "text-right")}>Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {propertyRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className={cn(tableCellClass, "font-medium text-slate-900")}>
                      {row.name}
                    </td>
                    <td className={cn(tableCellClass, "text-right")}>
                      {formatCurrency(row.income, true)}
                    </td>
                    <td className={cn(tableCellClass, "text-right")}>
                      {row.expenses > 0 ? (
                        formatCurrency(row.expenses, true)
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td
                      className={cn(
                        tableCellClass,
                        "text-right font-semibold",
                        row.net < 0 ? "text-rose-600" : "text-emerald-600",
                      )}
                    >
                      {formatCurrency(row.net, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/80">
                  <td
                    className={cn(tableCellClass, "font-semibold text-slate-900")}
                  >
                    Totals
                  </td>
                  <td
                    className={cn(
                      tableCellClass,
                      "text-right font-semibold text-slate-900",
                    )}
                  >
                    {formatCurrency(totalIncome, true)}
                  </td>
                  <td
                    className={cn(
                      tableCellClass,
                      "text-right font-semibold text-slate-900",
                    )}
                  >
                    {formatCurrency(totalExpenses, true)}
                  </td>
                  <td
                    className={cn(
                      tableCellClass,
                      "text-right font-semibold",
                      netIncome < 0 ? "text-rose-600" : "text-emerald-600",
                    )}
                  >
                    {formatCurrency(netIncome, true)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="card mt-6 overflow-hidden" hidden={!showLedger}>
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Expense ledger · {formatMonth(month)}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {expenseCount} record{expenseCount === 1 ? "" : "s"} totalling{" "}
            {formatCurrency(totalExpenses, true)}
            {propertyId !== "all" ? ` at ${propertyLabel}` : ""}.
          </p>
        </div>

        {showLedger ? (
          expenseCount === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ReceiptText}
                title="No expenses this month"
                description={`No costs have been recorded for ${formatMonth(month)}${propertyId !== "all" ? ` at ${propertyLabel}` : ""}.`}
              >
                <ExpenseFormModal
                  properties={properties}
                  defaultMonth={month}
                />
              </EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className={tableHeadClass}>Date</th>
                    <th className={tableHeadClass}>Property</th>
                    <th className={tableHeadClass}>Description</th>
                    <th className={cn(tableHeadClass, "text-right")}>
                      Amount
                    </th>
                    <th className={cn(tableHeadClass, "text-right")}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((expense) => (
                    <tr key={expense.id} className="hover:bg-slate-50/60">
                      <td className={cn(tableCellClass, "whitespace-nowrap")}>
                        {formatDate(expense.expenseDate)}
                      </td>
                      <td className={tableCellClass}>
                        <Badge className="bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/10">
                          {expense.property.name}
                        </Badge>
                      </td>
                      <td className={tableCellClass}>
                        {expense.description ?? (
                          <span className="text-slate-400">
                            No description
                          </span>
                        )}
                      </td>
                      <td
                        className={cn(
                          tableCellClass,
                          "text-right font-semibold text-slate-900",
                        )}
                      >
                        {formatCurrency(expense.amount, true)}
                      </td>
                      <td className={tableCellClass}>
                        <div className="flex items-center justify-end gap-1.5">
                          <ExpenseFormModal
                            properties={properties}
                            defaultMonth={month}
                            expense={{
                              id: expense.id,
                              propertyId: expense.propertyId,
                              amount: expense.amount,
                              expenseDate: expense.expenseDate,
                              monthFor: expense.monthFor,
                              description: expense.description,
                            }}
                            variant="icon"
                          />
                          <ConfirmForm
                            action={deleteExpense}
                            fields={{ id: expense.id }}
                            confirmMessage={`Delete this ${formatCurrency(expense.amount, true)} expense for ${expense.property.name}?`}
                            className={cn(
                              iconButtonClass,
                              "hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600",
                            )}
                            pendingLabel=""
                            align="end"
                          >
                            <Trash className="h-4 w-4" />
                          </ConfirmForm>
                        </div>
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
            pathname="/expenses"
            page={page}
            pageCount={pageCount}
            total={expenseCount}
            query={{ month, property: propertyId, ledger: "1" }}
          />
        ) : null}
      </section>
    </div>
  );
}
