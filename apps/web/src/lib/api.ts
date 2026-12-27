import type {
  AlertOut,
  CaptureResult,
  Cooperative,
  Dashboard,
  FinalizeResult,
  LabCompareResult,
  LabRegularityResult,
  PieceDetail,
  PiecePublic,
  PieceSummary,
  ProductType,
  LoomType,
  PublicKeyInfo,
  Stats,
  SyntheticPairResult,
  VerifyResponse,
  Weaver,
} from "./types";

const CONFIGURED_API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/$/, "");
/** The API base URL. Falls back to a local API for development only. */
export const API_URL = CONFIGURED_API_URL || "http://localhost:8000";
/** False on a deployment built without NEXT_PUBLIC_API_URL (frontend live, backend not connected yet). */
export const API_CONFIGURED = CONFIGURED_API_URL !== "";
const BASE = `${API_URL}/api/v1`;

function apiMissingHere(): boolean {
  if (API_CONFIGURED || typeof window === "undefined") return false;
  return !["localhost", "127.0.0.1"].includes(window.location.hostname);
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : (detail as { message?: string })?.message ?? `HTTP ${status}`);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, init: RequestInit & { coopKey?: string | null } = {}): Promise<T> {
  if (apiMissingHere()) {
    throw new ApiError(0, "The verification server isn't connected to this site yet. Please check back soon.");
  }
  const { coopKey, headers, ...rest } = init;
  const h = new Headers(headers);
  if (coopKey) h.set("X-Coop-Key", coopKey);
  if (rest.body && !(rest.body instanceof FormData) && !h.has("Content-Type")) h.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...rest, headers: h, cache: "no-store" });
  } catch {
    throw new ApiError(0, "Can't reach the BunkarPrint server. It may be waking up — try again in a few seconds.");
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const detail = (data as { detail?: unknown })?.detail ?? data ?? `HTTP ${res.status}`;
    throw new ApiError(res.status, detail);
  }
  return data as T;
}

function form(entries: Record<string, Blob | string | null | undefined>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    if (v === null || v === undefined || v === "") continue;
    if (v instanceof Blob) fd.append(k, v, (v as File).name ?? `${k}.jpg`);
    else fd.append(k, v);
  }
  return fd;
}

export const api = {
  health: () => request<{ status: string; version: string }>("/health"),
  stats: () => request<Stats>("/stats"),
  publicKey: () => request<PublicKeyInfo>("/public-key"),
  piece: (id: string) => request<PiecePublic>(`/pieces/${encodeURIComponent(id)}`),
  verification: (id: string) => request<VerifyResponse>(`/verifications/${encodeURIComponent(id)}`),
  verify: (image: Blob, pieceId?: string | null, city?: string | null) =>
    request<VerifyResponse>("/verify", { method: "POST", body: form({ image, piece_id: pieceId, city }) }),
  tagPdfUrl: (id: string, layout: "a4" | "label" = "a4") => `${BASE}/tags/${encodeURIComponent(id)}.pdf?layout=${layout}`,

  lab: {
    compare: (a: Blob, b: Blob) =>
      request<LabCompareResult>("/lab/compare", { method: "POST", body: form({ image_a: a, image_b: b }) }),
    regularity: (image: Blob) => request<LabRegularityResult>("/lab/regularity", { method: "POST", body: form({ image }) }),
    synthetic: (kind: "genuine" | "impostor" | "same_design") =>
      request<SyntheticPairResult>(`/lab/synthetic-pair?kind=${kind}`, { method: "POST" }),
  },

  coop: {
    me: (key: string) => request<Cooperative>("/coop/me", { coopKey: key }),
    dashboard: (key: string) => request<Dashboard>("/coop/dashboard", { coopKey: key }),
    pieces: (key: string) => request<PieceSummary[]>("/coop/pieces", { coopKey: key }),
    piece: (key: string, id: string) => request<PieceDetail>(`/coop/pieces/${encodeURIComponent(id)}`, { coopKey: key }),
    weavers: (key: string) => request<Weaver[]>("/weavers", { coopKey: key }),
    createWeaver: (key: string, body: Partial<Weaver> & { display_name: string }) =>
      request<Weaver>("/weavers", { method: "POST", coopKey: key, body: JSON.stringify(body) }),
    createPiece: (
      key: string,
      body: { id?: string; weaver_id: string; title: string; product_type: ProductType; motif?: string; yarn?: string; loom_type?: LoomType; days_on_loom?: number | null },
    ) => request<{ id: string; status: string; tag_pdf_url: string }>("/pieces", { method: "POST", coopKey: key, body: JSON.stringify(body) }),
    uploadCapture: (key: string, id: string, image: Blob) =>
      request<CaptureResult>(`/pieces/${encodeURIComponent(id)}/captures`, { method: "POST", coopKey: key, body: form({ image }) }),
    deleteCapture: (key: string, id: string, captureId: string) =>
      request<void>(`/pieces/${encodeURIComponent(id)}/captures/${captureId}`, { method: "DELETE", coopKey: key }),
    finalize: (key: string, id: string) =>
      request<FinalizeResult>(`/pieces/${encodeURIComponent(id)}/finalize`, { method: "POST", coopKey: key }),
    setStatus: (key: string, id: string, status: "active" | "flagged" | "revoked") =>
      request<{ piece: PiecePublic; summary: PieceSummary }>(`/pieces/${encodeURIComponent(id)}/status`, {
        method: "POST",
        coopKey: key,
        body: JSON.stringify({ status }),
      }),
    resolveAlert: (key: string, alertId: string) => request<AlertOut>(`/alerts/${alertId}/resolve`, { method: "POST", coopKey: key }),
  },
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return "Too many requests — please wait a minute and try again.";
    return err.message;
  }
  return err instanceof Error ? err.message : String(err);
}
