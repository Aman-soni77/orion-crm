import { Prisma, ProductStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { storeFile } from "../lib/storage";

const publicProductInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" as const } },
  datasheets: true,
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
    breakingLoadKn: Number(product.breakingLoadKn),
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
  status?: ProductStatus;
  page?: number;
  pageSize?: number;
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
  if (query.category) {
    where.category = {
      OR: [
        { slug: { equals: query.category, mode: "insensitive" } },
        { id: query.category },
        { name: { equals: query.category, mode: "insensitive" } },
      ],
    };
  }
  if (query.minDiameter != null || query.maxDiameter != null) {
    where.diameterMm = {
      ...(query.minDiameter != null ? { gte: query.minDiameter } : {}),
      ...(query.maxDiameter != null ? { lte: query.maxDiameter } : {}),
    };
  }
  if (query.q) {
    const term = query.q.trim().toLowerCase();
    where.OR = [
      { searchDocument: { contains: term } },
      { name: { contains: query.q, mode: "insensitive" } },
      { sku: { contains: query.q, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function listProducts(query: ProductListQuery, audience: "public" | "admin") {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
  const where = listWhere(query, audience);

  const [total, rows] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: publicProductInclude,
      orderBy: [{ name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    data: rows.map(toCatalogueProduct),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getProduct(idOrSlug: string, audience: "public" | "admin") {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      ...(audience === "public" ? { status: ProductStatus.ACTIVE, isPubliclyListed: true } : {}),
    },
    include: publicProductInclude,
  });
  if (!product) {
    throw new AppError(404, "Product not found");
  }
  return toCatalogueProduct(product);
}

export async function listFilterOptions() {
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
  return prisma.productImage.create({
    data: {
      productId,
      url: stored.url,
      storageKey: stored.key,
      altText: altText ?? product.name,
      sortOrder: count,
      isPrimary: count === 0,
    },
  });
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

  return prisma.productDatasheet.create({
    data: {
      productId,
      title: title || file.originalname,
      fileUrl: stored.url,
      storageKey: stored.key,
      mimeType: file.mimetype,
      fileSizeBytes: file.buffer.length,
    },
  });
}

export async function listCategories() {
  return prisma.productCategory.findMany({
    select: { id: true, name: true, slug: true, description: true, parentId: true },
    orderBy: { name: "asc" },
  });
}

export async function createCategory(input: { name: string; description?: string; parentId?: string }) {
  const slug = slugify(input.name);
  return prisma.productCategory.create({
    data: {
      name: input.name.trim(),
      slug,
      description: input.description,
      parentId: input.parentId,
    },
  });
}

/** Roles allowed to maintain the catalogue. Technical staff can read admin listings. */
export const catalogueWriteRoles: Role[] = [Role.SUPER_ADMIN, Role.DIRECTOR_MANAGEMENT, Role.SALES_HEAD];
