import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { Prisma, PrismaClient, ProductStatus } from "@prisma/client";
import { buildSpecColumns } from "../lib/specColumns";

dotenv.config();

const prisma = new PrismaClient();
const dryRun = process.argv.includes("--dry-run");
const root = path.resolve(__dirname, "../..");
const cataloguePath = path.join(root, "data/orion-website-catalogue.json");
const uploadRoot = path.join(root, "uploads/catalogue");
const publicBase = (process.env.PUBLIC_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");

const categoryDescriptions: Record<string, string> = {
  "general-engineering-ropes": "Wire ropes for lifting, rigging, boring, piling, and general industrial machinery.",
  "crane-ropes": "Crane ropes for mobile, dockside, tower, and lattice boom cranes.",
  "elevator-ropes": "Ropes for governor, door, and hoisting applications.",
  "fishing-and-shipping-ropes": "Galvanized ropes for mooring, fishing, and marine duty.",
  "haulage-ropes": "Ropes for passenger ropeways, aerial haulage, and material handling.",
  "mining-ropes": "Hoist, drag, trip, dump, and winding ropes for mining duty.",
  "oil-and-offshore-drilling-ropes": "Ropes for anchor mooring, pendant lines, and offshore duty.",
  "ropes-for-adventure-sports": "Ropes for zipline, flying fox, and rope crossing.",
  "structural-systems-and-safety-systems": "Ropes for barriers, suspension, and rock-fall protection.",
};

interface CatalogueImage {
  url: string;
  role?: string;
  isPrimary?: boolean;
  localFile?: string;
  mimeType?: string;
}

interface CatalogueProduct {
  sourceUrl: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  constructionCode?: string;
  construction?: { layType?: string; surfaceFinish?: string; coreTypes?: string; availableGrades?: string };
  categories: { slug: string; name: string }[];
  images: CatalogueImage[];
  datasheet?: { title: string; fileUrl: string; mimeType?: string };
  specNote?: string;
  units?: { mass?: string | null; breakingForce?: string | null; massUnitPrintedOnPage?: boolean };
  specRows: Record<string, number>[];
  features?: { title: string; description?: string }[];
  applications?: { title: string; subtitle?: string }[];
}

interface CatalogueFile {
  categories: { slug: string; name: string }[];
  products: CatalogueProduct[];
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function copyImage(product: CatalogueProduct, image: CatalogueImage, index: number) {
  if (!image.localFile) return null;
  const from = path.resolve(root, image.localFile.replace(/^backend\//, ""));
  if (!fs.existsSync(from)) return null;
  const filename = path.basename(from);
  const destination = path.join(uploadRoot, product.slug, filename);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(from, destination);
  }
  return {
    url: `${publicBase}/uploads/catalogue/${product.slug}/${encodeURIComponent(filename)}`,
    altText: product.name,
    sortOrder: index,
    isPrimary: Boolean(image.isPrimary) || index === 0,
    mimeType: image.mimeType ?? null,
  };
}

function downloadDatasheet(product: CatalogueProduct): { fileUrl: string; missing: boolean } {
  const remote = product.datasheet?.fileUrl;
  if (!remote) return { fileUrl: "", missing: true };
  const destination = path.join(uploadRoot, product.slug, "datasheet.pdf");
  if (dryRun) return { fileUrl: remote, missing: false };
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const result = spawnSync("curl", ["-fsSL", "--retry", "2", "--max-time", "40", "-o", destination, remote], {
    encoding: "utf8",
  });
  if (result.status !== 0 || !fs.existsSync(destination) || fs.statSync(destination).size < 1000) {
    return { fileUrl: remote, missing: true };
  }
  return { fileUrl: `${publicBase}/uploads/catalogue/${product.slug}/datasheet.pdf`, missing: false };
}

async function main() {
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, "utf8")) as CatalogueFile;
  const report = {
    dryRun,
    categories: catalogue.categories.length,
    products: catalogue.products.length,
    created: [] as string[],
    updated: [] as string[],
    specRows: 0,
    images: 0,
    missingImages: [] as string[],
    missingDatasheets: [] as string[],
    missingUnits: [] as string[],
    skippedDuplicateDiameters: [] as string[],
  };

  if (!dryRun) {
    for (const category of catalogue.categories) {
      await prisma.productCategory.upsert({
        where: { slug: category.slug },
        update: { name: category.name, description: categoryDescriptions[category.slug] },
        create: {
          name: category.name,
          slug: category.slug,
          description: categoryDescriptions[category.slug],
        },
      });
    }
  }

  for (const product of catalogue.products) {
    const rows = [...product.specRows].sort((a, b) => Number(a.dia) - Number(b.dia));
    const seen = new Set<number>();
    const uniqueRows = rows.filter((row) => {
      const diameter = Number(row.dia);
      if (seen.has(diameter)) {
        report.skippedDuplicateDiameters.push(`${product.slug} ${diameter}`);
        return false;
      }
      seen.add(diameter);
      return Number.isFinite(diameter);
    });
    const sample = uniqueRows[0] ?? {};
    const massUnit = product.units?.massUnitPrintedOnPage ? product.units.mass ?? "kg per 100 metres" : null;
    const forceText = product.units?.breakingForce ?? "";
    const forceUnit = forceText.toLowerCase().includes("kn") ? "kN" : null;
    if (!massUnit) report.missingUnits.push(`${product.slug} mass unit is not printed on the source page`);
    const columns = uniqueRows.length ? buildSpecColumns(sample, { massUnit, forceUnit }) : [];
    const grades = product.construction?.availableGrades || [...new Set(columns.flatMap((column) => column.grade ? [column.grade] : []))].join(" / ");
    const coating = product.construction?.surfaceFinish || "Not stated on the source page";
    const coreType = product.construction?.coreTypes || "Not stated on the source page";
    const diameters = uniqueRows.map((row) => Number(row.dia));
    const images = product.images
      .map((image, index) => copyImage(product, image, index))
      .filter((image): image is NonNullable<typeof image> => image != null);
    if (!images.length) report.missingImages.push(product.slug);
    report.images += images.length;
    report.specRows += uniqueRows.length;
    const datasheet = downloadDatasheet(product);
    if (datasheet.missing) report.missingDatasheets.push(product.slug);

    const primaryCategorySlug = product.categories[0]?.slug;
    if (dryRun) {
      report.created.push(product.slug);
      continue;
    }

    const categoryRecords = await prisma.productCategory.findMany({
      where: { slug: { in: product.categories.map((category) => category.slug) } },
    });
    const primary = categoryRecords.find((category) => category.slug === primaryCategorySlug) ?? categoryRecords[0];
    if (!primary) throw new Error(`No category for ${product.slug}`);
    const sku = `WEB-${slugify(product.slug).toUpperCase().replace(/-/g, "").slice(0, 24)}`;
    const existing = await prisma.product.findUnique({ where: { sourceSlug: product.slug } });
    const data = {
      sku: existing?.sku ?? sku,
      name: product.name,
      slug: product.slug,
      segment: primary.name,
      categoryId: primary.id,
      construction: product.constructionCode || product.name,
      constructionCode: product.constructionCode,
      diameterMm: diameters[0] ?? existing?.diameterMm ?? 1,
      diameterMinMm: diameters[0] ?? null,
      diameterMaxMm: diameters.at(-1) ?? null,
      grade: grades || "Not stated on the source page",
      coating,
      coreType,
      layDirection: product.construction?.layType ?? null,
      breakingLoadKn: null,
      finish: coating,
      description: [product.tagline, product.description].filter(Boolean).join("\n\n"),
      searchDocument: [sku, product.name, product.constructionCode, primary.name, product.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
      status: ProductStatus.ACTIVE,
      isPubliclyListed: true,
      sourceSlug: product.slug,
      sourceUrl: product.sourceUrl,
      specNote: product.specNote || null,
      specColumns: columns as unknown as Prisma.InputJsonValue,
      internalListPrice: null,
    };

    const saved = existing
      ? await prisma.product.update({ where: { id: existing.id }, data })
      : await prisma.product.create({ data });
    if (existing) report.updated.push(product.slug);
    else report.created.push(product.slug);

    await prisma.productCategoryLink.deleteMany({ where: { productId: saved.id } });
    await prisma.productSpecRow.deleteMany({ where: { productId: saved.id } });
    await prisma.productHighlight.deleteMany({ where: { productId: saved.id } });
    await prisma.productImage.deleteMany({ where: { productId: saved.id } });
    await prisma.productDatasheet.deleteMany({ where: { productId: saved.id } });
    if (categoryRecords.length) {
      await prisma.productCategoryLink.createMany({
        data: categoryRecords.map((category) => ({ productId: saved.id, categoryId: category.id })),
      });
    }
    if (uniqueRows.length) {
      await prisma.productSpecRow.createMany({
        data: uniqueRows.map((row, index) => {
          const values = { ...row };
          delete values.dia;
          return { productId: saved.id, diameterMm: Number(row.dia), sortOrder: index, values };
        }),
      });
    }
    const highlights = [
      ...(product.features ?? []).map((item, index) => ({
        productId: saved.id,
        kind: "feature",
        title: item.title,
        body: item.description ?? null,
        sortOrder: index,
      })),
      ...(product.applications ?? []).map((item, index) => ({
        productId: saved.id,
        kind: "application",
        title: item.title,
        body: item.subtitle ?? null,
        sortOrder: index,
      })),
    ];
    if (highlights.length) await prisma.productHighlight.createMany({ data: highlights });
    if (images.length) {
      await prisma.productImage.createMany({
        data: images.map((image) => ({
          productId: saved.id,
          url: image.url,
          altText: image.altText,
          sortOrder: image.sortOrder,
          isPrimary: image.isPrimary,
        })),
      });
    }
    if (product.datasheet && datasheet.fileUrl) {
      await prisma.productDatasheet.create({
        data: {
          productId: saved.id,
          title: product.datasheet.title,
          fileUrl: datasheet.fileUrl,
          mimeType: "application/pdf",
        },
      });
    }
  }

  const reportPath = path.join(root, "data/catalogue-import-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    dryRun,
    categories: report.categories,
    products: report.products,
    created: report.created.length,
    updated: report.updated.length,
    specRows: report.specRows,
    images: report.images,
    missingImages: report.missingImages,
    missingDatasheets: report.missingDatasheets.length,
    missingMassUnits: report.missingUnits.length,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
