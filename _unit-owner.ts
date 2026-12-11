import "dotenv/config";
import { prisma } from "./src/lib/prisma";
import { hashPassword } from "./src/lib/auth/password";

async function main() {
  const email = "unit-flow@rently.test";
  const passwordHash = await hashPassword("unit-flow-pass-2026");

  const owner = await prisma.rentalOwner.create({
    data: {
      businessName: "Unit Flow Check",
      status: "APPROVED",
      approvedAt: new Date(),
    },
  });

  const user = await prisma.user.create({
    data: {
      name: "Unit Flow Check",
      email,
      passwordHash,
      role: "OWNER",
      ownerId: owner.id,
    },
  });

  console.log({ ownerId: owner.id, userId: user.id });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
