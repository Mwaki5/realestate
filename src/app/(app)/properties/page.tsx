import type { Metadata } from "next";
import Link from "next/link";
import { Building2, MapPin, Trash2, Users } from "lucide-react";
import { deleteProperty } from "@/actions/properties";
import { deleteUnit as deleteUnitAction } from "@/actions/units";
import { PropertyFormModal } from "@/components/properties/PropertyFormModal";
import { UnitFormModal } from "@/components/properties/UnitFormModal";
import { UnitStatusSelect } from "@/components/properties/UnitStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  iconButtonClass,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import { cn, formatCurrency } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireOwnerSession } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Properties & Units" };

function PropertyStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-5 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default async function PropertiesPage() {
  const { ownerId } = await requireOwnerSession();
  const properties = await prisma.property.findMany({
    where: { ownerId },
    orderBy: { createdAt: "asc" },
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
        title="Properties & Units"
        description={`${properties.length} propert${properties.length === 1 ? "y" : "ies"} · ${totalUnits} units · ${totalOccupied} occupied.`}
      >
        <PropertyFormModal />
      </PageHeader>

      {properties.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={Building2}
            title="No properties yet"
            description="Add your first property to start creating units and leasing them to tenants."
          >
            <PropertyFormModal />
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-6">
          {properties.map((property) => {
            const occupied = property.units.filter(
              (unit) => unit.status === "OCCUPIED",
            ).length;
            const vacant = property.units.filter(
              (unit) => unit.status === "VACANT",
            ).length;
            const rentRoll = property.units
              .filter((unit) => unit.status === "OCCUPIED")
              .reduce((total, unit) => total + unit.rentAmount, 0);
            const occupancy =
              property.units.length > 0
                ? (occupied / property.units.length) * 100
                : 0;

            return (
              <section key={property.id} className="card overflow-hidden">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <h2 className="text-base font-semibold tracking-tight text-slate-900">
                        {property.name}
                      </h2>
                      <Badge className="bg-slate-100 text-slate-600">
                        {property.units.length} unit
                        {property.units.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {property.address}
                    </p>
                    {property.description ? (
                      <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-500">
                        {property.description}
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-center gap-2">
                      <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${occupancy}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {occupied}/{property.units.length} occupied
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <UnitFormModal
                      propertyId={property.id}
                      propertyName={property.name}
                    />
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
                </div>

                <div className="grid grid-cols-2 gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-4">
                  <PropertyStat label="Units" value={String(property.units.length)} />
                  <PropertyStat label="Occupied" value={String(occupied)} />
                  <PropertyStat label="Vacant" value={String(vacant)} />
                  <PropertyStat
                    label="Monthly rent roll"
                    value={formatCurrency(rentRoll)}
                  />
                </div>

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
                      {property.units.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-8 text-center text-sm text-slate-500"
                          >
                            No units yet. Use{" "}
                            <span className="font-semibold text-slate-700">
                              Add unit
                            </span>{" "}
                            to create the first one.
                          </td>
                        </tr>
                      ) : (
                        property.units.map((unit) => {
                          const activeLease = unit.leases[0];

                          return (
                            <tr key={unit.id} className="hover:bg-slate-50/60">
                              <td className={cn(tableCellClass, "font-semibold text-slate-900")}>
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
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
