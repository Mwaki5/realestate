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
import { formatCurrency, parseDateInput } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { prismaErrorMessage } from "@/lib/prisma-errors";
import {
  depositReceiptSchema,
  leaseSchema,
  leaseTerminationSchema,
} from "@/lib/validation";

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
    depositReceivedAmount: fieldValue(formData, "depositReceivedAmount"),
    depositReceivedDate: fieldValue(formData, "depositReceivedDate"),
    depositMethod: fieldValue(formData, "depositMethod"),
    depositReference: fieldValue(formData, "depositReference"),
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

      const lease = await tx.lease.create({
        data: {
          unitId: unit.id,
          tenantId: data.tenantId,
          startDate: parseDateInput(data.startDate),
          endDate: parseDateInput(data.endDate),
          depositAmount: data.depositAmount,
          depositTrackingStartedAt: new Date(),
          isActive: true,
        },
      });

      if (data.depositReceivedAmount > 0) {
        await tx.depositTransaction.create({
          data: {
            leaseId: lease.id,
            type: "RECEIVED",
            amount: data.depositReceivedAmount,
            transactionDate: parseDateInput(data.depositReceivedDate),
            method: data.depositMethod,
            reference: data.depositReference,
          },
        });
      }

      summary = `${unit.property.name} · Unit ${unit.unitNumber} leased to ${tenant.fullName}.${data.depositReceivedAmount > 0 ? ` ${data.depositReceivedAmount} deposit received.` : " Deposit not yet received."}`;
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

  const parsed = leaseTerminationSchema.safeParse({
    id: fieldValue(formData, "id"),
    refundAmount: fieldValue(formData, "refundAmount"),
    transactionDate: fieldValue(formData, "transactionDate"),
    method: fieldValue(formData, "method"),
    reference: fieldValue(formData, "reference"),
    reason: fieldValue(formData, "reason"),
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
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Lease" WHERE "id" = ${data.id} FOR UPDATE
      `;

      const lease = await tx.lease.findUnique({
        where: { id: data.id },
        include: {
          tenant: { select: { fullName: true } },
          depositTransactions: { select: { type: true, amount: true } },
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

      const depositTotals = lease.depositTransactions.reduce(
        (totals, transaction) => {
          totals[transaction.type] += transaction.amount;
          return totals;
        },
        { RECEIVED: 0, REFUNDED: 0, WITHHELD: 0 },
      );
      const depositHeld = Math.round(
        (depositTotals.RECEIVED - depositTotals.REFUNDED - depositTotals.WITHHELD) * 100,
      ) / 100;
      const refundAmount = Math.round(data.refundAmount * 100) / 100;
      const withheldAmount = Math.round((depositHeld - refundAmount) * 100) / 100;

      if (depositHeld < 0) {
        throw new LeaseError("This lease has an invalid deposit balance. Review its deposit history.");
      }
      if (refundAmount > depositHeld) {
        throw new LeaseError("Refund cannot exceed the deposit currently held.");
      }
      if (withheldAmount > 0 && !data.reason) {
        throw new LeaseError("Enter a reason for keeping any part of the deposit.");
      }

      if (refundAmount > 0) {
        await tx.depositTransaction.create({
          data: {
            leaseId: lease.id,
            type: "REFUNDED",
            amount: refundAmount,
            transactionDate: parseDateInput(data.transactionDate),
            method: data.method,
            reference: data.reference,
          },
        });
      }
      if (withheldAmount > 0) {
        await tx.depositTransaction.create({
          data: {
            leaseId: lease.id,
            type: "WITHHELD",
            amount: withheldAmount,
            transactionDate: parseDateInput(data.transactionDate),
            reason: data.reason,
          },
        });
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const endDate =
        lease.endDate.getTime() > Date.now()
          ? parseDateInput(todayIso)
          : lease.endDate;

      const ended = await tx.lease.updateMany({
        where: { id: lease.id, isActive: true },
        data: { isActive: false, endDate },
      });
      if (ended.count !== 1) {
        throw new LeaseError("This lease has already ended. Refresh and try again.");
      }

      await tx.unit.update({
        where: { id: lease.unitId },
        data: { status: "VACANT" },
      });

      summary = `Lease for ${lease.tenant.fullName} (Unit ${lease.unit.unitNumber}) ended. ${formatCurrency(refundAmount)} refunded and ${formatCurrency(withheldAmount)} kept. The unit is now vacant.`;
    });
  } catch (error) {
    if (error instanceof LeaseError) return errorState(error.message);
    return errorState(
      prismaErrorMessage(error, "Could not end the lease. Please try again."),
    );
  }

  return successState(summary);
}

export async function recordDepositReceipt(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();
  const parsed = depositReceiptSchema.safeParse({
    leaseId: fieldValue(formData, "leaseId"),
    amount: fieldValue(formData, "amount"),
    transactionDate: fieldValue(formData, "transactionDate"),
    method: fieldValue(formData, "method"),
    reference: fieldValue(formData, "reference"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const data = parsed.data;
  const amount = Math.round(data.amount * 100) / 100;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Lease" WHERE "id" = ${data.leaseId} FOR UPDATE
      `;

      const lease = await tx.lease.findUnique({
        where: { id: data.leaseId },
        include: {
          depositTransactions: {
            where: { type: "RECEIVED" },
            select: { amount: true },
          },
          unit: { select: { property: { select: { ownerId: true } } } },
        },
      });
      if (!lease || lease.unit.property.ownerId !== ownerId) {
        throw new LeaseError("This lease no longer exists.");
      }
      if (!lease.isActive) {
        throw new LeaseError("Deposit receipts can only be recorded for active leases.");
      }

      const received = lease.depositTransactions.reduce(
        (total, transaction) => total + transaction.amount,
        0,
      );
      const remaining = Math.round((lease.depositAmount - received) * 100) / 100;
      if (amount > remaining) {
        throw new LeaseError(
          `Deposit received cannot exceed the remaining agreed deposit of ${formatCurrency(Math.max(0, remaining))}.`,
        );
      }

      await tx.depositTransaction.create({
        data: {
          leaseId: lease.id,
          type: "RECEIVED",
          amount,
          transactionDate: parseDateInput(data.transactionDate),
          method: data.method,
          reference: data.reference,
        },
      });
    });
  } catch (error) {
    if (error instanceof LeaseError) return errorState(error.message);
    return errorState(
      prismaErrorMessage(error, "Could not record the deposit. Please try again."),
    );
  }

  return successState("Security deposit receipt recorded.");
}
