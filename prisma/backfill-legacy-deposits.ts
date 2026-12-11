import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const legacyLeases = await prisma.lease.findMany({
    where: { depositTrackingStartedAt: null },
    select: {
      id: true,
      isActive: true,
      depositAmount: true,
      createdAt: true,
    },
  });

  if (legacyLeases.length === 0) {
    console.log("No legacy lease deposits need backfilling.");
    return;
  }

  const marker = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.depositTransaction.createMany({
      data: legacyLeases
        .filter((lease) => lease.isActive && lease.depositAmount > 0)
        .map((lease) => ({
          id: `legacy-deposit-${lease.id}`,
          leaseId: lease.id,
          type: "RECEIVED" as const,
          amount: lease.depositAmount,
          transactionDate: lease.createdAt,
          reference: "Migrated from existing lease deposit",
        })),
      skipDuplicates: true,
    });

    await tx.lease.updateMany({
      where: {
        id: { in: legacyLeases.map((lease) => lease.id) },
        depositTrackingStartedAt: null,
      },
      data: { depositTrackingStartedAt: marker },
    });
  });

  console.log(`Marked ${legacyLeases.length} legacy leases for deposit tracking.`);
}

main()
  .catch((error: unknown) => {
    console.error("Could not backfill legacy deposits:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });