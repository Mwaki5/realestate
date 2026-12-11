"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { type ActionState, errorState, zodFieldErrors } from "@/lib/action-state";
import { verifyCredentials } from "@/lib/auth/credentials";
import { hashPassword } from "@/lib/auth/password";
import {
  clearFailures,
  registerFailure,
  retryAfterMs,
} from "@/lib/auth/rate-limit";
import { safeNextPath } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/lib/auth/session-server";
import { loginSchema, ownerRegistrationSchema } from "@/lib/validation";

async function attemptKey(email: string): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    "local";
  return `${ip}|${email}`;
}

async function registrationKey(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    "local";
  return `register|${ip}`;
}

export async function login(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = formData.get("email");
  const parsed = loginSchema.safeParse({
    email: typeof raw === "string" ? raw : "",
    password:
      typeof formData.get("password") === "string"
        ? formData.get("password")
        : "",
    next: formData.get("next"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const { email, password, next } = parsed.data;
  const key = await attemptKey(email);

  const retryAfter = retryAfterMs(key);
  if (retryAfter > 0) {
    const minutes = Math.max(1, Math.ceil(retryAfter / 60_000));
    return errorState(
      `Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    );
  }

  const result = await verifyCredentials(email, password);
  if (!result) {
    registerFailure(key);
    return errorState("Incorrect email or password.");
  }

  clearFailures(key);
  if (result.status === "pending") {
    return errorState("Your registration is awaiting super-admin approval.");
  }
  if (result.status === "rejected") {
    return errorState(
      "Your owner account is not approved or has been suspended. Contact support.",
    );
  }
  await setSessionCookie(result.user);
  if (result.user.role === "SUPER_ADMIN") {
    redirect("/super-admin/owners");
  }
  redirect(safeNextPath(next));
}

export async function registerOwner(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = ownerRegistrationSchema.safeParse({
    name: formData.get("name"),
    businessName: formData.get("businessName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return errorState(
      "Please correct the highlighted fields.",
      zodFieldErrors(parsed.error),
    );
  }

  const { name, businessName, email, password } = parsed.data;
  const key = await registrationKey();
  const retryAfter = retryAfterMs(key);
  if (retryAfter > 0) {
    const minutes = Math.max(1, Math.ceil(retryAfter / 60_000));
    return errorState(
      `Too many registration attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    );
  }
  registerFailure(key);

  const passwordHash = await hashPassword(password);

  try {
    await prisma.rentalOwner.create({
      data: {
        businessName,
        status: "PENDING",
        users: {
          create: {
            name,
            email,
            passwordHash,
            role: "OWNER",
          },
        },
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("An account with this email is already registered.", {
        email: "This email is already in use.",
      });
    }
    console.error("[registration]", error);
    return errorState("Could not submit your registration. Please try again.");
  }

  return {
    status: "success",
    message:
      "Registration submitted. You can sign in once a super admin approves your account.",
  };
}

export async function logout(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
