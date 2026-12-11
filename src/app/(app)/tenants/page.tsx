import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Search, Trash2, Users } from "lucide-react";
import { deleteTenant } from "@/actions/tenants";
import { TenantFormModal } from "@/components/tenants/TenantFormModal";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import {
  iconButtonClass,
  inputClass,
  secondaryButtonClass,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import { cn, initials } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tenants" };

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const requestedPage = parsePage(params.page);
  const { ownerId } = await requireOwnerSession();

  const where = {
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
  const total = await prisma.tenant.count({ where });
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));
  const tenants = await prisma.tenant.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      leases: {
        where: { isActive: true },
        take: 1,
        include: {
          unit: {
            include: { property: { select: { name: true } } },
          },
        },
      },
      _count: { select: { leases: true } },
    },
  });

  const activeCount = await prisma.tenant.count({
    where: { ...where, leases: { some: { isActive: true } } },
  });
  const pageActiveCount = tenants.filter(
    (tenant) => tenant.leases.length > 0,
  ).length;

  return (
    <div>
      <PageHeader
        title="Tenants"
        description={
          query
            ? `${total} result${total === 1 ? "" : "s"} for “${query}”.`
            : `${total} tenant${total === 1 ? "" : "s"} in the directory · ${activeCount} with an active lease.`
        }
      >
        <PdfExportButton
          report="tenants"
          fileName="rently-tenants"
          params={query ? { q: query } : {}}
        />
        <TenantFormModal />
      </PageHeader>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            action="/tenants"
            method="get"
            className="flex w-full max-w-md items-center gap-2"
            role="search"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search name, email or phone…"
                aria-label="Search tenants"
                className={cn(inputClass, "pl-9")}
              />
            </div>
            <button type="submit" className={secondaryButtonClass}>
              Search
            </button>
            {query ? (
              <Link
                href="/tenants"
                className="whitespace-nowrap px-1 text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                Clear
              </Link>
            ) : null}
          </form>

          <p className="text-xs text-slate-500">
            {pageActiveCount} active lease{pageActiveCount === 1 ? "" : "s"} on this page
          </p>
        </div>

        {tenants.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title={query ? "No matching tenants" : "No tenants yet"}
              description={
                query
                  ? "Try a different name, email address or phone number."
                  : "Add tenants to your directory before assigning them a lease."
              }
            >
              {query ? (
                <Link href="/tenants" className={secondaryButtonClass}>
                  Clear search
                </Link>
              ) : (
                <TenantFormModal />
              )}
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Tenant</th>
                  <th className={tableHeadClass}>Phone</th>
                  <th className={tableHeadClass}>ID number</th>
                  <th className={tableHeadClass}>Active lease</th>
                  <th className={tableHeadClass}>Leases</th>
                  <th className={cn(tableHeadClass, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map((tenant) => {
                  const activeLease = tenant.leases[0];

                  return (
                    <tr key={tenant.id} className="hover:bg-slate-50/60">
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                            {initials(tenant.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {tenant.fullName}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {tenant.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={tableCellClass}>{tenant.phone}</td>
                      <td className={tableCellClass}>
                        {tenant.idNumber ?? (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={tableCellClass}>
                        {activeLease ? (
                          <span className="inline-flex flex-col">
                            <span className="text-sm font-medium text-slate-800">
                              {activeLease.unit.property.name}
                            </span>
                            <span className="text-xs text-slate-500">
                              Unit {activeLease.unit.unitNumber}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                            No active lease
                          </span>
                        )}
                      </td>
                      <td className={tableCellClass}>
                        <span className="text-sm">{tenant._count.leases}</span>
                      </td>
                      <td className={cn(tableCellClass, "text-right")}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/tenants/${tenant.id}`}
                            className={iconButtonClass}
                            aria-label={`View ${tenant.fullName}`}
                            title="View tenant"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <TenantFormModal
                            tenant={{
                              id: tenant.id,
                              fullName: tenant.fullName,
                              email: tenant.email,
                              phone: tenant.phone,
                              idNumber: tenant.idNumber,
                            }}
                            variant="icon"
                          />
                          <ConfirmForm
                            action={deleteTenant}
                            fields={{ id: tenant.id }}
                            confirmMessage={`Delete ${tenant.fullName}? Any lease history for this tenant will also be removed.`}
                            className={cn(
                              iconButtonClass,
                              "text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700",
                            )}
                            pendingLabel="Deleting…"
                          >
                            <Trash2 className="h-4 w-4" />
                          </ConfirmForm>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          pathname="/tenants"
          page={page}
          pageCount={pageCount}
          total={total}
          query={query ? { q: query } : {}}
        />
      </div>
    </div>
  );
}
