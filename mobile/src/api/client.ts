import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_KEY = "orion.accessToken";
const REFRESH_KEY = "orion.refreshToken";

/**
 * Android emulators reach the host machine at 10.0.2.2.
 * Set EXPO_PUBLIC_API_URL when testing on a physical device.
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000");

export type Role =
  | "SUPER_ADMIN"
  | "DIRECTOR_MANAGEMENT"
  | "SALES_HEAD"
  | "REGIONAL_SALES_MANAGER"
  | "SALES_EXECUTIVE"
  | "TECHNICAL_TEAM"
  | "ACCOUNTS_TEAM"
  | "OPERATIONS_TEAM"
  | "CUSTOMER_DEALER";

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  phone: string | null;
  customerId: string | null;
  customer?: { id: string; companyName: string; type: "CUSTOMER" | "DEALER" } | null;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  segment: string;
  category: { id: string; name: string; slug: string };
  construction: string;
  diameterMm: number;
  grade: string;
  coating: string;
  coreType: string;
  layDirection: string | null;
  breakingLoadKn: number | null;
  tensileStrengthMpa: number | null;
  weightPerMeterKg: number | null;
  finish: string | null;
  standard: string | null;
  description: string;
  unit: string;
  minOrderQty: number | null;
  constructionCode?: string | null;
  specNote?: string | null;
  diameterMinMm?: number | null;
  diameterMaxMm?: number | null;
  specColumns?: { key: string; label: string; unit: string | null; role: string; grade?: string; core?: string }[];
  specRows?: { diameterMm: number; values: Record<string, number> }[];
  features?: { title: string; body: string | null }[];
  applications?: { title: string; body: string | null }[];
  categories?: { id: string; name: string; slug: string }[];
  images: { id: string; url: string; altText: string | null; isPrimary: boolean }[];
  datasheets: { id: string; title: string; fileUrl: string }[];
}

/** The lightweight shape returned by `GET /api/products?view=card`. */
export type ProductCard = Pick<
  Product,
  | "id"
  | "sku"
  | "name"
  | "slug"
  | "segment"
  | "category"
  | "construction"
  | "diameterMm"
  | "constructionCode"
  | "diameterMinMm"
  | "diameterMaxMm"
  | "images"
>;

export interface ProductFilters {
  segments: string[];
  constructions: string[];
  grades: string[];
  coatings: string[];
  coreTypes: string[];
  categories: { id: string; name: string; slug: string }[];
}

async function readToken(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return globalThis.localStorage?.getItem(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function writeToken(key: string, value: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (value) globalThis.localStorage?.setItem(key, value);
    else globalThis.localStorage?.removeItem(key);
    return;
  }
  if (value) await SecureStore.setItemAsync(key, value);
  else await SecureStore.deleteItemAsync(key);
}

export async function saveSession(accessToken: string, refreshToken: string) {
  await writeToken(ACCESS_KEY, accessToken);
  await writeToken(REFRESH_KEY, refreshToken);
}

export async function clearSession() {
  await writeToken(ACCESS_KEY, null);
  await writeToken(REFRESH_KEY, null);
}

export async function getRefreshToken() {
  return readToken(REFRESH_KEY);
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await readToken(REFRESH_KEY);
  if (!refreshToken) return null;
  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  if (!response.ok) {
    await clearSession();
    return null;
  }
  const data = (await response.json()) as { accessToken: string; refreshToken: string };
  await saveSession(data.accessToken, data.refreshToken);
  return data.accessToken;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiUpload<T>(path: string, form: FormData, retry = true): Promise<T> {
  const token = await readToken(ACCESS_KEY);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { method: "POST", headers, body: form });
  } catch {
    throw new ApiError(0, "Network request failed. Check the connection and try again.");
  }

  if (response.status === 401 && retry && token) {
    const next = await refreshAccessToken();
    if (next) return apiUpload<T>(path, form, false);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, requestErrorMessage(response.status, body));
  }
  return body as T;
}

function requestErrorMessage(status: number, body: { error?: string; details?: unknown }) {
  const fallback =
    status === 401
      ? "Session expired. Sign in again."
      : status === 403
        ? "You do not have permission to perform this action"
        : "Request failed";
  const details = Array.isArray(body.details)
    ? body.details
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const path = "path" in item && typeof item.path === "string" ? item.path : "";
          const message = "message" in item && typeof item.message === "string" ? item.message : "";
          if (path === "password" && message.includes("at least 8")) return "Password must be at least 8 characters";
          if (path === "email") return "Enter a valid email address";
          if (path === "phone") return "Phone must be at least 6 characters";
          if (path === "companyName") return "Company name must be at least 2 characters";
          if (path === "firstName") return "First name is required";
          if (path === "lastName") return "Last name is required";
          return message || null;
        })
        .filter((item): item is string => Boolean(item))
    : [];
  if (details.length) return details.join(". ");
  if (typeof body.details === "string") {
    if (body.details.includes("Unique constraint failed") && body.details.includes("phone")) {
      return "An account with this phone number already exists";
    }
    if (body.details.includes("Unique constraint failed") && body.details.includes("email")) {
      return "An account with this email already exists";
    }
  }
  return body.error ?? fallback;
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const token = await readToken(ACCESS_KEY);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, "Network request failed. Check the connection and try again.");
  }

  if (response.status === 401 && retry && token) {
    const next = await refreshAccessToken();
    if (next) return api<T>(path, options, false);
  }

  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, requestErrorMessage(response.status, body));
  }
  return body as T;
}
