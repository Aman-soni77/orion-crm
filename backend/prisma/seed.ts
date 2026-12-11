import { PrismaClient, ProductStatus, Role, CustomerType, LeadSource, LeadStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PERMISSIONS: { code: string; description: string; resource: string; action: string }[] = [
  { code: "products.read", description: "Read catalogue records, including drafts", resource: "products", action: "read" },
  { code: "products.write", description: "Create, update, and archive products", resource: "products", action: "write" },
  { code: "enquiries.read", description: "Read enquiries", resource: "enquiries", action: "read" },
  { code: "enquiries.write", description: "Update enquiry status", resource: "enquiries", action: "write" },
  { code: "customers.read", description: "Read customer records", resource: "customers", action: "read" },
  { code: "customers.write", description: "Create and update customer records", resource: "customers", action: "write" },
  { code: "leads.read", description: "Read leads", resource: "leads", action: "read" },
  { code: "leads.write", description: "Manage leads", resource: "leads", action: "write" },
  { code: "visits.read", description: "Read sales visits", resource: "visits", action: "read" },
  { code: "visits.write", description: "Record sales visits", resource: "visits", action: "write" },
  { code: "quotations.read", description: "Read quotations in an assigned context", resource: "quotations", action: "read" },
  { code: "quotations.write", description: "Create and revise quotations", resource: "quotations", action: "write" },
  { code: "quotations.approve", description: "Approve quotations above the discount threshold", resource: "quotations", action: "approve" },
  { code: "orders.read", description: "Read orders", resource: "orders", action: "read" },
  { code: "orders.write", description: "Update order fulfilment", resource: "orders", action: "write" },
  { code: "orders.verify_po", description: "Mark purchase-order verification complete", resource: "orders", action: "verify_po" },
  { code: "invoices.read", description: "Read invoices and payments", resource: "invoices", action: "read" },
  { code: "invoices.write", description: "Record invoices and payments", resource: "invoices", action: "write" },
  { code: "users.read", description: "Read users", resource: "users", action: "read" },
  { code: "users.write", description: "Manage users and roles", resource: "users", action: "write" },
  { code: "territories.read", description: "Read territories", resource: "territories", action: "read" },
  { code: "territories.write", description: "Manage territory assignments", resource: "territories", action: "write" },
  { code: "settings.read", description: "Read configurable business rules", resource: "settings", action: "read" },
  { code: "settings.write", description: "Update configurable business rules", resource: "settings", action: "write" },
];

const ROLE_PERMISSIONS: Record<Role, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((item) => item.code),
  DIRECTOR_MANAGEMENT: [
    "products.read",
    "products.write",
    "enquiries.read",
    "customers.read",
    "leads.read",
    "visits.read",
    "quotations.read",
    "quotations.approve",
    "orders.read",
    "invoices.read",
    "invoices.write",
    "users.read",
    "territories.read",
    "settings.read",
    "settings.write",
  ],
  SALES_HEAD: [
    "products.read",
    "products.write",
    "enquiries.read",
    "enquiries.write",
    "customers.read",
    "customers.write",
    "leads.read",
    "leads.write",
    "visits.read",
    "quotations.read",
    "quotations.write",
    "quotations.approve",
    "orders.read",
    "orders.write",
    "territories.read",
    "territories.write",
    "settings.read",
  ],
  REGIONAL_SALES_MANAGER: [
    "products.read",
    "enquiries.read",
    "enquiries.write",
    "customers.read",
    "customers.write",
    "leads.read",
    "leads.write",
    "visits.read",
    "visits.write",
    "quotations.read",
    "quotations.write",
    "quotations.approve",
    "orders.read",
    "orders.write",
    "territories.read",
  ],
  SALES_EXECUTIVE: [
    "products.read",
    "enquiries.read",
    "enquiries.write",
    "customers.read",
    "customers.write",
    "leads.read",
    "leads.write",
    "visits.read",
    "visits.write",
    "quotations.read",
    "quotations.write",
    "orders.read",
    "orders.write",
    "territories.read",
  ],
  TECHNICAL_TEAM: ["products.read", "enquiries.read", "customers.read", "quotations.read"],
  ACCOUNTS_TEAM: ["customers.read", "orders.read", "orders.verify_po", "invoices.read", "invoices.write", "quotations.read"],
  OPERATIONS_TEAM: ["products.read", "orders.read", "orders.write", "customers.read"],
  CUSTOMER_DEALER: ["enquiries.read", "quotations.read", "orders.read", "invoices.read"],
};

const SEED_PASSWORD = "Orion@12345";

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: permission,
      create: permission,
    });
  }

  const permissions = await prisma.permission.findMany();
  const permissionByCode = new Map(permissions.map((item) => [item.code, item.id]));

  for (const [role, codes] of Object.entries(ROLE_PERMISSIONS) as [Role, string[]][]) {
    for (const code of codes) {
      const permissionId = permissionByCode.get(code);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { role_permissionId: { role, permissionId } },
        update: {},
        create: { role, permissionId },
      });
    }
  }

  await prisma.businessRule.upsert({
    where: { key: "quotation.discount_approval_threshold_percent" },
    update: {},
    create: {
      key: "quotation.discount_approval_threshold_percent",
      description:
        "Quotations with a discount strictly greater than this percentage require manager approval. The value is configurable.",
      numericValue: 10,
      isActive: true,
    },
  });

  const west = await prisma.territory.upsert({
    where: { code: "WEST" },
    update: {},
    create: { name: "West India", code: "WEST", region: "West", state: "Maharashtra", country: "IN" },
  });
  const north = await prisma.territory.upsert({
    where: { code: "NORTH" },
    update: {},
    create: { name: "North India", code: "NORTH", region: "North", state: "Delhi", country: "IN" },
  });
  const south = await prisma.territory.upsert({
    where: { code: "SOUTH" },
    update: {},
    create: { name: "South India", code: "SOUTH", region: "South", state: "Tamil Nadu", country: "IN" },
  });

  const users: { email: string; firstName: string; lastName: string; role: Role; phone: string }[] = [
    { email: "superadmin@orion.local", firstName: "Asha", lastName: "Mehta", role: Role.SUPER_ADMIN, phone: "9000000001" },
    { email: "director@orion.local", firstName: "Rohan", lastName: "Kapoor", role: Role.DIRECTOR_MANAGEMENT, phone: "9000000002" },
    { email: "saleshead@orion.local", firstName: "Neha", lastName: "Shah", role: Role.SALES_HEAD, phone: "9000000003" },
    { email: "rsm.west@orion.local", firstName: "Vikram", lastName: "Patil", role: Role.REGIONAL_SALES_MANAGER, phone: "9000000004" },
    { email: "sales.west@orion.local", firstName: "Karan", lastName: "Desai", role: Role.SALES_EXECUTIVE, phone: "9000000005" },
    { email: "technical@orion.local", firstName: "Meera", lastName: "Iyer", role: Role.TECHNICAL_TEAM, phone: "9000000006" },
    { email: "accounts@orion.local", firstName: "Sanjay", lastName: "Rao", role: Role.ACCOUNTS_TEAM, phone: "9000000007" },
    { email: "operations@orion.local", firstName: "Priya", lastName: "Nair", role: Role.OPERATIONS_TEAM, phone: "9000000008" },
  ];

  const createdUsers: Record<string, string> = {};
  for (const user of users) {
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      update: { passwordHash, role: user.role, isActive: true },
      create: { ...user, passwordHash },
    });
    createdUsers[user.email] = saved.id;
  }

  await prisma.territoryAssignment.upsert({
    where: { userId_territoryId: { userId: createdUsers["rsm.west@orion.local"], territoryId: west.id } },
    update: { isPrimary: true },
    create: { userId: createdUsers["rsm.west@orion.local"], territoryId: west.id, isPrimary: true },
  });
  await prisma.territoryAssignment.upsert({
    where: { userId_territoryId: { userId: createdUsers["sales.west@orion.local"], territoryId: west.id } },
    update: { isPrimary: true },
    create: { userId: createdUsers["sales.west@orion.local"], territoryId: west.id, isPrimary: true },
  });
  await prisma.territoryAssignment.upsert({
    where: { userId_territoryId: { userId: createdUsers["rsm.west@orion.local"], territoryId: north.id } },
    update: {},
    create: { userId: createdUsers["saleshead@orion.local"], territoryId: north.id, isPrimary: true },
  }).catch(() => undefined);

  const salesHeadNorth = await prisma.territoryAssignment.findUnique({
    where: { userId_territoryId: { userId: createdUsers["saleshead@orion.local"], territoryId: north.id } },
  });
  if (!salesHeadNorth) {
    await prisma.territoryAssignment.create({
      data: { userId: createdUsers["saleshead@orion.local"], territoryId: north.id, isPrimary: false },
    });
  }

  const dealerCompany = await prisma.customer.upsert({
    where: { id: "seed-customer-dealer" },
    update: {},
    create: {
      id: "seed-customer-dealer",
      companyName: "Harbour Lift Components",
      legalName: "Harbour Lift Components Pvt Ltd",
      type: CustomerType.DEALER,
      email: "dealer@orion.local",
      phone: "9000000009",
      city: "Mumbai",
      state: "Maharashtra",
      country: "IN",
      assignedSalespersonId: createdUsers["sales.west@orion.local"],
      territoryId: west.id,
      requirementNotes: "Regular demand for elevator ropes and galvanized general-purpose ropes.",
      contacts: {
        create: {
          name: "Imran Qureshi",
          designation: "Purchase Manager",
          email: "dealer@orion.local",
          phone: "9000000009",
          isPrimary: true,
        },
      },
    },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-oem" },
    update: {},
    create: {
      id: "seed-customer-oem",
      companyName: "Deccan Crane Works",
      type: CustomerType.CUSTOMER,
      email: "purchase@deccan-crane.example",
      phone: "9000000010",
      city: "Pune",
      state: "Maharashtra",
      assignedSalespersonId: createdUsers["sales.west@orion.local"],
      territoryId: west.id,
      requirementNotes: "Needs crane ropes with mill certificates.",
      contacts: {
        create: { name: "Lata Kulkarni", designation: "Buyer", email: "purchase@deccan-crane.example", isPrimary: true },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: "dealer@orion.local" },
    update: { passwordHash, customerId: dealerCompany.id, role: Role.CUSTOMER_DEALER, isActive: true },
    create: {
      email: "dealer@orion.local",
      phone: "9000000009",
      passwordHash,
      firstName: "Imran",
      lastName: "Qureshi",
      role: Role.CUSTOMER_DEALER,
      customerId: dealerCompany.id,
    },
  });

  const categories = [
    { name: "General Purpose", slug: "general-purpose", description: "Ropes for lifting, haulage, and general engineering." },
    { name: "Elevator", slug: "elevator", description: "Traction ropes for passenger and goods lifts." },
    { name: "Crane", slug: "crane", description: "Hoist and boom ropes for cranes." },
    { name: "Stainless Steel", slug: "stainless-steel", description: "Corrosion-resistant stainless wire ropes." },
    { name: "Rotation Resistant", slug: "rotation-resistant", description: "Low-rotation ropes for unguided lifts." },
    { name: "Speciality", slug: "speciality", description: "Coated, compacted, and application-specific ropes." },
  ];

  const categoryIds: Record<string, string> = {};
  for (const category of categories) {
    const saved = await prisma.productCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: category,
    });
    categoryIds[category.slug] = saved.id;
  }

  const products = [
    {
      sku: "WR-GP-6X19-08",
      name: "General Purpose Wire Rope 8 mm 6x19",
      segment: "General Engineering",
      category: "general-purpose",
      construction: "6x19",
      diameterMm: 8,
      grade: "1770",
      coating: "Galvanized",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 32.4,
      tensileStrengthMpa: 1770,
      weightPerMeterKg: 0.23,
      standard: "IS 2266",
      description: "Galvanized fibre-core rope for general lifting, winching, and workshop hoists.",
      internalListPrice: 86,
    },
    {
      sku: "WR-GP-6X19-12",
      name: "General Purpose Wire Rope 12 mm 6x19",
      segment: "General Engineering",
      category: "general-purpose",
      construction: "6x19",
      diameterMm: 12,
      grade: "1770",
      coating: "Galvanized",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 72.8,
      tensileStrengthMpa: 1770,
      weightPerMeterKg: 0.52,
      standard: "IS 2266",
      description: "Mid-diameter galvanized rope used on small cranes, slings, and material hoists.",
      internalListPrice: 148,
    },
    {
      sku: "WR-GP-6X36-16",
      name: "Flexible Wire Rope 16 mm 6x36 IWRC",
      segment: "General Engineering",
      category: "general-purpose",
      construction: "6x36",
      diameterMm: 16,
      grade: "1960",
      coating: "Ungalvanized",
      coreType: "IWRC",
      layDirection: "RHOL",
      breakingLoadKn: 156,
      tensileStrengthMpa: 1960,
      weightPerMeterKg: 1.01,
      standard: "EN 12385-4",
      description: "Flexible independent wire-rope core construction for reeving systems that need fatigue resistance.",
      internalListPrice: 265,
    },
    {
      sku: "WR-EL-8X19-10",
      name: "Elevator Traction Rope 10 mm 8x19",
      segment: "Elevator",
      category: "elevator",
      construction: "8x19",
      diameterMm: 10,
      grade: "1570",
      coating: "Ungalvanized",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 48.2,
      tensileStrengthMpa: 1570,
      weightPerMeterKg: 0.36,
      standard: "IS 14665",
      description: "Traction rope for passenger lifts, supplied with matched elongation for parallel reeving.",
      internalListPrice: 172,
    },
    {
      sku: "WR-EL-8X19-13",
      name: "Elevator Traction Rope 13 mm 8x19",
      segment: "Elevator",
      category: "elevator",
      construction: "8x19",
      diameterMm: 13,
      grade: "1570",
      coating: "Ungalvanized",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 81.5,
      tensileStrengthMpa: 1570,
      weightPerMeterKg: 0.61,
      standard: "IS 14665",
      description: "Higher-capacity lift rope for goods elevators and mid-rise passenger installations.",
      internalListPrice: 228,
    },
    {
      sku: "WR-CR-6X36-18",
      name: "Crane Hoist Rope 18 mm 6x36 IWRC",
      segment: "Crane",
      category: "crane",
      construction: "6x36",
      diameterMm: 18,
      grade: "1960",
      coating: "Ungalvanized",
      coreType: "IWRC",
      layDirection: "RHLL",
      breakingLoadKn: 198,
      tensileStrengthMpa: 1960,
      weightPerMeterKg: 1.28,
      standard: "IS 2266",
      description: "Lang-lay hoist rope for EOT cranes, selected for drum winding and abrasion resistance.",
      internalListPrice: 340,
    },
    {
      sku: "WR-CR-6X36-22",
      name: "Crane Hoist Rope 22 mm 6x36 IWRC",
      segment: "Crane",
      category: "crane",
      construction: "6x36",
      diameterMm: 22,
      grade: "2160",
      coating: "Ungalvanized",
      coreType: "IWRC",
      layDirection: "RHLL",
      breakingLoadKn: 318,
      tensileStrengthMpa: 2160,
      weightPerMeterKg: 1.92,
      standard: "EN 12385-4",
      description: "High-tensile crane rope for heavier hoist duties. Supplied with test certificate on request.",
      internalListPrice: 515,
    },
    {
      sku: "WR-SS-7X19-06",
      name: "Stainless Steel Wire Rope 6 mm 7x19",
      segment: "Marine",
      category: "stainless-steel",
      construction: "7x19",
      diameterMm: 6,
      grade: "1570",
      coating: "Stainless AISI 316",
      coreType: "WSC",
      layDirection: "RHOL",
      breakingLoadKn: 18.6,
      tensileStrengthMpa: 1570,
      weightPerMeterKg: 0.14,
      standard: "AISI 316",
      description: "Flexible stainless rope for architectural rigging, marine fittings, and corrosive environments.",
      internalListPrice: 210,
    },
    {
      sku: "WR-SS-7X7-04",
      name: "Stainless Steel Wire Rope 4 mm 7x7",
      segment: "Marine",
      category: "stainless-steel",
      construction: "7x7",
      diameterMm: 4,
      grade: "1570",
      coating: "Stainless AISI 304",
      coreType: "WSC",
      layDirection: "RHOL",
      breakingLoadKn: 8.9,
      tensileStrengthMpa: 1570,
      weightPerMeterKg: 0.07,
      standard: "AISI 304",
      description: "Stiffer stainless construction for guard rails, control cables, and light suspension.",
      internalListPrice: 145,
    },
    {
      sku: "WR-RR-35X7-14",
      name: "Rotation Resistant Rope 14 mm 35x7",
      segment: "Crane",
      category: "rotation-resistant",
      construction: "35x7",
      diameterMm: 14,
      grade: "1960",
      coating: "Galvanized",
      coreType: "WSC",
      layDirection: "RHOL",
      breakingLoadKn: 128,
      tensileStrengthMpa: 1960,
      weightPerMeterKg: 0.84,
      standard: "EN 12385-4",
      description: "Multi-strand rotation-resistant rope for single-part lifts where the load must stay stable.",
      internalListPrice: 390,
    },
    {
      sku: "WR-MN-6X19-20",
      name: "Mining Haulage Rope 20 mm 6x19",
      segment: "Mining",
      category: "general-purpose",
      construction: "6x19",
      diameterMm: 20,
      grade: "1770",
      coating: "Galvanized",
      coreType: "IWRC",
      layDirection: "RHOL",
      breakingLoadKn: 214,
      tensileStrengthMpa: 1770,
      weightPerMeterKg: 1.58,
      standard: "IS 1855",
      description: "Galvanized haulage rope for mine winders and inclined haulage with higher abrasion exposure.",
      internalListPrice: 360,
    },
    {
      sku: "WR-SP-6X19-10-PVC",
      name: "PVC Coated Wire Rope 10 mm 6x19",
      segment: "General Engineering",
      category: "speciality",
      construction: "6x19",
      diameterMm: 10,
      grade: "1770",
      coating: "PVC Coated",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 45.1,
      tensileStrengthMpa: 1770,
      weightPerMeterKg: 0.41,
      finish: "Clear PVC",
      standard: "IS 2266",
      description: "Galvanized rope with a PVC jacket for barrier lines, gym equipment, and finished architectural runs.",
      internalListPrice: 198,
    },
    {
      sku: "WR-OG-6X36-24",
      name: "Oilfield Wire Rope 24 mm 6x36 IWRC",
      segment: "Oil and Gas",
      category: "crane",
      construction: "6x36",
      diameterMm: 24,
      grade: "1960",
      coating: "Galvanized",
      coreType: "IWRC",
      layDirection: "RHOL",
      breakingLoadKn: 352,
      tensileStrengthMpa: 1960,
      weightPerMeterKg: 2.28,
      standard: "API 9A",
      description: "Galvanized drilling and servicing rope for oilfield hoisting, supplied to API 9A practice.",
      internalListPrice: 640,
    },
    {
      sku: "WR-MR-6X24-12",
      name: "Marine Mooring Rope 12 mm 6x24",
      segment: "Marine",
      category: "general-purpose",
      construction: "6x24",
      diameterMm: 12,
      grade: "1570",
      coating: "Galvanized",
      coreType: "FC",
      layDirection: "RHOL",
      breakingLoadKn: 64.5,
      tensileStrengthMpa: 1570,
      weightPerMeterKg: 0.49,
      standard: "IS 2266",
      description: "Flexible galvanized rope for mooring lines, cargo lashing, and harbour handling.",
      internalListPrice: 156,
    },
  ];

  const creatorId = createdUsers["superadmin@orion.local"];

  for (const item of products) {
    const slug = `${item.name}-${item.sku}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const searchDocument = [item.sku, item.name, item.segment, item.construction, item.grade, item.coating, item.coreType, item.standard, item.description]
      .join(" ")
      .toLowerCase();

    const product = await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        searchDocument,
        status: ProductStatus.ACTIVE,
        isPubliclyListed: true,
        internalListPrice: item.internalListPrice,
      },
      create: {
        sku: item.sku,
        name: item.name,
        slug,
        segment: item.segment,
        categoryId: categoryIds[item.category],
        construction: item.construction,
        diameterMm: item.diameterMm,
        grade: item.grade,
        coating: item.coating,
        coreType: item.coreType,
        layDirection: item.layDirection,
        breakingLoadKn: item.breakingLoadKn,
        tensileStrengthMpa: item.tensileStrengthMpa,
        weightPerMeterKg: item.weightPerMeterKg,
        finish: item.finish,
        standard: item.standard,
        description: item.description,
        searchDocument,
        status: ProductStatus.ACTIVE,
        unit: "metre",
        internalListPrice: item.internalListPrice,
        currency: "INR",
        minOrderQty: 50,
        isPubliclyListed: true,
        createdById: creatorId,
      },
    });

    const imageCount = await prisma.productImage.count({ where: { productId: product.id } });
    if (imageCount === 0) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: `https://placehold.co/800x600/1f3a4d/f4f1ea?text=${encodeURIComponent(item.sku)}`,
          altText: item.name,
          sortOrder: 0,
          isPrimary: true,
        },
      });
    }

    const sheetCount = await prisma.productDatasheet.count({ where: { productId: product.id } });
    if (sheetCount === 0) {
      await prisma.productDatasheet.create({
        data: {
          productId: product.id,
          title: `${item.sku} technical datasheet`,
          fileUrl: `https://example.com/datasheets/${item.sku.toLowerCase()}.pdf`,
          mimeType: "application/pdf",
        },
      });
    }
  }

  const northSales = await prisma.user.upsert({
    where: { email: "sales.north@orion.local" },
    update: { passwordHash, role: Role.SALES_EXECUTIVE, isActive: true },
    create: {
      email: "sales.north@orion.local",
      phone: "9000000011",
      passwordHash,
      firstName: "Anil",
      lastName: "Mehra",
      role: Role.SALES_EXECUTIVE,
    },
  });
  await prisma.territoryAssignment.upsert({
    where: { userId_territoryId: { userId: northSales.id, territoryId: north.id } },
    update: { isPrimary: true },
    create: { userId: northSales.id, territoryId: north.id, isPrimary: true },
  });

  await prisma.customer.upsert({
    where: { id: "seed-customer-north" },
    update: {},
    create: {
      id: "seed-customer-north",
      companyName: "Yamuna Hoists",
      type: CustomerType.CUSTOMER,
      email: "buyer@yamuna-hoists.example",
      phone: "9000000012",
      city: "Delhi",
      state: "Delhi",
      assignedSalespersonId: northSales.id,
      territoryId: north.id,
      requirementNotes: "North territory account used to verify sales scope.",
      contacts: {
        create: { name: "Ritu Bansal", designation: "Purchase", email: "buyer@yamuna-hoists.example", isPrimary: true },
      },
    },
  });

  const westSalesId = createdUsers["sales.west@orion.local"];
  await prisma.lead.upsert({
    where: { leadNumber: "LED-SEED-WEST-1" },
    update: {},
    create: {
      leadNumber: "LED-SEED-WEST-1",
      customerId: "seed-customer-oem",
      assignedSalespersonId: westSalesId,
      createdById: westSalesId,
      territoryId: west.id,
      source: LeadSource.FIELD,
      status: LeadStatus.ASSIGNED,
      title: "Deccan Crane Works — crane rope replenishment",
      prospectCompany: "Deccan Crane Works",
      notes: "Field lead for the Pune crane account.",
    },
  });

  await prisma.lead.upsert({
    where: { leadNumber: "LED-SEED-NORTH-1" },
    update: {},
    create: {
      leadNumber: "LED-SEED-NORTH-1",
      customerId: "seed-customer-north",
      assignedSalespersonId: northSales.id,
      createdById: northSales.id,
      territoryId: north.id,
      source: LeadSource.FIELD,
      status: LeadStatus.IN_PROGRESS,
      title: "Yamuna Hoists — hoist rope trial",
      prospectCompany: "Yamuna Hoists",
      notes: "North territory lead used to verify regional scope.",
    },
  });

  const existingFollowUp = await prisma.followUp.findFirst({
    where: { salespersonId: westSalesId, note: "Call Deccan Crane Works about the crane rope trial." },
  });
  if (!existingFollowUp) {
    await prisma.followUp.create({
      data: {
        salespersonId: westSalesId,
        customerId: "seed-customer-oem",
        dueAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        note: "Call Deccan Crane Works about the crane rope trial.",
      },
    });
  }

  const seededProducts = await prisma.product.findMany({ select: { id: true, sku: true } });
  for (const product of seededProducts) {
    await prisma.inventoryItem.upsert({
      where: { productId: product.id },
      update: {},
      create: {
        productId: product.id,
        availableQty: product.sku === "WR-OG-6X36-24" ? 20 : 250,
        reservedQty: 0,
      },
    });
  }

  console.log(`Seeded ${products.length} wire rope products.`);
  console.log(`Seed users sign in with password ${SEED_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
