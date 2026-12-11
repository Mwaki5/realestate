import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
} from "./session";

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionForToken(token);
}

export async function getSessionForToken(
  token: string,
): Promise<SessionUser | null> {
  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      ownerId: true,
      authVersion: true,
      owner: { select: { status: true } },
    },
  });

  if (!user || !user.isActive) return null;
  if (session.authVersion !== user.authVersion) return null;
  if (user.role === "SUPER_ADMIN") {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      ownerId: null,
      authVersion: user.authVersion,
    };
  }
  if (
    (user.role !== "OWNER" && user.role !== "MANAGER") ||
    !user.ownerId ||
    user.owner?.status !== "APPROVED" ||
    session.ownerId !== user.ownerId
  ) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    ownerId: user.ownerId,
    authVersion: user.authVersion,
  };
}

/** Redirects to the login page when there is no valid session. */
export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireOwnerSession(): Promise<
  SessionUser & { ownerId: string }
> {
  const session = await requireSession();
  if (session.role === "SUPER_ADMIN") redirect("/super-admin/owners");
  const ownerId = session.ownerId;
  if (!ownerId) redirect("/login");
  return { ...session, ownerId };
}

export async function requireSuperAdminSession(): Promise<SessionUser> {
  const session = await requireSession();
  if (session.role !== "SUPER_ADMIN") redirect("/");
  return session;
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const store = await cookies();

  store.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
