import { Request, Response } from "express";
import { ProductStatus } from "@prisma/client";
import { z } from "zod";
import * as productService from "../services/product.service";
import { AppError } from "../utils/AppError";

const listQuerySchema = z.object({
  q: z.string().optional(),
  segment: z.string().optional(),
  category: z.string().optional(),
  construction: z.string().optional(),
  grade: z.string().optional(),
  coating: z.string().optional(),
  coreType: z.string().optional(),
  minDiameter: z.coerce.number().optional(),
  maxDiameter: z.coerce.number().optional(),
  specOnly: z.enum(["true", "false"]).optional(),
  status: z.nativeEnum(ProductStatus).optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  view: z.enum(["card", "full"]).optional(),
});

const PUBLIC_CACHE = "public, max-age=60, stale-while-revalidate=300";

const productWriteSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  segment: z.string().min(1),
  categoryId: z.string().min(1),
  construction: z.string().min(1),
  diameterMm: z.number().positive(),
  grade: z.string().min(1),
  coating: z.string().min(1),
  coreType: z.string().min(1),
  layDirection: z.string().nullable().optional(),
  breakingLoadKn: z.number().positive(),
  tensileStrengthMpa: z.number().int().positive().nullable().optional(),
  weightPerMeterKg: z.number().positive().nullable().optional(),
  finish: z.string().nullable().optional(),
  standard: z.string().nullable().optional(),
  description: z.string().min(1),
  status: z.nativeEnum(ProductStatus).optional(),
  unit: z.string().optional(),
  internalListPrice: z.number().nonnegative().nullable().optional(),
  currency: z.string().length(3).optional(),
  minOrderQty: z.number().positive().nullable().optional(),
  isPubliclyListed: z.boolean().optional(),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        altText: z.string().optional(),
        sortOrder: z.number().int().optional(),
        isPrimary: z.boolean().optional(),
      }),
    )
    .optional(),
  datasheets: z
    .array(
      z.object({
        title: z.string().min(1),
        fileUrl: z.string().url(),
        mimeType: z.string().optional(),
      }),
    )
    .optional(),
});

const productUpdateSchema = productWriteSchema.partial();

const categorySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  parentId: z.string().optional(),
});

function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

function mediaBase(req: Request): string {
  return `${req.protocol}://${req.get("host")}`;
}

function catalogueQuery(req: Request) {
  const query = listQuerySchema.parse(req.query);
  return { ...query, specOnly: query.specOnly === "true" };
}

export async function listPublic(req: Request, res: Response) {
  const result = await productService.listProducts(catalogueQuery(req), "public");
  const base = mediaBase(req);
  const data = result.data.map((product: Parameters<typeof productService.rewriteMediaUrls>[0]) =>
    productService.rewriteMediaUrls(product, base),
  );
  res.set("Cache-Control", PUBLIC_CACHE).json({ ...result, data });
}

export async function getPublic(req: Request, res: Response) {
  const product = await productService.getProduct(param(req, "id"), "public");
  res.set("Cache-Control", PUBLIC_CACHE).json(productService.rewriteMediaUrls(product, mediaBase(req)));
}

export async function filters(_req: Request, res: Response) {
  res.set("Cache-Control", PUBLIC_CACHE).json(await productService.listFilterOptions());
}

export async function categories(_req: Request, res: Response) {
  res.set("Cache-Control", PUBLIC_CACHE).json(await productService.listCategories());
}

export async function listAdmin(req: Request, res: Response) {
  res.json(await productService.listProducts(catalogueQuery(req), "admin"));
}

export async function getAdmin(req: Request, res: Response) {
  res.json(await productService.getProduct(param(req, "id"), "admin"));
}

export async function create(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  const body = productWriteSchema.parse(req.body);
  const product = await productService.createProduct(body, req.user.id);
  res.status(201).json(product);
}

export async function update(req: Request, res: Response) {
  const body = productUpdateSchema.parse(req.body);
  res.json(await productService.updateProduct(param(req, "id"), body));
}

export async function remove(req: Request, res: Response) {
  res.json(await productService.archiveProduct(param(req, "id")));
}

export async function uploadImage(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  if (!req.file) throw new AppError(400, "Image file is required");
  const image = await productService.addProductImage(param(req, "id"), req.file, req.user.id, req.body?.altText);
  res.status(201).json(image);
}

export async function uploadDatasheet(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  if (!req.file) throw new AppError(400, "Datasheet file is required");
  const sheet = await productService.addProductDatasheet(param(req, "id"), req.file, req.user.id, req.body?.title);
  res.status(201).json(sheet);
}

export async function createCategory(req: Request, res: Response) {
  const body = categorySchema.parse(req.body);
  res.status(201).json(await productService.createCategory(body));
}
