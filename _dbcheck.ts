import "dotenv/config";
import { prisma } from "./src/lib/prisma";

async function main() {
  const [users, owners, properties, tenants, leases, payments] =
    await Promise.all([
      prisma.user.findMany({
        select: {
          email: true,
          role: true,
          ownerId: true,
          isActive: true,
          owner: { select: { status: true, businessName: true } },
        },
      }),
      prisma.rentalOwner.findMany({
        select: { businessName: true, status: true, _count: { select: { properties: true } } },
      }),
      prisma.property.count(),
      prisma.tenant.count(),
      prisma.lease.count(),
      prisma.payment.count(),
    ]);

  console.log(
    JSON.stringify(
      { users, owners, counts: { properties, tenants, leases, payments } },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
