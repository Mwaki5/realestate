import "dotenv/config";
import { prisma } from "./src/lib/prisma";

async function main() {
  const owner = await prisma.rentalOwner.findFirst({
    where: { businessName: "Unit Flow Check" },
    include: {
      properties: { include: { units: true } },
      tenants: true,
    },
  });
  if (!owner) throw new Error("owner missing");
  const leases = await prisma.lease.findMany({
    where: { unit: { property: { ownerId: owner.id } } },
    include: {
      tenant: { select: { fullName: true } },
      unit: { select: { unitNumber: true, status: true } },
    },
  });
  console.log(
    JSON.stringify(
      {
        units: owner.properties[0]?.units.map((u) => ({
          n: u.unitNumber,
          s: u.status,
        })),
        leases: leases.map((l) => ({
          tenant: l.tenant.fullName,
          unit: l.unit.unitNumber,
          unitStatus: l.unit.status,
          active: l.isActive,
          deposit: l.depositAmount,
        })),
      },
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
