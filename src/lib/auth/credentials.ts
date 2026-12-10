import { prisma } from "@/lib/prisma";
import type { SessionUser } from "./session";
import { verifyPassword } from "./password";

/**
 * A syntactically valid hash used when the email is unknown, so a failed login
 * costs the same as a real one and cannot be used to enumerate accounts.
 */
const DUMMY_HASH = `scrypt$16384$8$1$${"A".repeat(22)}$${"A".repeat(86)}`;

export async function verifyCredentials(
  email: string,
  password: string,
): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await verifyPassword(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );

  if (!user || !user.isActive || !matches) return null;

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}
