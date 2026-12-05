import { getToken } from "@clerk/nextjs";
import type {
  Action,
  ActivityInput,
  Activity,
  Benchmark,
  BenchmarkRow,
  BrowserBuilding,
  Business,
  BusinessCreate,
  BusinessType,
  FactorRow,
  Footprint,
  ImportResult,
  Mode,
  Projection,
} from "./contracts";
import { mockApi } from "./mock";

export const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") ?? "";
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
export const clerkEnabled = !!clerkKey;
export const clerkDevelopment = clerkKey?.startsWith("pk_test_") ?? false;
export const usingMock = !clerkEnabled && !API_URL;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}, getSessionToken = getToken): Promise<T> {
  if (!API_URL) {
    throw new ApiError("Account storage is unavailable. Contact Ac0rn support if this persists.", 503);
  }
  const headers = new Headers(init.headers);
  if (clerkEnabled && path.startsWith("/api/businesses")) {
    const token = await getSessionToken().catch(() => null);
    if (!token) throw new ApiError("Please sign in again.", 401);
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(API_URL + path, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError(`Can't reach the ac0rn API at ${API_URL}. Check that it is running.`, 0);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = body?.detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg?: string; message?: string }) => d.msg ?? d.message).join("; ")
          : res.status === 401
            ? "Please sign in again."
            : res.status === 404
              ? "Not found."
              : `The API answered ${res.status}.`;
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

const json = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });
const b = (id: string) => `/api/businesses/${encodeURIComponent(id)}`;

// `fullYear` scales part-year hydro and gas bills up to twelve months (docs/CONTRACTS.md, `full_year`).
const period = (year?: number, fullYear?: boolean) => {
  const q = new URLSearchParams();
  if (year) q.set("year", String(year));
  if (fullYear) q.set("full_year", "true");
  return q.size ? `?${q}` : "";
};

const httpApi = {
  health: () => request<{ ok: boolean; demo: boolean }>("/health"),
  detect: (floor_area_m2: number, business_type: BusinessType) =>
    request<{ mode: Mode }>(`/api/detect?${new URLSearchParams({ floor_area_m2: String(floor_area_m2), business_type })}`),
  factors: () => request<FactorRow[]>("/api/factors"),
  benchmarks: () => request<BenchmarkRow[]>("/api/benchmarks"),
  businesses: () => request<Business[]>("/api/businesses"),
  createBusiness: (body: BusinessCreate) => request<Business>("/api/businesses", json(body)),
  business: (id: string) => request<Business>(b(id)),
  /** Removes the building and every bill entered for it. There is no undo. */
  deleteBusiness: (id: string) => request<{ deleted: boolean }>(b(id), { method: "DELETE" }),
  addActivities: (id: string, rows: ActivityInput[]) => request<ImportResult>(`${b(id)}/activities`, json(rows)),
  uploadCsv: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportResult>(`${b(id)}/activities/csv`, { method: "POST", body: form });
  },
  activities: (id: string) => request<Activity[]>(`${b(id)}/activities`),
  footprint: (id: string, year: number, fullYear?: boolean) => request<Footprint>(`${b(id)}/footprint${period(year, fullYear)}`),
  actions: (id: string, year?: number, fullYear?: boolean) => request<Action[]>(`${b(id)}/actions${period(year, fullYear)}`),
  benchmark: (id: string, year?: number, fullYear?: boolean) => request<Benchmark>(`${b(id)}/benchmark${period(year, fullYear)}`),
  projection: (id: string, year?: number, fullYear?: boolean) => request<Projection>(`${b(id)}/projection${period(year, fullYear)}`),
};

export type Api = typeof httpApi;
export const api: Api = usingMock ? mockApi : httpApi;

export function recoverBrowserBuilding({ id, business, activities }: BrowserBuilding, getSessionToken: () => Promise<string | null>) {
  return request<Business>(`/api/businesses/import/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ business, activities }),
  }, getSessionToken);
}
