// The /verify page already holds the full response when it navigates to /result/[id]; keep it in
// memory so the result renders instantly. A reload (or a shared link) fetches it from the API.
import type { VerifyResponse } from "@/lib/types";

const cache = new Map<string, VerifyResponse>();

export function rememberResult(res: VerifyResponse): void {
  cache.set(res.verification_id, res);
  // keep this tiny: only the last few results of this tab
  if (cache.size > 5) cache.delete(cache.keys().next().value as string);
}

export function cachedResult(id: string): VerifyResponse | null {
  return cache.get(id) ?? null;
}
