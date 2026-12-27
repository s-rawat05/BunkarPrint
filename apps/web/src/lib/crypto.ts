// Client-side certificate check with @noble/ed25519.
//
// The certificate proves WHO registered the piece (signed by the cooperative's signing service).
// The cloth match proves THIS is that piece. The browser rebuilds the exact signed bytes — canonical
// JSON: keys sorted, no whitespace, UTF-8 — and checks the Ed25519 signature against the public key
// baked into the build (NEXT_PUBLIC_SIGNING_PUBLIC_KEY), so it does not have to trust the API.
import { verifyAsync } from "@noble/ed25519";
import { api } from "./api";

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}

function b64ToBytes(b64: string): Uint8Array {
  const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
  const padded = norm + "=".repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type KeySource = "build" | "api";

let cachedKey: { bytes: Uint8Array; source: KeySource } | null = null;

export async function getPublicKey(): Promise<{ bytes: Uint8Array; source: KeySource }> {
  if (cachedKey) return cachedKey;
  const baked = process.env.NEXT_PUBLIC_SIGNING_PUBLIC_KEY;
  if (baked && !baked.startsWith("replace-me")) {
    cachedKey = { bytes: b64ToBytes(baked), source: "build" };
  } else {
    const info = await api.publicKey();
    cachedKey = { bytes: b64ToBytes(info.public_key_b64), source: "api" };
  }
  return cachedKey;
}

export interface SignatureCheck {
  valid: boolean;
  keySource: KeySource;
  error?: string;
}

export async function verifyCertificate(cert: unknown, signatureB64url: string, publicKey?: Uint8Array): Promise<SignatureCheck> {
  let keySource: KeySource = "build";
  try {
    let key = publicKey;
    if (!key) {
      const k = await getPublicKey();
      key = k.bytes;
      keySource = k.source;
    }
    const message = new TextEncoder().encode(canonicalJson(cert));
    const sig = b64ToBytes(signatureB64url);
    if (sig.length !== 64 || key.length !== 32) return { valid: false, keySource, error: "malformed" };
    return { valid: await verifyAsync(sig, message, key), keySource };
  } catch (e) {
    return { valid: false, keySource, error: e instanceof Error ? e.message : String(e) };
  }
}

export const _test = { b64ToBytes };
