import { Prisma, ProductStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { storeFile } from "../lib/storage";
import { createTtlCache } from "../lib/ttlCache";

/** Public catalogue reads. Cleared on every catalogue write made through this service. */
const catalogueCache = createTtlCache(120_000);

export function invalidateCatalogueCache() {
  catalogueCache.clear();
}

const publicProductInclude = {
  category: { select: { id: true, name: true, slug: true } },
  categoryLinks: { include: { category: { select: { id: true, name: true, slug: true } } } },
  images: { orderBy: { sortOrder: "asc" as const } },
  datasheets: true,
  specRows: { orderBy: { sortOrder: "asc" as const } },
  highlights: { orderBy: { sortOrder: "asc" as const } },
} satisfies Prisma.ProductInclude;

type ProductRecord = Prisma.ProductGetPayload<{ include: typeof publicProductInclude }>;

/** Catalogue responses never include internalListPrice or any other price field. */
export function toCatalogueProduct(product: ProductRecord) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    segment: product.segment,
    category: product.category,
    construction: product.construction,
    diameterMm: Number(product.diameterMm),
    grade: product.grade,
    coating: product.coating,
    coreType: product.coreType,
    layDirection: product.layDirection,
    breakingLoadKn: product.breakingLoadKn == null ? null : Number(product.breakingLoadKn),
    constructionCode: product.constructionCode,
    sourceUrl: product.sourceUrl,
    specNote: product.specNote,
    specColumns: product.specColumns,
    diameterMinMm: product.diameterMinMm == null ? null : Number(product.diameterMinMm),
    diameterMaxMm: product.diameterMaxMm == null ? null : Number(product.diameterMaxMm),
    categories: (product.categoryLinks.length
      ? product.categoryLinks.map((link) => link.category)
      : [product.category]),
    specRows: product.specRows.map((row) => ({
      diameterMm: Number(row.diameterMm),
      values: row.values,
    })),
    features: product.highlights
      .filter((item) => item.kind === "feature")
      .map((item) => ({ title: item.title, body: item.body })),
    applications: product.highlights
      .filter((item) => item.kind === "application")
      .map((item) => ({ title: item.title, body: item.body })),
    tensileStrengthMpa: product.tensileStrengthMpa,
    weightPerMeterKg: product.weightPerMeterKg == null ? null : Number(product.weightPerMeterKg),
    finish: product.finish,
    standard: product.standard,
    description: product.description,
    status: product.status,
    unit: product.unit,
    minOrderQty: product.minOrderQty == null ? null : Number(product.minOrderQty),
    isPubliclyListed: product.isPubliclyListed,
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      altText: image.altText,
      sortOrder: image.sortOrder,
      isPrimary: image.isPrimary,
    })),
    datasheets: product.datasheets.map((sheet) => ({
      id: sheet.id,
      title: sheet.title,
      fileUrl: sheet.fileUrl,
      mimeType: sheet.mimeType,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

/** Fields a catalogue card needs. Spec tables, highlights, and datasheets stay on the detail endpoint. */
const productCardSelect = {
  id: true,
  sku: true,
  name: true,
  slug: true,
  segment: true,
  construction: true,
  constructionCode: true,
  diameterMm: true,
  diameterMinMm: true,
  diameterMaxMm: true,
  category: { select: { id: true, name: true, slug: true } },
  images: {
    orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }],
    take: 3,
    select: { id: true, url: true, altText: true, sortOrder: true, isPrimary: true },
  },
} satisfies Prisma.ProductSelect;

type ProductCardRecord = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

export function toCatalogueCard(product: ProductCardRecord) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    segment: product.segment,
    category: product.category,
    construction: product.construction,
    constructionCode: product.constructionCode,
    diameterMm: Number(product.diameterMm),
    diameterMinMm: product.diameterMinMm == null ? null : Number(product.diameterMinMm),
    diameterMaxMm: product.diameterMaxMm == null ? null : Number(product.diameterMaxMm),
    images: product.images,
    datasheets: [] as { id: string; title: string; fileUrl: string; mimeType: string | null }[],
  };
}

/** Phones cannot load localhost. Serve images from the same host the app called. */
export function rewriteMediaUrls<T extends { images: { url: string }[]; datasheets: { fileUrl: string }[] }>(
  product: T,
  baseUrl: string,
): T {
  const origin = baseUrl.replace(/\/$/, "");
  const rewrite = (url: string) => url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, origin);
  return {
    ...product,
    images: product.images.map((image) => ({ ...image, url: rewrite(image.url) })),
    datasheets: product.datasheets.map((sheet) => ({ ...sheet, fileUrl: rewrite(sheet.fileUrl) })),
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildSearchDocument(input: {
  sku: string;
  name: string;
  segment: string;
  construction: string;
  grade: string;
  coating: string;
  coreType: string;
  description: string;
  standard?: string | null;
}): string {
  return [
    input.sku,
    input.name,
    input.segment,
    input.construction,
    input.grade,
    input.coating,
    input.coreType,
    input.standard ?? "",
    input.description,
  ]
    .join(" ")
    .toLowerCase();
}

export interface ProductListQuery {
  q?: string;
  segment?: string;
  category?: string;
  construction?: string;
  grade?: string;
  coating?: string;
  coreType?: string;
  minDiameter?: number;
  maxDiameter?: number;
  specOnly?: boolean;
  status?: ProductStatus;
  page?: number;
  pageSize?: number;
  /** `card` returns the lightweight shape used by catalogue grids. */
  view?: "card" | "full";
}

function listWhere(query: ProductListQuery, audience: "public" | "admin"): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};

  if (audience === "public") {
    where.status = ProductStatus.ACTIVE;
    where.isPubliclyListed = true;
  } else if (query.status) {
    where.status = query.status;
  }

  if (query.segment) where.segment = { equals: query.segment, mode: "insensitive" };
  if (query.construction) where.construction = { equals: query.construction, mode: "insensitive" };
  if (query.grade) where.grade = { equals: query.grade, mode: "insensitive" };
  if (query.coating) where.coating = { equals: query.coating, mode: "insensitive" };
  if (query.coreType) where.coreType = { equals: query.coreType, mode: "insensitive" };
  const and: Prisma.ProductWhereInput[] = [];
  if (query.category) {
    const categoryMatch = {
      OR: [
        { slug: { equals: query.category, mode: "insensitive" as const } },
        { id: query.category },
        { name: { equals: query.category, mode: "insensitive" as const } },
      ],
    };
    and.push({
      OR: [{ category: categoryMatch }, { categoryLinks: { some: { category: categoryMatch } } }],
    });
  }
  if (query.specOnly) {
    and.push({ specRows: { some: {} } });
  }
  if (query.minDiameter != null || query.maxDiameter != null) {
    where.diameterMm = {
      ...(query.minDiameter != null ? { gte: query.minDiameter } : {}),
      ...(query.maxDiameter != null ? { lte: query.maxDiameter } : {}),
    };
  }
  if (query.q) {
    const raw = query.q.trim();
    // Construction codes are stored as "6×36" but typed as "6x36"; match either spelling.
    const variants = [
      ...new Set([raw, raw.replace(/(\d)\s*[xX]\s*(\d)/g, "$1×$2"), raw.replace(/(\d)\s*×\s*(\d)/g, "$1x$2")]),
    ];
    and.push({
      OR: variants.flatMap((variant) => [
        { searchDocument: { contains: variant.toLowerCase() } },
        { name: { contains: variant, mode: "insensitive" as const } },
        { sku: { contains: variant, mode: "insensitive" as const } },
        { constructionCode: { contains: variant, mode: "insensitive" as const } },
      ]),
    });
  }
  if (and.length) where.AND = and;

  return where;
}

async function loadProductPage(query: ProductListQuery, audience: "public" | "admin") {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
  const where = listWhere(query, audience);
  const window = { where, orderBy: [{ name: "asc" as const }], skip: (page - 1) * pageSize, take: pageSize };
  const pagination = (total: number) => ({ page, pageSize, total, totalPages: Math.ceil(total / pageSize) });

  if (query.view === "card") {
    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ ...window, select: productCardSelect, relationLoadStrategy: "join" }),
    ]);
    return { data: rows.map(toCatalogueCard), pagination: pagination(total) };
  }

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ ...window, include: publicProductInclude, relationLoadStrategy: "join" }),
  ]);
  return { data: rows.map(toCatalogueProduct), pagination: pagination(total) };
}

export function listProducts(query: ProductListQuery, audience: "public" | "admin") {
  if (audience !== "public") return loadProductPage(query, audience);
  return catalogueCache.get(`list:${JSON.stringify(query)}`, () => loadProductPage(query, audience));
}

async function loadProduct(idOrSlug: string, audience: "public" | "admin") {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      ...(audience === "public" ? { status: ProductStatus.ACTIVE, isPubliclyListed: true } : {}),
    },
    include: publicProductInclude,
    relationLoadStrategy: "join",
  });
  if (!product) {
    throw new AppError(404, "Product not found");
  }
  return toCatalogueProduct(product);
}

export function getProduct(idOrSlug: string, audience: "public" | "admin") {
  if (audience !== "public") return loadProduct(idOrSlug, audience);
  return catalogueCache.get(`product:${idOrSlug}`, () => loadProduct(idOrSlug, audience));
}

export function listFilterOptions() {
  return catalogueCache.get("filters", loadFilterOptions);
}

async function loadFilterOptions() {
  const where: Prisma.ProductWhereInput = { status: ProductStatus.ACTIVE, isPubliclyListed: true };
  const [segments, constructions, grades, coatings, coreTypes, categories, diameter] = await Promise.all([
    prisma.product.findMany({ where, distinct: ["segment"], select: { segment: true }, orderBy: { segment: "asc" } }),
    prisma.product.findMany({
      where,
      distinct: ["construction"],
      select: { construction: true },
      orderBy: { construction: "asc" },
    }),
    prisma.product.findMany({ where, distinct: ["grade"], select: { grade: true }, orderBy: { grade: "asc" } }),
    prisma.product.findMany({ where, distinct: ["coating"], select: { coating: true }, orderBy: { coating: "asc" } }),
    prisma.product.findMany({ where, distinct: ["coreType"], select: { coreType: true }, orderBy: { coreType: "asc" } }),
    prisma.productCategory.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } }),
    prisma.product.aggregate({ where, _min: { diameterMm: true }, _max: { diameterMm: true } }),
  ]);

  return {
    segments: segments.map((item) => item.segment),
    constructions: constructions.map((item) => item.construction),
    grades: grades.map((item) => item.grade),
    coatings: coatings.map((item) => item.coating),
    coreTypes: coreTypes.map((item) => item.coreType),
    categories,
    diameterMm: {
      min: diameter._min.diameterMm == null ? null : Number(diameter._min.diameterMm),
      max: diameter._max.diameterMm == null ? null : Number(diameter._max.diameterMm),
    },
  };
}

export interface ProductWriteInput {
  sku: string;
  name: string;
  segment: string;
  categoryId: string;
  construction: string;
  diameterMm: number;
  grade: string;
  coating: string;
  coreType: string;
  layDirection?: string | null;
  breakingLoadKn: number;
  tensileStrengthMpa?: number | null;
  weightPerMeterKg?: number | null;
  finish?: string | null;
  standard?: string | null;
  description: string;
  status?: ProductStatus;
  unit?: string;
  internalListPrice?: number | null;
  currency?: string;
  minOrderQty?: number | null;
  isPubliclyListed?: boolean;
  images?: { url: string; altText?: string; sortOrder?: number; isPrimary?: boolean }[];
  datasheets?: { title: string; fileUrl: string; mimeType?: string }[];
}

async function assertCategory(categoryId: string) {
  const category = await prisma.productCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw new AppError(400, "Product category not found");
}

export async function createProduct(input: ProductWriteInput, createdById: string) {
  await assertCategory(input.categoryId);
  const slugBase = slugify(`${input.name}-${input.sku}`);

  const product = await prisma.product.create({
    data: {
      sku: input.sku.trim(),
      name: input.name.trim(),
      slug: slugBase,
      segment: input.segment.trim(),
      categoryId: input.categoryId,
      construction: input.construction.trim(),
      diameterMm: input.diameterMm,
      grade: input.grade.trim(),
      coating: input.coating.trim(),
      coreType: input.coreType.trim(),
      layDirection: input.layDirection ?? null,
      breakingLoadKn: input.breakingLoadKn,
      tensileStrengthMpa: input.tensileStrengthMpa ?? null,
      weightPerMeterKg: input.weightPerMeterKg ?? null,
      finish: input.finish ?? null,
      standard: input.standard ?? null,
      description: input.description.trim(),
      searchDocument: buildSearchDocument(input),
      status: input.status ?? ProductStatus.DRAFT,
      unit: input.unit ?? "metre",
      internalListPrice: input.internalListPrice ?? null,
      currency: input.currency ?? "INR",
      minOrderQty: input.minOrderQty ?? null,
      isPubliclyListed: input.isPubliclyListed ?? true,
      createdById,
      images: input.images
        ? {
            create: input.images.map((image, index) => ({
              url: image.url,
              altText: image.altText,
              sortOrder: image.sortOrder ?? index,
              isPrimary: image.isPrimary ?? index === 0,
            })),
          }
        : undefined,
      datasheets: input.datasheets
        ? {
            create: input.datasheets.map((sheet) => ({
              title: sheet.title,
              fileUrl: sheet.fileUrl,
              mimeType: sheet.mimeType,
            })),
          }
        : undefined,
    },
    include: publicProductInclude,
  });

  invalidateCatalogueCache();
  return toCatalogueProduct(product);
}

export async function updateProduct(id: string, input: Partial<ProductWriteInput>) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Product not found");
  if (input.categoryId) await assertCategory(input.categoryId);

  const next = {
    sku: input.sku ?? existing.sku,
    name: input.name ?? existing.name,
    segment: input.segment ?? existing.segment,
    construction: input.construction ?? existing.construction,
    grade: input.grade ?? existing.grade,
    coating: input.coating ?? existing.coating,
    coreType: input.coreType ?? existing.coreType,
    description: input.description ?? existing.description,
    standard: input.standard === undefined ? existing.standard : input.standard,
  };

  const product = await prisma.product.update({
    where: { id },
    data: {
      sku: input.sku?.trim(),
      name: input.name?.trim(),
      segment: input.segment?.trim(),
      categoryId: input.categoryId,
      construction: input.construction?.trim(),
      diameterMm: input.diameterMm,
      grade: input.grade?.trim(),
      coating: input.coating?.trim(),
      coreType: input.coreType?.trim(),
      layDirection: input.layDirection,
      breakingLoadKn: input.breakingLoadKn,
      tensileStrengthMpa: input.tensileStrengthMpa,
      weightPerMeterKg: input.weightPerMeterKg,
      finish: input.finish,
      standard: input.standard,
      description: input.description?.trim(),
      searchDocument: buildSearchDocument(next),
      status: input.status,
      unit: input.unit,
      internalListPrice: input.internalListPrice,
      currency: input.currency,
      minOrderQty: input.minOrderQty,
      isPubliclyListed: input.isPubliclyListed,
      ...(input.name || input.sku
        ? { slug: slugify(`${next.name}-${next.sku}`) }
        : {}),
    },
    include: publicProductInclude,
  });

  if (input.images) {
    await prisma.productImage.deleteMany({ where: { productId: id } });
    if (input.images.length) {
      await prisma.productImage.createMany({
        data: input.images.map((image, index) => ({
          productId: id,
          url: image.url,
          altText: image.altText,
          sortOrder: image.sortOrder ?? index,
          isPrimary: image.isPrimary ?? index === 0,
        })),
      });
    }
  }

  if (input.datasheets) {
    await prisma.productDatasheet.deleteMany({ where: { productId: id } });
    if (input.datasheets.length) {
      await prisma.productDatasheet.createMany({
        data: input.datasheets.map((sheet) => ({
          productId: id,
          title: sheet.title,
          fileUrl: sheet.fileUrl,
          mimeType: sheet.mimeType,
        })),
      });
    }
  }

  invalidateCatalogueCache();
  return getProduct(product.id, "admin");
}

export async function archiveProduct(id: string) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Product not found");
  const product = await prisma.product.update({
    where: { id },
    data: { status: ProductStatus.ARCHIVED, isPubliclyListed: false },
    include: publicProductInclude,
  });
  invalidateCatalogueCache();
  return toCatalogueProduct(product);
}

export async function addProductImage(
  productId: string,
  file: { originalname: string; mimetype: string; buffer: Buffer },
  uploadedById: string,
  altText?: string,
) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError(404, "Product not found");

  const stored = await storeFile({
    folder: `products/${productId}/images`,
    originalName: file.originalname,
    mimeType: file.mimetype,
    body: file.buffer,
  });

  await prisma.storedFile.create({
    data: {
      storageKey: stored.key,
      url: stored.url,
      bucket: stored.bucket,
      mimeType: file.mimetype,
      sizeBytes: file.buffer.length,
      uploadedById,
    },
  });

  const count = await prisma.productImage.count({ where: { productId } });
  const image = await prisma.productImage.create({
    data: {
      productId,
      url: stored.url,
      storageKey: stored.key,
      altText: altText ?? product.name,
      sortOrder: count,
      isPrimary: count === 0,
    },
  });
  invalidateCatalogueCache();
  return image;
}

export async function addProductDatasheet(
  productId: string,
  file: { originalname: string; mimetype: string; buffer: Buffer },
  uploadedById: string,
  title?: string,
) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError(404, "Product not found");

  const stored = await storeFile({
    folder: `products/${productId}/datasheets`,
    originalName: file.originalname,
    mimeType: file.mimetype,
    body: file.buffer,
  });

  await prisma.storedFile.create({
    data: {
      storageKey: stored.key,
      url: stored.url,
      bucket: stored.bucket,
      mimeType: file.mimetype,
      sizeBytes: file.buffer.length,
      uploadedById,
    },
  });

  const sheet = await prisma.productDatasheet.create({
    data: {
      productId,
      title: title || file.originalname,
      fileUrl: stored.url,
      storageKey: stored.key,
      mimeType: file.mimetype,
      fileSizeBytes: file.buffer.length,
    },
  });
  invalidateCatalogueCache();
  return sheet;
}

const CATEGORY_ORDER = [
  "general-engineering-ropes",
  "crane-ropes",
  "elevator-ropes",
  "fishing-and-shipping-ropes",
  "haulage-ropes",
  "mining-ropes",
  "oil-and-offshore-drilling-ropes",
  "ropes-for-adventure-sports",
  "structural-systems-and-safety-systems",
];

export function listCategories() {
  return catalogueCache.get("categories", loadCategories);
}

async function loadCategories() {
  const rows = await prisma.productCategory.findMany({
    relationLoadStrategy: "join",
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      parentId: true,
      productLinks: {
        where: {
          product: { status: ProductStatus.ACTIVE, isPubliclyListed: true, specRows: { some: {} } },
        },
        select: { productId: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      parentId: row.parentId,
      constructionCount: row.productLinks.length,
    }))
    .sort((a, b) => {
      const aIndex = CATEGORY_ORDER.indexOf(a.slug);
      const bIndex = CATEGORY_ORDER.indexOf(b.slug);
      if (aIndex === -1 && bIndex === -1) return a.name.localeCompare(b.name);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
}

export async function createCategory(input: { name: string; description?: string; parentId?: string }) {
  const slug = slugify(input.name);
  const category = await prisma.productCategory.create({
    data: {
      name: input.name.trim(),
      slug,
      description: input.description,
      parentId: input.parentId,
    },
  });
  invalidateCatalogueCache();
  return category;
}

/** Roles allowed to maintain the catalogue. Technical staff can read admin listings. */
export const catalogueWriteRoles: Role[] = [Role.SUPER_ADMIN, Role.DIRECTOR_MANAGEMENT, Role.SALES_HEAD];
