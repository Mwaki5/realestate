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
import { unitSchema, unitStatusSchema } from "@/lib/validation";

function unitPayload(formData: FormData, status?: string) {
  return {
    propertyId: fieldValue(formData, "propertyId"),
    unitNumber: fieldValue(formData, "unitNumber"),
    type: fieldValue(formData, "type"),
    rentAmount: fieldValue(formData, "rentAmount"),
    status: status ?? fieldValue(formData, "status"),
  };
}

export async function createUnit(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  // New units always start vacant; only a lease can mark them occupied.
  const parsed = unitSchema.safeParse(unitPayload(formData, "VACANT"));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const property = await prisma.property.findUnique({
    where: { id: parsed.data.propertyId, ownerId },
    select: { id: true },
  });
  if (!property) return errorState("The selected property no longer exists.");

  try {
    await prisma.unit.create({
      data: { ...parsed.data, status: "VACANT" },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("That unit number already exists for this property.", {
        unitNumber: "This unit number is already in use.",
      });
    }
    return errorState(
      prismaErrorMessage(error, "Could not create the unit. Please try again."),
    );
  }

  return successState(`Unit ${parsed.data.unitNumber} was added.`);
}

export async function updateUnit(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing unit reference.");

  const parsed = unitSchema.safeParse(unitPayload(formData));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const unit = await prisma.unit.findUnique({
    where: { id },
    select: { unitNumber: true, propertyId: true, status: true },
  });
  if (!unit) return errorState("This unit no longer exists.");

  const [property, ownedUnit] = await Promise.all([
    prisma.property.findUnique({
      where: { id: parsed.data.propertyId, ownerId },
      select: { id: true },
    }),
    prisma.unit.findFirst({
      where: { id, property: { ownerId } },
      select: { id: true },
    }),
  ]);
  if (!property) return errorState("The selected property no longer exists.");
  if (!ownedUnit) return errorState("This unit no longer exists.");

  if (parsed.data.status === "OCCUPIED" && unit.status !== "OCCUPIED") {
    return errorState(
      "Units become occupied automatically when a lease starts.",
    );
  }

  if (parsed.data.status !== "OCCUPIED") {
    const activeLease = await prisma.lease.findFirst({
      where: { unitId: id, isActive: true },
      select: { id: true },
    });
    if (activeLease) {
      return errorState(
        `Unit ${unit.unitNumber} has an active lease. End the lease before changing its status.`,
      );
    }
  }

  try {
    await prisma.unit.update({ where: { id }, data: parsed.data });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("That unit number already exists for this property.", {
        unitNumber: "This unit number is already in use.",
      });
    }
    return errorState(
      prismaErrorMessage(error, "Could not update the unit. Please try again."),
    );
  }

  return successState(`Unit ${parsed.data.unitNumber} was updated.`);
}

export async function setUnitStatus(
  unitId: string,
  status: string,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  if (!unitId) return errorState("Missing unit reference.");

  const parsed = unitStatusSchema.safeParse(status);
  if (!parsed.success) return errorState("Select a valid unit status.");
  if (parsed.data === "OCCUPIED") {
    return errorState(
      "Units become occupied automatically when a lease starts.",
    );
  }

  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    select: { unitNumber: true, property: { select: { ownerId: true } } },
  });
  if (!unit || unit.property.ownerId !== ownerId) {
    return errorState("This unit no longer exists.");
  }

  const activeLease = await prisma.lease.findFirst({
    where: { unitId, isActive: true },
    select: { id: true },
  });
  if (activeLease) {
    return errorState(
      `Unit ${unit.unitNumber} has an active lease. End the lease before changing its status.`,
    );
  }

  try {
    await prisma.unit.update({
      where: { id: unitId },
      data: { status: parsed.data },
    });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not update the unit status."),
    );
  }

  return successState(
    `Unit ${unit.unitNumber} marked as ${parsed.data.toLowerCase()}.`,
  );
}

export async function deleteUnit(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing unit reference.");

  const unit = await prisma.unit.findFirst({
    where: { id, property: { ownerId } },
    select: { unitNumber: true, _count: { select: { leases: true } } },
  });
  if (!unit) return errorState("This unit no longer exists.");

  if (unit._count.leases > 0) {
    return errorState(
      `Unit ${unit.unitNumber} has lease history and cannot be deleted. Mark it as maintenance instead.`,
    );
  }

  try {
    await prisma.unit.delete({ where: { id } });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not delete the unit. Please try again."),
    );
  }

  return successState(`Unit ${unit.unitNumber} was deleted.`);
}
