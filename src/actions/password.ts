"use server";

import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import {
  errorState,
  successState,
  zodFieldErrors,
  type ActionState,
} from "@/lib/action-state";
import { requireOwnerSession, requireSuperAdminSession, clearSessionCookie } from "@/lib/auth/session-server";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { fieldValue } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import {
  changePasswordSchema,
  resetPasswordSchema,
} from "@/lib/validation";

class PasswordResetError extends Error {}

export async function changeOwnerPassword(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireOwnerSession();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: fieldValue(formData, "currentPassword"),
    newPassword: fieldValue(formData, "newPassword"),
    confirmPassword: fieldValue(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return errorState("Please correct the highlighted fields.", zodFieldErrors(parsed.error));
  }

  const user = await prisma.user.findFirst({
    where: { id: session.id, ownerId: session.ownerId },
    select: { passwordHash: true },
  });
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return errorState("Your current password is incorrect.", {
      currentPassword: "Check your current password.",
    });
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.id },
      data: { passwordHash, authVersion: { increment: 1 } },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: session.id } }),
  ]);

  await clearSessionCookie();
  redirect("/login?passwordUpdated=1");
}

export async function createOwnerPasswordResetLink(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireSuperAdminSession();
  const userId = fieldValue(formData, "userId");
  if (!userId) return errorState("The owner account was not found.");

  const user = await prisma.user.findFirst({
    where: { id: userId, role: "OWNER", ownerId: { not: null } },
    select: { id: true },
  });
  if (!user) return errorState("The owner login no longer exists.");

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  const vercelUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : undefined;
  const baseUrl = configuredUrl ?? vercelUrl ??
    (process.env.NODE_ENV === "production" ? undefined : "http://localhost:3000");
  if (!baseUrl) {
    return errorState("Set NEXT_PUBLIC_APP_URL before creating password reset links.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("base64url");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: { tokenHash, userId: user.id, expiresAt },
    }),
  ]);

  return successState(`${baseUrl}/reset-password?token=${encodeURIComponent(token)}`);
}

export async function completePasswordReset(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: fieldValue(formData, "token"),
    newPassword: fieldValue(formData, "newPassword"),
    confirmPassword: fieldValue(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return errorState("Please correct the highlighted fields.", zodFieldErrors(parsed.error));
  }

  const tokenHash = createHash("sha256")
    .update(parsed.data.token)
    .digest("base64url");
  const validToken = await prisma.passwordResetToken.findFirst({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!validToken) {
    return errorState("This reset link is invalid or has expired. Ask the administrator for a new one.");
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ tokenHash: string }>>`
        SELECT "tokenHash" FROM "PasswordResetToken"
        WHERE "tokenHash" = ${tokenHash}
        FOR UPDATE
      `;

      const reset = await tx.passwordResetToken.findFirst({
        where: { tokenHash, expiresAt: { gt: new Date() } },
        select: { userId: true },
      });
      if (!reset) {
        throw new PasswordResetError("This reset link is invalid or has expired. Ask the administrator for a new one.");
      }

      await tx.user.update({
        where: { id: reset.userId },
        data: { passwordHash, authVersion: { increment: 1 } },
      });
      await tx.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
    });
  } catch (error) {
    if (error instanceof PasswordResetError) return errorState(error.message);
    console.error("[password reset] Could not complete password reset.");
    return errorState("Could not reset the password. Please try again.");
  }

  await clearSessionCookie();
  redirect("/login?passwordUpdated=1");
}