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
  console.log(
    JSON.stringify(
      {
        owner: owner?.businessName,
        properties: owner?.properties.map((property) => ({
          name: property.name,
          units: property.units.map((unit) => ({
            number: unit.unitNumber,
            status: unit.status,
            rent: unit.rentAmount,
          })),
        })),
        tenants: owner?.tenants.map((tenant) => tenant.fullName),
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
