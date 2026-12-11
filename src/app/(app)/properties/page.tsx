import type { Metadata } from "next";
import { Building2, MapPin, Trash2 } from "lucide-react";
import { deleteProperty } from "@/actions/properties";
import { PropertyFormModal } from "@/components/properties/PropertyFormModal";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import {
  iconButtonClass,
  tableCellClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/format";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { prisma } from "@/lib/prisma";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Properties" };

export default async function PropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestedPage = parsePage(params.page);
  const { ownerId } = await requireOwnerSession();
  const total = await prisma.property.count({ where: { ownerId } });
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));
  const properties = await prisma.property.findMany({
    where: { ownerId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: { _count: { select: { units: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Properties"
        description={`${total} propert${total === 1 ? "y" : "ies"} in your portfolio.`}
      >
        <PdfExportButton report="properties" fileName="rently-properties" />
        <PropertyFormModal />
      </PageHeader>

      {properties.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={Building2}
            title="No properties yet"
            description="Add your first property, then manage its units from the Units page."
          >
            <PropertyFormModal />
          </EmptyState>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Property
                  </th>
                  <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Units
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.map((property) => (
                  <tr key={property.id} className="hover:bg-slate-50/60">
                    <td className={tableCellClass}>
                      <div className="font-semibold text-slate-900">
                        {property.name}
                      </div>
                      <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {property.address}
                      </div>
                      {property.description ? (
                        <p className="mt-1 text-xs text-slate-500">
                          {property.description}
                        </p>
                      ) : null}
                    </td>
                    <td className={tableCellClass}>
                      {property._count.units} unit
                      {property._count.units === 1 ? "" : "s"}
                    </td>
                    <td className={cn(tableCellClass, "text-right")}>
                      <div className="flex items-center justify-end gap-1.5">
                        <PropertyFormModal
                          property={{
                            id: property.id,
                            name: property.name,
                            address: property.address,
                            description: property.description,
                          }}
                          variant="icon"
                        />
                        <ConfirmForm
                          action={deleteProperty}
                          fields={{ id: property.id }}
                          confirmMessage={`Delete “${property.name}” and all of its units? This cannot be undone.`}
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
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pathname="/properties" page={page} pageCount={pageCount} total={total} />
        </div>
      )}
    </div>
  );
}
