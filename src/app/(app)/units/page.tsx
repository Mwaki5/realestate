import type { Metadata } from "next";
import Link from "next/link";
import { DoorOpen, Trash2, Users } from "lucide-react";
import { deleteUnit as deleteUnitAction } from "@/actions/units";
import { UnitFormModal } from "@/components/properties/UnitFormModal";
import { UnitStatusSelect } from "@/components/properties/UnitStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import {
  iconButtonClass,
  primaryButtonClass,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import { cn, formatCurrency } from "@/lib/format";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Units" };

export default async function UnitsPage() {
  const { ownerId } = await requireOwnerSession();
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
            include: {
              tenant: { select: { id: true, fullName: true } },
            },
          },
        },
      },
    },
  });

  const totalUnits = properties.reduce(
    (total, property) => total + property.units.length,
    0,
  );
  const totalOccupied = properties.reduce(
    (total, property) =>
      total +
      property.units.filter((unit) => unit.status === "OCCUPIED").length,
    0,
  );

  return (
    <div>
      <PageHeader
        title="Units"
        description={`${totalUnits} unit${totalUnits === 1 ? "" : "s"} across ${properties.length} propert${properties.length === 1 ? "y" : "ies"} · ${totalOccupied} occupied.`}
      >
        <PdfExportButton report="units" fileName="rently-units" />
      </PageHeader>

      {properties.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={DoorOpen}
            title="Add a property first"
            description="Units belong to a property. Create a property before adding its units."
          >
            <Link href="/properties" className={primaryButtonClass}>
              Go to properties
            </Link>
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-5">
          {properties.map((property) => (
            <section key={property.id} className="card overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-slate-900">
                      {property.name}
                    </h2>
                    <Badge className="bg-slate-100 text-slate-600">
                      {property.units.length} unit
                      {property.units.length === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {property.address}
                  </p>
                </div>
                <UnitFormModal
                  propertyId={property.id}
                  propertyName={property.name}
                  variant="primary"
                />
              </div>

              {property.units.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500">
                  No units yet. Add the first unit for this property.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className={tableHeadClass}>Unit</th>
                        <th className={tableHeadClass}>Type</th>
                        <th className={tableHeadClass}>Rent</th>
                        <th className={tableHeadClass}>Status</th>
                        <th className={tableHeadClass}>Tenant</th>
                        <th className={cn(tableHeadClass, "text-right")}>
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {property.units.map((unit) => {
                        const activeLease = unit.leases[0];

                        return (
                          <tr key={unit.id} className="hover:bg-slate-50/60">
                            <td
                              className={cn(
                                tableCellClass,
                                "font-semibold text-slate-900",
                              )}
                            >
                              {unit.unitNumber}
                            </td>
                            <td className={tableCellClass}>{unit.type}</td>
                            <td className={tableCellClass}>
                              {formatCurrency(unit.rentAmount)}
                              <span className="text-xs text-slate-400">/mo</span>
                            </td>
                            <td className={tableCellClass}>
                              <UnitStatusSelect
                                unitId={unit.id}
                                unitNumber={unit.unitNumber}
                                status={unit.status}
                              />
                            </td>
                            <td className={tableCellClass}>
                              {activeLease ? (
                                <Link
                                  href={`/tenants/${activeLease.tenant.id}`}
                                  className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-500"
                                >
                                  <Users className="h-3.5 w-3.5" />
                                  {activeLease.tenant.fullName}
                                </Link>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className={cn(tableCellClass, "text-right")}>
                              <div className="flex items-center justify-end gap-1.5">
                                <UnitFormModal
                                  propertyId={property.id}
                                  propertyName={property.name}
                                  unit={{
                                    id: unit.id,
                                    unitNumber: unit.unitNumber,
                                    type: unit.type,
                                    rentAmount: unit.rentAmount,
                                    status: unit.status,
                                  }}
                                  variant="icon"
                                />
                                <ConfirmForm
                                  action={deleteUnitAction}
                                  fields={{ id: unit.id }}
                                  confirmMessage={`Delete unit ${unit.unitNumber}? This cannot be undone.`}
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
