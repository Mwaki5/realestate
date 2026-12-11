import { prisma } from "@/lib/prisma";
import type { SessionUser } from "./session";
import { verifyPassword } from "./password";

export type CredentialResult =
  | { status: "authenticated"; user: SessionUser }
  | { status: "pending" }
  | { status: "rejected" };

/**
 * A syntactically valid hash used when the email is unknown, so a failed login
 * costs the same as a real one and cannot be used to enumerate accounts.
 */
const DUMMY_HASH = `scrypt$16384$8$1$${"A".repeat(22)}$${"A".repeat(86)}`;

export async function verifyCredentials(
  email: string,
  password: string,
): Promise<CredentialResult | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { owner: { select: { status: true } } },
  });
  const matches = await verifyPassword(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );

  if (!user || !user.isActive || !matches) return null;
  if (user.role === "SUPER_ADMIN") {
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      status: "authenticated",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        ownerId: null,
        authVersion: user.authVersion,
      },
    };
  }
  if (user.role !== "OWNER" && user.role !== "MANAGER") return null;
  if (!user.ownerId || !user.owner) return null;
  if (user.owner.status === "PENDING") return { status: "pending" };
  if (user.owner.status !== "APPROVED") return { status: "rejected" };

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    status: "authenticated",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      ownerId: user.ownerId,
      authVersion: user.authVersion,
    },
  };
}
