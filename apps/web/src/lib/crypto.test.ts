import { getPublicKeyAsync, signAsync, utils } from "@noble/ed25519";
import { describe, expect, it } from "vitest";

import { canonicalJson, verifyCertificate } from "./crypto";

const cert = {
  v: 1,
  piece_id: "BP-7K3Q9X",
  weaver_id: "6f1c2c1e-0000-4000-8000-000000000001",
  cooperative_id: "6f1c2c1e-0000-4000-8000-000000000002",
  product_type: "saree",
  enrolled_at: "2026-12-27T10:00:05Z",
  fp_sha256: "ab".repeat(32),
};

function b64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

describe("canonicalJson", () => {
  it("sorts keys and drops whitespace exactly like the Python signer", () => {
    expect(canonicalJson(cert)).toBe(
      '{"cooperative_id":"6f1c2c1e-0000-4000-8000-000000000002","enrolled_at":"2026-12-27T10:00:05Z","fp_sha256":"' +
        "ab".repeat(32) +
        '","piece_id":"BP-7K3Q9X","product_type":"saree","v":1,"weaver_id":"6f1c2c1e-0000-4000-8000-000000000001"}',
    );
  });
});

describe("verifyCertificate", () => {
  it("accepts a valid signature and rejects any tampering", async () => {
    const priv = utils.randomSecretKey();
    const pub = await getPublicKeyAsync(priv);
    const sig = b64url(await signAsync(new TextEncoder().encode(canonicalJson(cert)), priv));
    expect((await verifyCertificate(cert, sig, pub)).valid).toBe(true);
    expect((await verifyCertificate({ ...cert, piece_id: "BP-0000AA" }, sig, pub)).valid).toBe(false);
    expect((await verifyCertificate({ ...cert, fp_sha256: "cd".repeat(32) }, sig, pub)).valid).toBe(false);
    expect((await verifyCertificate(cert, "AAAA", pub)).valid).toBe(false);
  });
});
