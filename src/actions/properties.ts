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
import { prismaErrorMessage } from "@/lib/prisma-errors";
import { propertySchema } from "@/lib/validation";

export async function createProperty(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const parsed = propertySchema.safeParse({
    name: fieldValue(formData, "name"),
    address: fieldValue(formData, "address"),
    description: fieldValue(formData, "description"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  try {
    await prisma.property.create({
      data: { ...parsed.data, ownerId },
    });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not create the property. Please try again."),
    );
  }

  return successState(`${parsed.data.name} was added.`);
}

export async function updateProperty(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing property reference.");

  const parsed = propertySchema.safeParse({
    name: fieldValue(formData, "name"),
    address: fieldValue(formData, "address"),
    description: fieldValue(formData, "description"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const property = await prisma.property.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });
  if (!property) return errorState("This property no longer exists.");

  try {
    await prisma.property.update({ where: { id }, data: parsed.data });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not update the property. Please try again."),
    );
  }

  return successState("Property updated.");
}

export async function deleteProperty(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing property reference.");

  const property = await prisma.property.findUnique({
    where: { id, ownerId },
    select: { name: true },
  });
  if (!property) return errorState("This property no longer exists.");

  const activeLeases = await prisma.lease.count({
    where: { isActive: true, unit: { propertyId: id } },
  });

  if (activeLeases > 0) {
    return errorState(
      `“${property.name}” has ${activeLeases} active lease${
        activeLeases === 1 ? "" : "s"
      }. End the lease${activeLeases === 1 ? "" : "s"} before deleting it.`,
    );
  }

  try {
    await prisma.property.delete({ where: { id } });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not delete the property. Please try again."),
    );
  }

  return successState(`${property.name} was deleted.`);
}
