"use server";

import {
  errorState,
  successState,
  zodFieldErrors,
  type ActionState,
} from "@/lib/action-state";
import { requireOwnerSession } from "@/lib/auth/session-server";
import { fieldValue, roundMoney } from "@/lib/forms";
import { formatCurrency, parseDateInput } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { prismaErrorMessage } from "@/lib/prisma-errors";
import { expenseSchema } from "@/lib/validation";

function expensePayload(formData: FormData) {
  return {
    propertyId: fieldValue(formData, "propertyId"),
    amount: fieldValue(formData, "amount"),
    expenseDate: fieldValue(formData, "expenseDate"),
    monthFor: fieldValue(formData, "monthFor"),
    description: fieldValue(formData, "description"),
  };
}

export async function createExpense(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const parsed = expenseSchema.safeParse(expensePayload(formData));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const data = parsed.data;

  const property = await prisma.property.findFirst({
    where: { id: data.propertyId, ownerId },
    select: { name: true },
  });
  if (!property) return errorState("The selected property no longer exists.");

  try {
    await prisma.expense.create({
      data: {
        propertyId: data.propertyId,
        amount: roundMoney(data.amount),
        expenseDate: parseDateInput(data.expenseDate),
        monthFor: data.monthFor,
        description: data.description,
      },
    });
  } catch (error) {
    return errorState(
      prismaErrorMessage(
        error,
        "Could not record the expense. Please try again.",
      ),
    );
  }

  return successState(
    `${formatCurrency(roundMoney(data.amount), true)} expense recorded for ${property.name}.`,
  );
}

export async function updateExpense(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing expense reference.");

  const parsed = expenseSchema.safeParse(expensePayload(formData));
  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const data = parsed.data;

  const existing = await prisma.expense.findFirst({
    where: { id, property: { ownerId } },
    select: { id: true },
  });
  if (!existing) return errorState("This expense no longer exists.");

  const property = await prisma.property.findFirst({
    where: { id: data.propertyId, ownerId },
    select: { id: true },
  });
  if (!property) return errorState("The selected property no longer exists.");

  try {
    await prisma.expense.update({
      where: { id },
      data: {
        propertyId: data.propertyId,
        amount: roundMoney(data.amount),
        expenseDate: parseDateInput(data.expenseDate),
        monthFor: data.monthFor,
        description: data.description,
      },
    });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not update the expense. Please try again."),
    );
  }

  return successState("Expense updated.");
}

export async function deleteExpense(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { ownerId } = await requireOwnerSession();

  const id = fieldValue(formData, "id");
  if (!id) return errorState("Missing expense reference.");

  const expense = await prisma.expense.findFirst({
    where: { id, property: { ownerId } },
    include: { property: { select: { name: true } } },
  });
  if (!expense) return errorState("This expense no longer exists.");

  try {
    await prisma.expense.delete({ where: { id } });
  } catch (error) {
    return errorState(
      prismaErrorMessage(error, "Could not delete the expense. Please try again."),
    );
  }

  return successState(`Expense for ${expense.property.name} was deleted.`);
}
