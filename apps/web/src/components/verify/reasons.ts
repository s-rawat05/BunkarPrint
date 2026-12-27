// The API writes its `reasons` in English (services/api/app/services.py, vision/*.py). In Hindi we
// map the known sentences to translations; anything unknown is shown exactly as the server sent it.

type Rule = { re: RegExp; key: string; params?: (m: RegExpMatchArray) => Record<string, string> };

const RULES: Rule[] = [
  { re: /^No BunkarPrint tag found/, key: "noTag" },
  { re: /^Tag corner not visible/, key: "cornerHidden" },
  { re: /^Couldn't line up the tag/, key: "alignFailed" },
  { re: /^Couldn't read the QR code/, key: "qrUnreadable" },
  { re: /^This QR code is not a BunkarPrint tag/, key: "notOurQr" },
  { re: /^No registered piece has the ID (\S+?)\./, key: "unknownId", params: (m) => ({ id: m[1] }) },
  { re: /^The cooperative has revoked/, key: "revoked" },
  {
    re: /^The tag in this photo is (\S+), but you opened the page for (\S+?)\./,
    key: "otherTag",
    params: (m) => ({ qr: m[1], form: m[2] }),
  },
  { re: /^The cloth does not match the registered fingerprint/, key: "mismatch" },
  { re: /^Not enough matching detail/, key: "inconclusive" },
  {
    re: /^Warning: this tag's QR code points to (\S+), not BunkarPrint's official address \(([^)]+)\)/,
    key: "qrDomain",
    params: (m) => ({ host: m[1], official: m[2] }),
  },
  { re: /^Move closer/, key: "moveCloser" },
  { re: /^Hold the phone flat/, key: "holdFlat" },
  { re: /^Photo is blurry/, key: "blurry" },
  { re: /^Too much glare/, key: "glare" },
  { re: /^Too dark/, key: "dark" },
  { re: /^Too little texture/, key: "lowTexture" },
  { re: /^The upload was empty/, key: "empty" },
  { re: /^The photo is larger than (\d+) MB/, key: "tooLarge", params: (m) => ({ mb: m[1] }) },
  { re: /^HEIC photos are not supported/, key: "heic" },
  { re: /^Unsupported file/, key: "badType" },
  { re: /^The photo has too many pixels/, key: "tooManyPixels" },
  { re: /^We couldn't read that image/, key: "decodeFailed" },
];

export function isWarningReason(reason: string): boolean {
  return /^Warning:/i.test(reason);
}

export function matchReason(reason: string): { key: string; params: Record<string, string> } | null {
  for (const r of RULES) {
    const m = reason.match(r.re);
    if (m) return { key: r.key, params: r.params ? r.params(m) : {} };
  }
  return null;
}

/** English: the server's sentence verbatim. Hindi: a translation when the sentence is known. */
export function localizeReason(
  reason: string,
  locale: string,
  t: (key: string, values?: Record<string, string>) => string,
  has: (key: string) => boolean,
): string {
  if (locale === "en") return reason;
  const hit = matchReason(reason);
  if (!hit || !has(hit.key)) return reason;
  return t(hit.key, hit.params);
}
