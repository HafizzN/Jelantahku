import crypto from "crypto";
import fs from "fs";
import path from "path";

const KEY_VERSIONS: Record<number, string> = {
  1: process.env.VOUCHER_SIGNING_KEY_V1 || "jelantahku-pilot-padang-secret-key-v1-2026",
  2: process.env.VOUCHER_SIGNING_KEY_V2 || "jelantahku-pilot-padang-secret-key-v2-2026",
};

export const CURRENT_KEY_VERSION = 1;

/**
 * Generates a raw random voucher secret and its SHA-256 hash stored in `voucher.token_hash`.
 * Never log the raw token or QR payload.
 */
export function generateVoucherToken(voucherId: string, keyVersion = CURRENT_KEY_VERSION): {
  qrToken: string;
  tokenHash: string;
  keyVersion: number;
} {
  const key = KEY_VERSIONS[keyVersion];
  if (!key) throw new Error(`Unknown key version: ${keyVersion}`);
  const payload = `v${keyVersion}.${voucherId}`;
  const signature = crypto.createHmac("sha256", key).update(payload).digest("base64url");
  const qrToken = `${payload}.${signature}`;
  const tokenHash = hashVoucherToken(qrToken);
  return { qrToken, tokenHash, keyVersion };
}

/**
 * Reconstructs the deterministic signed QR token for an active voucher owned by the authenticated donor,
 * as specified in PRD: "QR dapat ditampilkan kembali melalui token bertanda tangan dari ID voucher acak dan kunci server berversi."
 */
export function reconstructVoucherQrToken(voucherId: string, keyVersion: number): string {
  const { qrToken } = generateVoucherToken(voucherId, keyVersion);
  return qrToken;
}

export function hashVoucherToken(qrToken: string): string {
  return crypto.createHash("sha256").update(qrToken.trim()).digest("hex");
}

export function verifySignedVoucherToken(qrToken: string): {
  valid: boolean;
  voucherId?: string;
  keyVersion?: number;
  tokenHash?: string;
} {
  const trimmed = qrToken.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || !parts[0].startsWith("v")) {
    return { valid: false };
  }
  const keyVersion = Number(parts[0].slice(1));
  const voucherId = parts[1];
  const providedSig = parts[2];
  const key = KEY_VERSIONS[keyVersion];
  if (!key || !voucherId || !providedSig) {
    return { valid: false };
  }
  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(`v${keyVersion}.${voucherId}`)
    .digest("base64url");
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  return {
    valid: true,
    voucherId,
    keyVersion,
    tokenHash: hashVoucherToken(trimmed),
  };
}

export { maskDestination } from "./format";

/**
 * Simple in-memory rate limiter for login attempts and voucher validation.
 */
const rateBuckets = new Map<string, { count: number; windowStart: number }>();

export function checkRateLimit(
  bucketKey: string,
  maxAttempts = 10,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now - entry.windowStart > windowMs) {
    rateBuckets.set(bucketKey, { count: 1, windowStart: now });
    return { allowed: true, remaining: maxAttempts - 1 };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxAttempts - entry.count };
}

/**
 * Private object storage helper for facility receipts evidence.
 * Saves evidence metadata/content in `.data/private-storage` and returns `evidence_key`.
 */
export function storePrivateEvidence(
  shipmentId: string,
  fileName: string,
  content: string | Buffer
): string {
  const dir = path.join(process.cwd(), ".data", "private-storage");
  fs.mkdirSync(dir, { recursive: true });
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `receipt_${shipmentId}_${Date.now()}_${safeName}`;
  fs.writeFileSync(path.join(dir, key), content);
  return key;
}
