import type { Brief, SiteRecord, SiteSpec } from "@island-sites/core/spec";
import { getIdToken } from "./auth";

/** Call the backend with the user's ID token. Unwraps { success, data | error }. */
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getIdToken();
  if (!token) throw new Error("Session expired. Sign in again.");
  const res = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    ...init,
    headers: { "content-type": "application/json", authorization: token },
  });
  const json = (await res.json()) as { success: boolean; data?: T; error?: string };
  if (!json.success) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json.data as T;
}

export const api = {
  list: () => call<SiteRecord[]>("/sites"),
  get: (id: string) => call<SiteRecord>(`/sites/${id}`),
  create: (brief: Brief) => call<SiteRecord>("/sites", { method: "POST", body: JSON.stringify(brief) }),
  save: (id: string, spec: SiteSpec) => call<SiteRecord>(`/sites/${id}`, { method: "PUT", body: JSON.stringify(spec) }),
  publish: (id: string) => call<SiteRecord>(`/sites/${id}/publish`, { method: "POST" }),
};

/** Where a published site lives. Path-based until a wildcard domain is attached. */
export function liveUrl(slug: string, locale: "en" | "nl" = "en"): string {
  return `https://${import.meta.env.VITE_CDN_DOMAIN}/${slug}/${locale === "en" ? "" : "nl/"}`;
}
