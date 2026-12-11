import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth/session-server";
import {
  currentMonthKey,
  formatCurrency,
  formatDate,
  formatMonth,
  parseMonthKey,
} from "@/lib/format";
import { roundMoney } from "@/lib/forms";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type ReportData = {
  title: string;
  subtitle: string;
  columns: string[];
  rows: string[][];
  summary: { label: string; value: string }[];
};

function sendReport(data: ReportData) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function selectedProperty(ownerId: string, requestedId: string | null) {
  if (!requestedId || requestedId === "all") {
    return { id: undefined, label: "All properties" };
  }

  const property = await prisma.property.findFirst({
    where: { id: requestedId, ownerId },
    select: { id: true, name: true },
  });
  return property
    ? { id: property.id, label: property.name }
    : { id: undefined, label: "All properties" };
}

function totalsByDepositType(
  transactions: { type: string; amount: number }[],
  type: string,
) {
  return roundMoney(
    transactions
      .filter((transaction) => transaction.type === type)
      .reduce((total, transaction) => total + transaction.amount, 0),
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ report: string }> },
) {
  const session = await getSession();
  if (!session) return errorResponse("Sign in to export reports.", 401);

  const { report } = await context.params;
  const params = request.nextUrl.searchParams;

  try {
    if (report === "owners") {
      if (session.role !== "SUPER_ADMIN") {
        return errorResponse("You cannot export rental owner reports.", 403);
      }

      const owners = await prisma.rentalOwner.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        include: {
          users: { select: { name: true, email: true, role: true }, take: 1 },
          _count: { select: { properties: true } },
        },
      });
      const pending = owners.filter((owner) => owner.status === "PENDING").length;

      return sendReport({
        title: "Rental owners",
        subtitle: "Owner accounts and approval status",
        columns: ["Business", "Account contact", "Email", "Role", "Properties", "Registered", "Status"],
        rows: owners.map((owner) => {
          const user = owner.users[0];
          return [
            owner.businessName,
            user?.name ?? "No linked account",
            user?.email ?? "",
            user?.role.toLowerCase() ?? "",
            String(owner._count.properties),
            formatDate(owner.createdAt),
            owner.status.toLowerCase(),
          ];
        }),
        summary: [
          { label: "Owner accounts", value: String(owners.length) },
          { label: "Awaiting approval", value: String(pending) },
        ],
      });
    }

    if (!session.ownerId || (session.role !== "OWNER" && session.role !== "MANAGER")) {
      return errorResponse("You cannot export this report.", 403);
    }
    const ownerId = session.ownerId;

    if (report === "tenant-statement") {
      const tenantId = params.get("id");
      if (!tenantId) return errorResponse("Tenant is required.", 400);

      const tenant = await prisma.tenant.findFirst({
        where: { id: tenantId, ownerId },
        include: {
          leases: {
            include: {
              unit: { include: { property: { select: { name: true } } } },
              payments: true,
              depositTransactions: true,
            },
          },
        },
      });
      if (!tenant) return errorResponse("Tenant not found.", 404);

      const entries = tenant.leases.flatMap((lease) => {
        const location = `${lease.unit.property.name} · Unit ${lease.unit.unitNumber}`;
        return [
          ...lease.payments.map((payment) => ({
            date: payment.paymentDate,
            type: "Rent payment",
            location,
            details: `${formatMonth(payment.monthFor)} rent`,
            amount: payment.amount,
            method: payment.method,
            reference: payment.reference ?? "",
          })),
          ...lease.depositTransactions.map((transaction) => ({
            date: transaction.transactionDate,
            type:
              transaction.type === "RECEIVED"
                ? "Deposit received"
                : transaction.type === "REFUNDED"
                  ? "Deposit refunded"
                  : "Deposit deduction",
            location,
            details: transaction.reason ?? "Security deposit",
            amount: transaction.amount,
            method: transaction.method ?? "",
            reference: transaction.reference ?? "",
          })),
        ];
      }).sort((a, b) => b.date.getTime() - a.date.getTime());

      const sumType = (type: string) =>
        roundMoney(
          entries
            .filter((entry) => entry.type === type)
            .reduce((total, entry) => total + entry.amount, 0),
        );

      return sendReport({
        title: `Tenant statement · ${tenant.fullName}`,
        subtitle: `${tenant.email} · ${tenant.phone}`,
        columns: ["Date", "Record", "Property / unit", "Details", "Method", "Reference", "Amount"],
        rows: entries.map((entry) => [
          formatDate(entry.date),
          entry.type,
          entry.location,
          entry.details,
          entry.method.toLowerCase().replaceAll("_", " "),
          entry.reference,
          formatCurrency(entry.amount),
        ]),
        summary: [
          { label: "Rent received", value: formatCurrency(sumType("Rent payment")) },
          { label: "Deposit received", value: formatCurrency(sumType("Deposit received")) },
          { label: "Deposit refunded", value: formatCurrency(sumType("Deposit refunded")) },
          { label: "Deposit withheld", value: formatCurrency(sumType("Deposit deduction")) },
        ],
      });
    }

    if (report === "properties") {
      const properties = await prisma.property.findMany({
        where: { ownerId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { _count: { select: { units: true } } },
      });
      const unitCount = properties.reduce((total, property) => total + property._count.units, 0);

      return sendReport({
        title: "Property portfolio",
        subtitle: "Property addresses and unit counts",
        columns: ["Property", "Address", "Units", "Description"],
        rows: properties.map((property) => [
          property.name,
          property.address,
          String(property._count.units),
          property.description ?? "",
        ]),
        summary: [
          { label: "Properties", value: String(properties.length) },
          { label: "Units", value: String(unitCount) },
        ],
      });
    }

    if (report === "tenants") {
      const query = (params.get("q") ?? "").trim().slice(0, 100);
      const where: Prisma.TenantWhereInput = {
        ownerId,
        ...(query
          ? {
              OR: [
                { fullName: { contains: query } },
                { email: { contains: query } },
                { phone: { contains: query } },
              ],
            }
          : {}),
      };
      const tenants = await prisma.tenant.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          leases: {
            where: { isActive: true },
            take: 1,
            include: { unit: { include: { property: { select: { name: true } } } } },
          },
          _count: { select: { leases: true } },
        },
      });
      const activeCount = tenants.filter((tenant) => tenant.leases.length > 0).length;

      return sendReport({
        title: "Tenant directory",
        subtitle: query ? `Search: ${query}` : "All tenants",
        columns: ["Tenant", "Email", "Phone", "ID number", "Active unit", "Leases"],
        rows: tenants.map((tenant) => {
          const activeLease = tenant.leases[0];
          return [
            tenant.fullName,
            tenant.email,
            tenant.phone,
            tenant.idNumber ?? "",
            activeLease
              ? `${activeLease.unit.property.name} · ${activeLease.unit.unitNumber}`
              : "No active lease",
            String(tenant._count.leases),
          ];
        }),
        summary: [
          { label: "Matching tenants", value: String(tenants.length) },
          { label: "With active leases", value: String(activeCount) },
        ],
      });
    }

    if (report === "units") {
      const properties = await prisma.property.findMany({
        where: { ownerId },
        orderBy: { name: "asc" },
        include: {
          units: {
            orderBy: { unitNumber: "asc" },
            include: {
              leases: {
                where: { isActive: true },
                take: 1,
                include: { tenant: { select: { fullName: true } } },
              },
            },
          },
        },
      });
      const units = properties.flatMap((property) =>
        property.units.map((unit) => ({ property, unit })),
      );
      const occupied = units.filter(({ unit }) => unit.status === "OCCUPIED").length;
      const rentRoll = roundMoney(units.reduce((total, { unit }) => total + unit.rentAmount, 0));

      return sendReport({
        title: "Unit register",
        subtitle: "Units, occupancy and monthly rent",
        columns: ["Property", "Address", "Unit", "Type", "Rent / month", "Status", "Tenant"],
        rows: units.map(({ property, unit }) => [
          property.name,
          property.address,
          unit.unitNumber,
          unit.type,
          formatCurrency(unit.rentAmount),
          unit.status.toLowerCase(),
          unit.leases[0]?.tenant.fullName ?? "",
        ]),
        summary: [
          { label: "Units", value: String(units.length) },
          { label: "Occupied", value: String(occupied) },
          { label: "Potential monthly rent", value: formatCurrency(rentRoll) },
        ],
      });
    }

    if (report === "leases") {
      const history = params.get("history") === "1";
      const leases = await prisma.lease.findMany({
        where: { isActive: !history, unit: { property: { ownerId } } },
        orderBy: history ? [{ endDate: "desc" }, { id: "desc" }] : [{ endDate: "asc" }, { id: "asc" }],
        include: {
          tenant: { select: { fullName: true, email: true } },
          unit: { include: { property: { select: { name: true } } } },
          depositTransactions: { select: { type: true, amount: true, reason: true } },
        },
      });
      const received = leases.reduce(
        (total, lease) => total + totalsByDepositType(lease.depositTransactions, "RECEIVED"),
        0,
      );
      const refunded = leases.reduce(
        (total, lease) => total + totalsByDepositType(lease.depositTransactions, "REFUNDED"),
        0,
      );
      const withheld = leases.reduce(
        (total, lease) => total + totalsByDepositType(lease.depositTransactions, "WITHHELD"),
        0,
      );
      const columns = history
        ? ["Tenant", "Email", "Property / unit", "Start", "End", "Rent / month", "Deposit agreed", "Refunded", "Withheld", "Deduction reason"]
        : ["Tenant", "Email", "Property / unit", "Start", "End", "Rent / month", "Deposit agreed", "Received", "Held"];

      return sendReport({
        title: history ? "Lease history" : "Active leases",
        subtitle: history ? "Ended leases and deposit settlements" : "Current tenancies and deposits held",
        columns,
        rows: leases.map((lease) => {
          const depositReceived = totalsByDepositType(lease.depositTransactions, "RECEIVED");
          const depositRefunded = totalsByDepositType(lease.depositTransactions, "REFUNDED");
          const depositWithheld = totalsByDepositType(lease.depositTransactions, "WITHHELD");
          const held = roundMoney(depositReceived - depositRefunded - depositWithheld);
          const base = [
            lease.tenant.fullName,
            lease.tenant.email,
            `${lease.unit.property.name} · ${lease.unit.unitNumber}`,
            formatDate(lease.startDate),
            formatDate(lease.endDate),
            formatCurrency(lease.unit.rentAmount),
            formatCurrency(lease.depositAmount),
          ];
          if (!history) return [...base, formatCurrency(depositReceived), formatCurrency(held)];
          const reasons = lease.depositTransactions
            .filter((transaction) => transaction.type === "WITHHELD" && transaction.reason)
            .map((transaction) => transaction.reason)
            .join("; ");
          return [...base, formatCurrency(depositRefunded), formatCurrency(depositWithheld), reasons];
        }),
        summary: history
          ? [
              { label: "Ended leases", value: String(leases.length) },
              { label: "Refunded", value: formatCurrency(refunded) },
              { label: "Withheld", value: formatCurrency(withheld) },
            ]
          : [
              { label: "Active leases", value: String(leases.length) },
              { label: "Deposit received", value: formatCurrency(received) },
              { label: "Deposits held", value: formatCurrency(roundMoney(received - refunded - withheld)) },
            ],
      });
    }

    if (report === "payments") {
      const requestedMonth = params.get("month");
      const month = requestedMonth && parseMonthKey(requestedMonth)
        ? requestedMonth
        : currentMonthKey();
      const property = await selectedProperty(ownerId, params.get("property"));
      const propertyScope = property.id ? { id: property.id } : {};
      const view = params.get("view") === "ledger" ? "ledger" : "status";
      const paymentWhere: Prisma.PaymentWhereInput = {
        monthFor: month,
        lease: { unit: { property: { ownerId, ...propertyScope } } },
      };
      const paymentAggregate = await prisma.payment.aggregate({
        where: paymentWhere,
        _sum: { amount: true },
        _count: { _all: true },
      });
      const collected = roundMoney(paymentAggregate._sum.amount ?? 0);
      const monthLabel = formatMonth(month);

      if (view === "ledger") {
        const payments = await prisma.payment.findMany({
          where: paymentWhere,
          orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          include: {
            lease: {
              include: {
                tenant: { select: { fullName: true } },
                unit: { include: { property: { select: { name: true } } } },
              },
            },
          },
        });
        return sendReport({
          title: "Rent payment receipts",
          subtitle: `${monthLabel} · ${property.label}`,
          columns: ["Date", "Tenant", "Property", "Unit", "Amount", "Method", "Reference"],
          rows: payments.map((payment) => [
            formatDate(payment.paymentDate),
            payment.lease.tenant.fullName,
            payment.lease.unit.property.name,
            payment.lease.unit.unitNumber,
            formatCurrency(payment.amount),
            payment.method.toLowerCase().replaceAll("_", " "),
            payment.reference ?? "",
          ]),
          summary: [
            { label: "Receipts", value: String(payments.length) },
            { label: "Rent collected", value: formatCurrency(collected) },
          ],
        });
      }

      const parsedMonth = parseMonthKey(month)!;
      const monthStart = new Date(Date.UTC(parsedMonth.year, parsedMonth.month - 1, 1, 12));
      const monthEnd = new Date(Date.UTC(parsedMonth.year, parsedMonth.month, 0, 12));
      const leases = await prisma.lease.findMany({
        where: {
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
          unit: { property: { ownerId, ...propertyScope } },
        },
        include: {
          tenant: { select: { fullName: true } },
          unit: { include: { property: { select: { name: true } } } },
          payments: { where: { monthFor: month }, select: { amount: true } },
        },
      });
      const rows = leases
        .map((lease) => {
          const paid = roundMoney(lease.payments.reduce((total, payment) => total + payment.amount, 0));
          const balance = roundMoney(lease.unit.rentAmount - paid);
          const status = balance < 0 ? "Credit" : balance === 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
          return {
            propertyName: lease.unit.property.name,
            unitNumber: lease.unit.unitNumber,
            row: [
              lease.tenant.fullName,
              lease.unit.property.name,
              lease.unit.unitNumber,
              formatCurrency(lease.unit.rentAmount),
              formatCurrency(paid),
              formatCurrency(balance),
              status,
            ],
            rent: lease.unit.rentAmount,
          };
        })
        .sort((a, b) => `${a.propertyName}${a.unitNumber}`.localeCompare(`${b.propertyName}${b.unitNumber}`));
      const expected = roundMoney(rows.reduce((total, row) => total + row.rent, 0));

      return sendReport({
        title: "Monthly rent status",
        subtitle: `${monthLabel} · ${property.label}`,
        columns: ["Tenant", "Property", "Unit", "Rent due", "Paid", "Balance", "Status"],
        rows: rows.map((row) => row.row),
        summary: [
          { label: "Leases", value: String(rows.length) },
          { label: "Rent expected", value: formatCurrency(expected) },
          { label: "Rent collected", value: formatCurrency(collected) },
          { label: "Outstanding", value: formatCurrency(roundMoney(expected - collected)) },
        ],
      });
    }

    if (report === "expenses") {
      const requestedMonth = params.get("month");
      const month = requestedMonth && parseMonthKey(requestedMonth)
        ? requestedMonth
        : currentMonthKey();
      const property = await selectedProperty(ownerId, params.get("property"));
      const propertyScope = property.id ? { id: property.id } : {};
      const view = params.get("view") === "ledger" ? "ledger" : "summary";
      const expenseWhere: Prisma.ExpenseWhereInput = {
        monthFor: month,
        property: { ownerId, ...propertyScope },
      };
      const expenseAggregate = await prisma.expense.aggregate({
        where: expenseWhere,
        _sum: { amount: true },
        _count: { _all: true },
      });
      const totalExpenses = roundMoney(expenseAggregate._sum.amount ?? 0);

      if (view === "ledger") {
        const expenses = await prisma.expense.findMany({
          where: expenseWhere,
          orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          include: { property: { select: { name: true } } },
        });
        return sendReport({
          title: "Expense ledger",
          subtitle: `${formatMonth(month)} · ${property.label}`,
          columns: ["Date", "Property", "Description", "Amount", "Month"],
          rows: expenses.map((expense) => [
            formatDate(expense.expenseDate),
            expense.property.name,
            expense.description ?? "",
            formatCurrency(expense.amount),
            formatMonth(expense.monthFor),
          ]),
          summary: [
            { label: "Expense records", value: String(expenses.length) },
            { label: "Total expenses", value: formatCurrency(totalExpenses) },
          ],
        });
      }

      const [properties, expensesByProperty, payments] = await Promise.all([
        prisma.property.findMany({
          where: { ownerId, ...propertyScope },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
        prisma.expense.groupBy({
          by: ["propertyId"],
          where: expenseWhere,
          _sum: { amount: true },
        }),
        prisma.payment.findMany({
          where: {
            monthFor: month,
            lease: { unit: { property: { ownerId, ...propertyScope } } },
          },
          select: { amount: true, lease: { select: { unit: { select: { propertyId: true } } } } },
        }),
      ]);
      const expenseMap = new Map(expensesByProperty.map((row) => [row.propertyId, row._sum.amount ?? 0]));
      const incomeMap = new Map<string, number>();
      for (const payment of payments) {
        const propertyId = payment.lease.unit.propertyId;
        incomeMap.set(propertyId, (incomeMap.get(propertyId) ?? 0) + payment.amount);
      }
      const propertyRows = properties
        .map((item) => {
          const income = roundMoney(incomeMap.get(item.id) ?? 0);
          const expenses = roundMoney(expenseMap.get(item.id) ?? 0);
          return { name: item.name, income, expenses, net: roundMoney(income - expenses) };
        })
        .sort((a, b) => b.expenses - a.expenses || a.name.localeCompare(b.name));
      const totalIncome = roundMoney(payments.reduce((total, payment) => total + payment.amount, 0));

      return sendReport({
        title: "Monthly property performance",
        subtitle: `${formatMonth(month)} · ${property.label}`,
        columns: ["Property", "Rent collected", "Expenses", "Net income"],
        rows: propertyRows.map((row) => [
          row.name,
          formatCurrency(row.income),
          formatCurrency(row.expenses),
          formatCurrency(row.net),
        ]),
        summary: [
          { label: "Properties", value: String(propertyRows.length) },
          { label: "Rent collected", value: formatCurrency(totalIncome) },
          { label: "Expenses", value: formatCurrency(totalExpenses) },
          { label: "Net income", value: formatCurrency(roundMoney(totalIncome - totalExpenses)) },
        ],
      });
    }

    return errorResponse("Unknown report.", 404);
  } catch (error) {
    console.error("Report export failed:", error);
    return errorResponse("Could not prepare this report.", 500);
  }
}