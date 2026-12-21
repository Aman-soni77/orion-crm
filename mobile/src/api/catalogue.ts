import { keepPreviousData, QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, Product, ProductCard } from "./client";

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  constructionCount: number;
};

type Page<T> = { data: T[]; pagination: { total: number } };

/** The catalogue changes rarely, so screens reuse cached data for five minutes before refetching. */
const CATALOGUE_STALE = 5 * 60_000;

export const catalogueKeys = {
  categories: ["catalogue", "categories"] as const,
  featured: ["catalogue", "featured"] as const,
  category: (slug: string, query: string) => ["catalogue", "category", slug, query] as const,
  product: (id: string) => ["catalogue", "product", id] as const,
};

export function rangeLabel(product: Pick<Product, "diameterMm" | "diameterMinMm" | "diameterMaxMm">): string {
  if (product.diameterMinMm != null && product.diameterMaxMm != null) {
    return `${product.diameterMinMm}–${product.diameterMaxMm} mm`;
  }
  return `${product.diameterMm} mm`;
}

export function fetchCategories() {
  return api<Category[]>("/api/products/categories").then((rows) => rows.filter((row) => row.constructionCount > 0));
}

export function useCategories() {
  return useQuery({ queryKey: catalogueKeys.categories, queryFn: fetchCategories, staleTime: CATALOGUE_STALE });
}

export function fetchFeatured() {
  return api<Page<ProductCard>>("/api/products?specOnly=true&pageSize=4&view=card");
}

export function useFeaturedProducts() {
  return useQuery({ queryKey: catalogueKeys.featured, queryFn: fetchFeatured, staleTime: CATALOGUE_STALE });
}

function fetchCategoryProducts(slug: string, query: string) {
  const params = new URLSearchParams({ category: slug, specOnly: "true", pageSize: "100", view: "card" });
  if (query) params.set("q", query);
  return api<Page<ProductCard>>(`/api/products?${params.toString()}`).then((page) => page.data);
}

export function useCategoryProducts(slug: string, query: string, enabled = true) {
  return useQuery({
    queryKey: catalogueKeys.category(slug, query),
    queryFn: () => fetchCategoryProducts(slug, query),
    enabled,
    staleTime: CATALOGUE_STALE,
    placeholderData: keepPreviousData,
  });
}

function searchCatalogue(query: string) {
  const params = new URLSearchParams({ q: query, specOnly: "true", pageSize: "60", view: "card" });
  return api<Page<ProductCard>>(`/api/products?${params.toString()}`).then((page) => page.data);
}

export function useCatalogueSearch(query: string) {
  return useQuery({
    queryKey: ["catalogue", "search", query] as const,
    queryFn: () => searchCatalogue(query),
    enabled: query.length > 0,
    staleTime: CATALOGUE_STALE,
    placeholderData: keepPreviousData,
  });
}

export function prefetchCategoryProducts(client: QueryClient, slug: string) {
  return client.prefetchQuery({
    queryKey: catalogueKeys.category(slug, ""),
    queryFn: () => fetchCategoryProducts(slug, ""),
    staleTime: CATALOGUE_STALE,
  });
}

function fetchProduct(id: string) {
  return api<Product>(`/api/products/${id}`);
}

/** A card already on screen is enough to paint the detail header while the full spec sheet loads. */
function findCachedCard(client: QueryClient, id: string): ProductCard | undefined {
  for (const [, data] of client.getQueriesData<ProductCard[] | Page<ProductCard>>({ queryKey: ["catalogue"] })) {
    const rows = Array.isArray(data) ? data : data?.data;
    const match = rows?.find((row) => row.id === id);
    if (match) return match;
  }
  return undefined;
}

export function useProduct(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: catalogueKeys.product(id),
    queryFn: () => fetchProduct(id),
    staleTime: CATALOGUE_STALE,
    placeholderData: () => findCachedCard(client, id) as Product | undefined,
  });
}

export function prefetchProduct(client: QueryClient, id: string) {
  return client.prefetchQuery({ queryKey: catalogueKeys.product(id), queryFn: () => fetchProduct(id), staleTime: CATALOGUE_STALE });
}
