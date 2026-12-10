"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { type ActionState, errorState, zodFieldErrors } from "@/lib/action-state";
import { verifyCredentials } from "@/lib/auth/credentials";
import {
  clearFailures,
  registerFailure,
  retryAfterMs,
} from "@/lib/auth/rate-limit";
import { safeNextPath } from "@/lib/auth/session";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/lib/auth/session-server";
import { loginSchema } from "@/lib/validation";

async function attemptKey(email: string): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    "local";
  return `${ip}|${email}`;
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

  const user = await verifyCredentials(email, password);
  if (!user) {
    registerFailure(key);
    return errorState("Incorrect email or password.");
  }

  clearFailures(key);
  await setSessionCookie(user);
  redirect(safeNextPath(next));
}

export async function logout(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
