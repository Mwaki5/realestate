"use server";

import {
  errorState,
  successState,
  zodFieldErrors,
  type ActionState,
} from "@/lib/action-state";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { fieldValue, roundMoney } from "@/lib/forms";
import {
  formatCurrency,
  formatMonth,
  parseDateInput,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { prismaErrorMessage } from "@/lib/prisma-errors";
import { paymentSchema } from "@/lib/validation";

export async function createPayment(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const parsed = paymentSchema.safeParse({
    leaseId: fieldValue(formData, "leaseId"),
    amount: fieldValue(formData, "amount"),
    paymentDate: fieldValue(formData, "paymentDate"),
    monthFor: fieldValue(formData, "monthFor"),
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
  const amount = roundMoney(data.amount);

  let message = "";

  try {
    const lease = await prisma.lease.findUnique({
      where: { id: data.leaseId },
      include: {
        tenant: { select: { fullName: true } },
        unit: {
          select: {
            unitNumber: true,
            rentAmount: true,
            property: { select: { ownerId: true } },
          },
        },
      },
    });

    if (!lease) return errorState("The selected lease no longer exists.");
    if (lease.unit.property.ownerId !== ownerId) {
      return errorState("The selected lease no longer exists.");
    }
    if (!lease.isActive) {
      return errorState(
        "Payments can only be recorded against an active lease.",
      );
    }

    const paidSoFar = await prisma.$transaction(async (tx) => {
      const aggregate = await tx.payment.aggregate({
        where: { leaseId: lease.id, monthFor: data.monthFor },
        _sum: { amount: true },
      });

      await tx.payment.create({
        data: {
          leaseId: lease.id,
          amount,
          paymentDate: parseDateInput(data.paymentDate),
          monthFor: data.monthFor,
          method: data.method,
          reference: data.reference,
        },
      });

      return roundMoney((aggregate._sum.amount ?? 0) + amount);
    });

    const outstanding = roundMoney(lease.unit.rentAmount - paidSoFar);
    const balanceNote =
      outstanding > 0
        ? ` Remaining balance for ${formatMonth(data.monthFor)}: ${formatCurrency(outstanding, true)}.`
        : outstanding < 0
          ? ` This is ${formatCurrency(Math.abs(outstanding), true)} over the rent due (credit balance).`
          : ` ${formatMonth(data.monthFor)} is fully paid.`;

    message = `${formatCurrency(amount, true)} received from ${lease.tenant.fullName} for Unit ${lease.unit.unitNumber}.${balanceNote}`;
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not record the payment. Please try again."),
    );
  }

  return successState(message);
}
