/**
 * Seed script — realistic, date-relative demo data.
 *
 * Run with: npm run db:seed
 * The script is destructive: it clears the existing tables first.
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth/password";

const now = new Date();

function addDays(base: Date, days: number): Date {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
}

function monthKeyFromOffset(offset: number): string {
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Noon local time avoids date-only fields shifting across timezones. */
function dateInMonth(offset: number, day: number): Date {
  return new Date(now.getFullYear(), now.getMonth() + offset, day, 12);
}

type Method = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY";

type PaymentSeed = {
  monthOffset: number;
  amount: number;
  day: number;
  method: Method;
  reference?: string;
};

const methods: Method[] = ["BANK_TRANSFER", "MOBILE_MONEY", "CASH"];

/**
 * Creates payments for the previous two months plus the current month.
 * `currentAmount` may be a partial amount or null (unpaid).
 */
function recentPayments(
  rent: number,
  currentAmount: number | null,
  referencePrefix: string,
): PaymentSeed[] {
  const payments: PaymentSeed[] = [];

  for (const offset of [-2, -1]) {
    const month = monthKeyFromOffset(offset);
    payments.push({
      monthOffset: offset,
      amount: rent,
      day: 4 + (Math.abs(offset) % 2),
      method: methods[Math.abs(offset) % methods.length],
      reference: `${referencePrefix}-${month}`,
    });
  }

  if (currentAmount !== null && currentAmount > 0) {
    payments.push({
      monthOffset: 0,
      amount: currentAmount,
      day: 3,
      method: "BANK_TRANSFER",
      reference: `${referencePrefix}-${monthKeyFromOffset(0)}`,
    });
  }

  return payments;
}

/** Historical payments for a lease that already ended. */
function historyPayments(
  rent: number,
  offsets: number[],
  referencePrefix: string,
): PaymentSeed[] {
  return offsets.map((offset, index) => ({
    monthOffset: offset,
    amount: rent,
    day: 5,
    method: methods[index % methods.length],
    reference: `${referencePrefix}-${monthKeyFromOffset(offset)}`,
  }));
}

type ExpenseSeed = {
  property: string;
  monthOffset: number;
  day: number;
  amount: number;
  description: string;
};

/** Recurring running costs for the current and previous two months. */
const expenseSeed: ExpenseSeed[] = [
  // Current month
  { property: "Riverside Apartments", monthOffset: 0, day: 2, amount: 480, description: "A105 plumbing repair" },
  { property: "Riverside Apartments", monthOffset: 0, day: 6, amount: 320, description: "Courtyard landscaping" },
  { property: "Oakwood Villas", monthOffset: 0, day: 3, amount: 650, description: "Common area cleaning contract" },
  { property: "Oakwood Villas", monthOffset: 0, day: 7, amount: 380, description: "Garden irrigation service" },
  { property: "The Metro Lofts", monthOffset: 0, day: 4, amount: 950, description: "Elevator maintenance" },
  { property: "The Metro Lofts", monthOffset: 0, day: 8, amount: 540, description: "Rooftop lounge supplies" },

  // Previous month
  { property: "Riverside Apartments", monthOffset: -1, day: 14, amount: 1250, description: "Gutter cleaning and roof inspection" },
  { property: "Riverside Apartments", monthOffset: -1, day: 22, amount: 610, description: "Water heater replacement (A102)" },
  { property: "Oakwood Villas", monthOffset: -1, day: 9, amount: 650, description: "Common area cleaning contract" },
  { property: "Oakwood Villas", monthOffset: -1, day: 19, amount: 430, description: "Pool pump repair" },
  { property: "The Metro Lofts", monthOffset: -1, day: 11, amount: 950, description: "Elevator maintenance" },
  { property: "The Metro Lofts", monthOffset: -1, day: 25, amount: 780, description: "Security system upgrade" },

  // Two months ago
  { property: "Riverside Apartments", monthOffset: -2, day: 8, amount: 320, description: "Courtyard landscaping" },
  { property: "Oakwood Villas", monthOffset: -2, day: 13, amount: 650, description: "Common area cleaning contract" },
  { property: "Oakwood Villas", monthOffset: -2, day: 24, amount: 1150, description: "Exterior repainting (villa B)" },
  { property: "The Metro Lofts", monthOffset: -2, day: 6, amount: 950, description: "Elevator maintenance" },
  { property: "The Metro Lofts", monthOffset: -2, day: 18, amount: 460, description: "Lobby lighting repairs" },
];

const propertySeed = [
  {
    name: "Riverside Apartments",
    address: "128 Riverside Drive, Austin, TX 78704",
    description:
      "A boutique 12-unit community on the river walk with covered parking, a shared courtyard and on-site management.",
    units: [
      { unitNumber: "A101", type: "Studio", rentAmount: 1150, status: "OCCUPIED" },
      { unitNumber: "A102", type: "1BR", rentAmount: 1450, status: "OCCUPIED" },
      { unitNumber: "A103", type: "2BR", rentAmount: 1850, status: "OCCUPIED" },
      { unitNumber: "A104", type: "1BR", rentAmount: 1425, status: "OCCUPIED" },
      { unitNumber: "A105", type: "Studio", rentAmount: 1100, status: "MAINTENANCE" },
    ],
  },
  {
    name: "Oakwood Villas",
    address: "42 Oakwood Lane, Denver, CO 80206",
    description:
      "Quiet garden-style villas with in-unit laundry, private patios and quick access to City Park.",
    units: [
      { unitNumber: "B201", type: "2BR", rentAmount: 2100, status: "OCCUPIED" },
      { unitNumber: "B202", type: "3BR", rentAmount: 2650, status: "OCCUPIED" },
      { unitNumber: "B203", type: "1BR", rentAmount: 1600, status: "OCCUPIED" },
      { unitNumber: "B204", type: "2BR", rentAmount: 2050, status: "VACANT" },
    ],
  },
  {
    name: "The Metro Lofts",
    address: "900 Market Street, Seattle, WA 98101",
    description:
      "Downtown loft living with a rooftop lounge, gym and secured entry — steps from the light rail.",
    units: [
      { unitNumber: "C301", type: "Studio", rentAmount: 1750, status: "OCCUPIED" },
      { unitNumber: "C302", type: "1BR", rentAmount: 2200, status: "OCCUPIED" },
      { unitNumber: "C303", type: "2BR", rentAmount: 2900, status: "OCCUPIED" },
      { unitNumber: "C304", type: "Penthouse", rentAmount: 3800, status: "VACANT" },
    ],
  },
];

const tenantSeed = [
  { fullName: "Sarah Mitchell", email: "sarah.mitchell@example.com", phone: "(512) 555-0142", idNumber: "TX-DL-482193" },
  { fullName: "James Carter", email: "james.carter@example.com", phone: "(512) 555-0187", idNumber: "TX-DL-771204" },
  { fullName: "Priya Raman", email: "priya.raman@example.com", phone: "(512) 555-0119", idNumber: "TX-DL-930588" },
  { fullName: "Liam O'Connor", email: "liam.oconnor@example.com", phone: "(512) 555-0136", idNumber: "TX-DL-284410" },
  { fullName: "Daniel Okafor", email: "daniel.okafor@example.com", phone: "(303) 555-0224", idNumber: "CO-DL-551209" },
  { fullName: "Emily Chen", email: "emily.chen@example.com", phone: "(303) 555-0288", idNumber: "CO-DL-667341" },
  { fullName: "Nia Thompson", email: "nia.thompson@example.com", phone: "(303) 555-0215", idNumber: "CO-DL-118726" },
  { fullName: "Marcus Johnson", email: "marcus.johnson@example.com", phone: "(206) 555-0311", idNumber: "WA-DL-884512" },
  { fullName: "Sofia Alvarez", email: "sofia.alvarez@example.com", phone: "(206) 555-0356", idNumber: "WA-DL-209874" },
  { fullName: "Ethan Park", email: "ethan.park@example.com", phone: "(206) 555-0372", idNumber: "WA-DL-445901" },
  { fullName: "Maya Patel", email: "maya.patel@example.com", phone: "(303) 555-0290", idNumber: "CO-DL-330127" },
  { fullName: "Oliver Grant", email: "oliver.grant@example.com", phone: "(206) 555-0338", idNumber: null },
];

type LeaseSeed = {
  tenantEmail: string;
  property: string;
  unitNumber: string;
  startDaysAgo: number;
  endDaysFromNow: number;
  depositAmount: number;
  isActive: boolean;
  payments: PaymentSeed[];
};

const leaseSeed: LeaseSeed[] = [
  {
    tenantEmail: "sarah.mitchell@example.com",
    property: "Riverside Apartments",
    unitNumber: "A101",
    startDaysAgo: 410,
    endDaysFromNow: 320,
    depositAmount: 1150,
    isActive: true,
    payments: recentPayments(1150, 1150, "RC-A101"),
  },
  {
    tenantEmail: "james.carter@example.com",
    property: "Riverside Apartments",
    unitNumber: "A102",
    startDaysAgo: 300,
    endDaysFromNow: 245,
    depositAmount: 1450,
    isActive: true,
    payments: recentPayments(1450, 1450, "RC-A102"),
  },
  {
    tenantEmail: "priya.raman@example.com",
    property: "Riverside Apartments",
    unitNumber: "A103",
    startDaysAgo: 540,
    endDaysFromNow: 180,
    depositAmount: 1850,
    isActive: true,
    // Partially paid this month to demonstrate outstanding balances.
    payments: recentPayments(1850, 900, "RC-A103"),
  },
  {
    tenantEmail: "liam.oconnor@example.com",
    property: "Riverside Apartments",
    unitNumber: "A104",
    startDaysAgo: 330,
    endDaysFromNow: 45,
    depositAmount: 1425,
    isActive: true,
    // Unpaid this month; lease expires soon (dashboard alert).
    payments: recentPayments(1425, null, "RC-A104"),
  },
  {
    tenantEmail: "daniel.okafor@example.com",
    property: "Oakwood Villas",
    unitNumber: "B201",
    startDaysAgo: 620,
    endDaysFromNow: 210,
    depositAmount: 2100,
    isActive: true,
    payments: recentPayments(2100, 2100, "OV-B201"),
  },
  {
    tenantEmail: "emily.chen@example.com",
    property: "Oakwood Villas",
    unitNumber: "B202",
    startDaysAgo: 250,
    endDaysFromNow: 300,
    depositAmount: 2650,
    isActive: true,
    payments: recentPayments(2650, 1300, "OV-B202"),
  },
  {
    tenantEmail: "nia.thompson@example.com",
    property: "Oakwood Villas",
    unitNumber: "B203",
    startDaysAgo: 170,
    endDaysFromNow: 195,
    depositAmount: 1600,
    isActive: true,
    payments: recentPayments(1600, 1600, "OV-B203"),
  },
  {
    tenantEmail: "marcus.johnson@example.com",
    property: "The Metro Lofts",
    unitNumber: "C301",
    startDaysAgo: 480,
    endDaysFromNow: 160,
    depositAmount: 1750,
    isActive: true,
    payments: recentPayments(1750, 1750, "ML-C301"),
  },
  {
    tenantEmail: "sofia.alvarez@example.com",
    property: "The Metro Lofts",
    unitNumber: "C302",
    startDaysAgo: 295,
    endDaysFromNow: 70,
    depositAmount: 2200,
    isActive: true,
    // Partially paid this month; lease expires soon (dashboard alert).
    payments: recentPayments(2200, 1100, "ML-C302"),
  },
  {
    tenantEmail: "ethan.park@example.com",
    property: "The Metro Lofts",
    unitNumber: "C303",
    startDaysAgo: 210,
    endDaysFromNow: 155,
    depositAmount: 2900,
    isActive: true,
    payments: recentPayments(2900, 2900, "ML-C303"),
  },
  // ---- Historical (ended) leases on currently vacant units ----
  {
    tenantEmail: "maya.patel@example.com",
    property: "Oakwood Villas",
    unitNumber: "B204",
    startDaysAgo: 420,
    endDaysFromNow: -60,
    depositAmount: 2050,
    isActive: false,
    payments: historyPayments(2050, [-8, -7, -6, -5, -4, -3], "OV-B204"),
  },
  {
    tenantEmail: "oliver.grant@example.com",
    property: "The Metro Lofts",
    unitNumber: "C304",
    startDaysAgo: 500,
    endDaysFromNow: -150,
    depositAmount: 3800,
    isActive: false,
    payments: historyPayments(3800, [-11, -10, -9, -8, -7, -6], "ML-C304"),
  },
];

async function main() {
  console.log("🌱 Seeding rental management database...");

  // Clear in dependency order.
  await prisma.expense.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.lease.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.property.deleteMany();
  await prisma.user.deleteMany({ where: { role: { not: "SUPER_ADMIN" } } });
  await prisma.rentalOwner.deleteMany();

  const demoOwner = await prisma.rentalOwner.create({
    data: {
      businessName: "Rently Demo Rentals",
      status: "APPROVED",
      approvedAt: now,
    },
  });
  const users = [
    {
      email: "owner@rently.app",
      name: "Alex Morgan",
      role: "OWNER",
      password: "rently-owner-2026",
    },
    {
      email: "manager@rently.app",
      name: "Jordan Lee",
      role: "MANAGER",
      password: "rently-manager-2026",
    },
  ];

  for (const user of users) {
    await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: await hashPassword(user.password),
        ownerId: demoOwner.id,
      },
    });
  }

  const unitIds = new Map<string, string>();
  const propertyIds = new Map<string, string>();
  let unitCount = 0;

  for (const property of propertySeed) {
    const created = await prisma.property.create({
      data: {
        name: property.name,
        address: property.address,
        description: property.description,
        ownerId: demoOwner.id,
      },
    });
    propertyIds.set(property.name, created.id);

    for (const unit of property.units) {
      const createdUnit = await prisma.unit.create({
        data: {
          unitNumber: unit.unitNumber,
          type: unit.type,
          rentAmount: unit.rentAmount,
          status: unit.status,
          propertyId: created.id,
        },
      });
      unitIds.set(`${property.name}::${unit.unitNumber}`, createdUnit.id);
      unitCount += 1;
    }
  }

  const tenantIds = new Map<string, string>();
  for (const tenant of tenantSeed) {
    const created = await prisma.tenant.create({
      data: { ...tenant, ownerId: demoOwner.id },
    });
    tenantIds.set(tenant.email, created.id);
  }

  let leaseCount = 0;
  let paymentCount = 0;

  for (const lease of leaseSeed) {
    const unitId = unitIds.get(`${lease.property}::${lease.unitNumber}`);
    const tenantId = tenantIds.get(lease.tenantEmail);

    if (!unitId || !tenantId) {
      throw new Error(`Missing relation for lease on ${lease.property} ${lease.unitNumber}`);
    }

    const startDate = addDays(now, -lease.startDaysAgo);
    const endDate = addDays(now, lease.endDaysFromNow);

    await prisma.lease.create({
      data: {
        unitId,
        tenantId,
        startDate,
        endDate,
        depositAmount: lease.depositAmount,
        depositTrackingStartedAt: now,
        isActive: lease.isActive,
        depositTransactions: {
          create: [
            {
              type: "RECEIVED",
              amount: lease.depositAmount,
              transactionDate: startDate,
              method: "BANK_TRANSFER",
            },
            ...(!lease.isActive
              ? [
                  {
                    type: "REFUNDED" as const,
                    amount: lease.depositAmount,
                    transactionDate: endDate,
                    method: "BANK_TRANSFER",
                  },
                ]
              : []),
          ],
        },
        payments: {
          create: lease.payments.map((payment) => ({
            amount: payment.amount,
            paymentDate: dateInMonth(payment.monthOffset, payment.day),
            monthFor: monthKeyFromOffset(payment.monthOffset),
            method: payment.method,
            reference: payment.reference,
          })),
        },
      },
    });

    leaseCount += 1;
    paymentCount += lease.payments.length;
  }

  let expenseCount = 0;

  for (const expense of expenseSeed) {
    const propertyId = propertyIds.get(expense.property);

    if (!propertyId) {
      throw new Error(`Missing property for expense on ${expense.property}`);
    }

    await prisma.expense.create({
      data: {
        propertyId,
        amount: expense.amount,
        expenseDate: dateInMonth(expense.monthOffset, expense.day),
        monthFor: monthKeyFromOffset(expense.monthOffset),
        description: expense.description,
      },
    });

    expenseCount += 1;
  }

  console.log(`✅ Seed complete:`);
  console.log(`   Users:      ${users.length}`);
  console.log(`   Properties: ${propertySeed.length}`);
  console.log(`   Units:      ${unitCount}`);
  console.log(`   Tenants:    ${tenantSeed.length}`);
  console.log(`   Leases:     ${leaseCount}`);
  console.log(`   Payments:   ${paymentCount}`);
  console.log(`   Expenses:   ${expenseCount}`);
}

main()
  .catch((error) => {
    console.error("❌ Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
