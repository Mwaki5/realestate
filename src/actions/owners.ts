"use server";

import { revalidatePath } from "next/cache";
import {
  errorState,
  successState,
  type ActionState,
} from "@/lib/action-state";
import { requireSuperAdminSession } from "@/lib/auth/session-server";
import { fieldValue } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { prismaErrorMessage } from "@/lib/prisma-errors";

export async function setRentalOwnerStatus(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireSuperAdminSession();

  const id = fieldValue(formData, "id");
  const status = fieldValue(formData, "status");
  if (!id) return errorState("Missing rental owner reference.");
  if (status !== "APPROVED" && status !== "REJECTED") {
    return errorState("Select a valid owner status.");
  }

  const owner = await prisma.rentalOwner.findUnique({
    where: { id },
    select: { id: true, businessName: true },
  });
  if (!owner) return errorState("This rental owner no longer exists.");

  try {
    await prisma.rentalOwner.update({
      where: { id },
      data: {
        status,
        approvedAt: status === "APPROVED" ? new Date() : null,
      },
    });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not update this rental owner."),
    );
  }

  revalidatePath("/super-admin/owners");
  return successState(
    status === "APPROVED"
      ? `${owner.businessName} was approved.`
      : `${owner.businessName} was rejected.`,
  );
}
