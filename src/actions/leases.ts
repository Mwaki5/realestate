"use server";

import {
  errorState,
  successState,
  zodFieldErrors,
  type ActionState,
} from "@/lib/action-state";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { isUnitStatus, UNIT_STATUS_LABELS } from "@/lib/constants";
import { fieldValue } from "@/lib/forms";
import { parseDateInput } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { prismaErrorMessage } from "@/lib/prisma-errors";
import { leaseSchema } from "@/lib/validation";

class LeaseError extends Error {}

export async function createLease(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const parsed = leaseSchema.safeParse({
    unitId: fieldValue(formData, "unitId"),
    tenantId: fieldValue(formData, "tenantId"),
    startDate: fieldValue(formData, "startDate"),
    endDate: fieldValue(formData, "endDate"),
    depositAmount: fieldValue(formData, "depositAmount"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const data = parsed.data;
  let summary = "";

  try {
    await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUnique({
        where: { id: data.unitId },
        include: { property: { select: { name: true, ownerId: true } } },
      });

      if (!unit) throw new LeaseError("The selected unit no longer exists.");
      if (unit.property.ownerId !== ownerId) {
        throw new LeaseError("The selected unit no longer exists.");
      }

      const statusLabel = isUnitStatus(unit.status)
        ? UNIT_STATUS_LABELS[unit.status].toLowerCase()
        : unit.status.toLowerCase();

      if (unit.status !== "VACANT") {
        throw new LeaseError(
          `Unit ${unit.unitNumber} is currently ${statusLabel}. Only vacant units can be leased.`,
        );
      }

      const activeLease = await tx.lease.findFirst({
        where: { unitId: unit.id, isActive: true },
        select: { id: true },
      });
      if (activeLease) {
        throw new LeaseError(
          `Unit ${unit.unitNumber} already has an active lease. Refresh and try again.`,
        );
      }

      const tenant = await tx.tenant.findUnique({
        where: { id: data.tenantId },
        select: { fullName: true, ownerId: true },
      });
      if (!tenant) throw new LeaseError("The selected tenant no longer exists.");
      if (tenant.ownerId !== ownerId) {
        throw new LeaseError("The selected tenant no longer exists.");
      }

      const tenantLease = await tx.lease.findFirst({
        where: { tenantId: data.tenantId, isActive: true },
        include: { unit: { select: { unitNumber: true } } },
      });
      if (tenantLease) {
        throw new LeaseError(
          `${tenant.fullName} already has an active lease for unit ${tenantLease.unit.unitNumber}. End it before assigning another.`,
        );
      }

      // Atomically claim the unit: the conditional write guarantees that two
      // concurrent requests cannot both lease the same unit.
      const claimed = await tx.unit.updateMany({
        where: { id: unit.id, status: "VACANT" },
        data: { status: "OCCUPIED" },
      });
      if (claimed.count !== 1) {
        throw new LeaseError(
          `Unit ${unit.unitNumber} was just taken. Refresh and choose another unit.`,
        );
      }

      await tx.lease.create({
        data: {
          unitId: unit.id,
          tenantId: data.tenantId,
          startDate: parseDateInput(data.startDate),
          endDate: parseDateInput(data.endDate),
          depositAmount: data.depositAmount,
          isActive: true,
        },
      });

      summary = `${unit.property.name} · Unit ${unit.unitNumber} leased to ${tenant.fullName}.`;
    });
  } catch (error) {
    if (error instanceof LeaseError) return errorState(error.message);
    return errorState(
      prismaErrorMessage(error, "Could not create the lease. Please try again."),
    );
  }

  return successState(summary);
}

export async function terminateLease(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing lease reference.");

  let summary = "";

  try {
    await prisma.$transaction(async (tx) => {
      const lease = await tx.lease.findUnique({
        where: { id },
        include: {
          tenant: { select: { fullName: true } },
          unit: {
            select: {
              unitNumber: true,
              property: { select: { ownerId: true } },
            },
          },
        },
      });

      if (!lease) throw new LeaseError("This lease no longer exists.");
      if (lease.unit.property.ownerId !== ownerId) {
        throw new LeaseError("This lease no longer exists.");
      }
      if (!lease.isActive) throw new LeaseError("This lease has already ended.");

      const todayIso = new Date().toISOString().slice(0, 10);
      const endDate =
        lease.endDate.getTime() > Date.now()
          ? parseDateInput(todayIso)
          : lease.endDate;

      await tx.lease.update({
        where: { id },
        data: { isActive: false, endDate },
      });

      await tx.unit.update({
        where: { id: lease.unitId },
        data: { status: "VACANT" },
      });

      summary = `Lease for ${lease.tenant.fullName} (Unit ${lease.unit.unitNumber}) ended. The unit is now vacant.`;
    });
  } catch (error) {
    if (error instanceof LeaseError) return errorState(error.message);
    return errorState(
      prismaErrorMessage(error, "Could not end the lease. Please try again."),
    );
  }

  return successState(summary);
}
