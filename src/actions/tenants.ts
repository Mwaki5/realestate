"use server";

import {
  errorState,
  successState,
  zodFieldErrors,
  type ActionState,
} from "@/lib/action-state";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { fieldValue } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import {
  isUniqueConstraintError,
  prismaErrorMessage,
} from "@/lib/prisma-errors";
import { tenantSchema } from "@/lib/validation";

function tenantPayload(formData: FormData) {
  return {
    fullName: fieldValue(formData, "fullName"),
    email: fieldValue(formData, "email"),
    phone: fieldValue(formData, "phone"),
    idNumber: fieldValue(formData, "idNumber"),
  };
}

export async function createTenant(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const parsed = tenantSchema.safeParse(tenantPayload(formData));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  try {
    await prisma.tenant.create({
      data: { ...parsed.data, ownerId },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("A tenant with this email already exists.", {
        email: "This email is already registered.",
      });
    }
    return errorState(
      prismaErrorMessage(error, "Could not add the tenant. Please try again."),
    );
  }

  return successState(`${parsed.data.fullName} was added.`);
}

export async function updateTenant(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing tenant reference.");

  const parsed = tenantSchema.safeParse(tenantPayload(formData));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const existingTenant = await prisma.tenant.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });
  if (!existingTenant) return errorState("This tenant no longer exists.");

  try {
    await prisma.tenant.update({ where: { id }, data: parsed.data });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("A tenant with this email already exists.", {
        email: "This email is already registered.",
      });
    }
    return errorState(
      prismaErrorMessage(error, "Could not update the tenant. Please try again."),
    );
  }

  return successState("Tenant details updated.");
}

export async function deleteTenant(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing tenant reference.");

  const tenant = await prisma.tenant.findFirst({
    where: { id, ownerId },
    select: {
      fullName: true,
      _count: { select: { leases: { where: { isActive: true } } } },
    },
  });
  if (!tenant) return errorState("This tenant no longer exists.");

  if (tenant._count.leases > 0) {
    return errorState(
      `${tenant.fullName} has an active lease. End the lease before deleting this tenant.`,
    );
  }

  try {
    await prisma.tenant.delete({ where: { id } });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not delete the tenant. Please try again."),
    );
  }

  return successState(`${tenant.fullName} was deleted.`);
}
