import { Prisma } from "@prisma/client";

export function isPrismaKnownError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError;
}

export function isUniqueConstraintError(error: unknown): boolean {
  return isPrismaKnownError(error) && error.code === "P2002";
}

export function isRecordNotFoundError(error: unknown): boolean {
  return isPrismaKnownError(error) && error.code === "P2025";
}

export function uniqueTarget(error: unknown): string[] {
  if (!isPrismaKnownError(error)) return [];
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  return [];
}

export function prismaErrorMessage(error: unknown, fallback: string): string {
  if (isUniqueConstraintError(error)) {
    return "A record with these details already exists.";
  }
  if (isRecordNotFoundError(error)) {
    return "The record could not be found. It may have been removed.";
  }
  console.error("[prisma]", error);
  return fallback;
}
