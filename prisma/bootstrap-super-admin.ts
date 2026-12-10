import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error(
      "Set SUPER_ADMIN_EMAIL and a SUPER_ADMIN_PASSWORD of at least 12 characters before bootstrapping.",
    );
  }

  const legacyAdmins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    select: { id: true, email: true, name: true },
    take: 2,
  });
  if (legacyAdmins.length > 1) {
    throw new Error(
      "More than one legacy ADMIN account exists. Resolve the admin account manually before bootstrapping.",
    );
  }

  const existingByEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, name: true },
  });
  const legacyAdmin = legacyAdmins[0];
  const userToPromote = legacyAdmin ?? existingByEmail;
  if (legacyAdmin && legacyAdmin.email !== email) {
    throw new Error(
      `SUPER_ADMIN_EMAIL must match the existing ADMIN email (${legacyAdmin.email}) so that account can be promoted.`,
    );
  }
  if (
    existingByEmail &&
    existingByEmail.role !== "ADMIN" &&
    existingByEmail.role !== "SUPER_ADMIN"
  ) {
    throw new Error("SUPER_ADMIN_EMAIL is already used by a rental owner account.");
  }

  const passwordHash = await hashPassword(password);
  const name = userToPromote?.name ?? "Platform Admin";
  const [unownedProperties, unownedTenants, legacyManagers] =
    await Promise.all([
      prisma.property.count({ where: { ownerId: null } }),
      prisma.tenant.count({ where: { ownerId: null } }),
      prisma.user.findMany({
        where: { role: "MANAGER", ownerId: null },
        select: { id: true },
      }),
    ]);

  if (
    (unownedProperties > 0 || unownedTenants > 0) &&
    legacyManagers.length === 0
  ) {
    throw new Error(
      "Unassigned rental data exists but there is no legacy MANAGER account to own it. Assign the data before bootstrapping.",
    );
  }

  await prisma.$transaction(async (tx) => {
    if (userToPromote) {
      await tx.user.update({
        where: { id: userToPromote.id },
        data: {
          email,
          name,
          passwordHash,
          role: "SUPER_ADMIN",
          isActive: true,
          ownerId: null,
        },
      });
    } else {
      await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: "SUPER_ADMIN",
          isActive: true,
        },
      });
    }

    if (legacyManagers.length > 0) {
      const owner = await tx.rentalOwner.create({
        data: {
          businessName: "Existing Rental Portfolio",
          status: "APPROVED",
          approvedAt: new Date(),
        },
      });
      await tx.user.updateMany({
        where: { id: { in: legacyManagers.map((manager) => manager.id) } },
        data: { ownerId: owner.id },
      });
      await tx.property.updateMany({
        where: { ownerId: null },
        data: { ownerId: owner.id },
      });
      await tx.tenant.updateMany({
        where: { ownerId: null },
        data: { ownerId: owner.id },
      });
    }
  });

  console.log("Super admin ready. Legacy portfolio data was assigned separately.");
}

main()
  .catch((error) => {
    console.error("Super-admin bootstrap failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
