import type { Metadata } from "next";
import { Building2, Users } from "lucide-react";
import { setRentalOwnerStatus } from "@/actions/owners";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { PdfExportButton } from "@/components/ui/PdfExportButton";
import { ConfirmForm } from "@/components/ui/ConfirmForm";
import { OwnerPasswordReset } from "@/components/auth/OwnerPasswordReset";
import {
  dangerButtonClass,
  primaryButtonClass,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui/styles";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireSuperAdminSession } from "@/lib/auth/session-server";
import { PAGE_SIZE, parsePage } from "@/lib/pagination";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Rental owners" };

const statusClass: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
  APPROVED:
    "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  REJECTED: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
};

export default async function RentalOwnersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestedPage = parsePage(params.page);
  await requireSuperAdminSession();

  const [total, pendingCount] = await Promise.all([
    prisma.rentalOwner.count(),
    prisma.rentalOwner.count({ where: { status: "PENDING" } }),
  ]);
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const page = Math.min(requestedPage, Math.max(pageCount, 1));
  const owners = await prisma.rentalOwner.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      users: {
          where: { role: "OWNER" },
        select: { id: true, name: true, email: true, role: true },
        take: 1,
      },
      _count: { select: { properties: true } },
    },
  });

  return (
    <div>
      <PageHeader
        title="Rental owners"
        description={`${total} owner account${total === 1 ? "" : "s"} · ${pendingCount} awaiting approval.`}
      >
        <PdfExportButton report="owners" fileName="rently-owner-accounts" />
      </PageHeader>

      <div className="card overflow-hidden">
        {owners.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No owner registrations yet"
              description="New rental owner registrations will appear here for review."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className={tableHeadClass}>Rental owner</th>
                  <th className={tableHeadClass}>Properties</th>
                  <th className={tableHeadClass}>Registered</th>
                  <th className={tableHeadClass}>Status</th>
                  <th className={tableHeadClass}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {owners.map((owner) => {
                  const account = owner.users[0];
                  const isApproved = owner.status === "APPROVED";
                  const nextStatus = isApproved ? "REJECTED" : "APPROVED";

                  return (
                    <tr key={owner.id} className="hover:bg-slate-50/60">
                      <td className={tableCellClass}>
                        <p className="font-semibold text-slate-900">
                          {owner.businessName}
                        </p>
                        {account ? (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {account.name} · {account.email} · {account.role.toLowerCase()}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-400">
                            No owner login is linked.
                          </p>
                        )}
                      </td>
                      <td className={tableCellClass}>
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          {owner._count.properties}
                        </span>
                      </td>
                      <td className={tableCellClass}>
                        {formatDate(owner.createdAt)}
                      </td>
                      <td className={tableCellClass}>
                        <Badge className={statusClass[owner.status] ?? statusClass.REJECTED}>
                          {owner.status.toLowerCase()}
                        </Badge>
                      </td>
                      <td className={tableCellClass}>
                        <div className="flex items-center gap-2">
                          {!isApproved ? (
                            <ConfirmForm
                              action={setRentalOwnerStatus}
                              fields={{ id: owner.id, status: "APPROVED" }}
                              confirmMessage={`Approve ${owner.businessName}? Its owner will be able to access the rental system.`}
                              className={primaryButtonClass}
                              pendingLabel="Approving…"
                            >
                              Approve
                            </ConfirmForm>
                          ) : null}
                          {owner.status !== "REJECTED" ? (
                            <ConfirmForm
                              action={setRentalOwnerStatus}
                              fields={{ id: owner.id, status: "REJECTED" }}
                              confirmMessage={`${isApproved ? "Suspend access for" : "Reject"} ${owner.businessName}?`}
                              className={dangerButtonClass}
                              pendingLabel="Updating…"
                            >
                              {isApproved ? "Suspend" : "Reject"}
                            </ConfirmForm>
                          ) : null}
                          {account?.role === "OWNER" ? (
                            <OwnerPasswordReset userId={account.id} email={account.email} />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pathname="/super-admin/owners" page={page} pageCount={pageCount} total={total} />
      </div>
    </div>
  );
}
