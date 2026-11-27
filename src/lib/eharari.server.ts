// Server-only eHarari adapter. The portal and eHarari stay separate systems; they meet only here.
// Demo mode (no EHARARI_BASE_URL) keeps using the portal's local register.
import { createHmac, timingSafeEqual } from "node:crypto";

export function eharariMode(): "demo" | "live" {
  return process.env["EHARARI_BASE_URL"] ? "live" : "demo";
}

/** HMAC-SHA256 over `${timestamp}.${body}`, hex. */
export function sign(secret: string, timestamp: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** Verifies a signed request: valid hex signature and timestamp within 5 minutes. */
export function verifySignature(secret: string, timestamp: string | null, signature: string | null, body: string, now = Date.now()): boolean {
  if (!timestamp || !signature || !/^\d{10}$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const a = Buffer.from(sign(secret, timestamp, body), "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sends one submitted application to eHarari. Returns eHarari's result code, never its text. */
export async function pushApplication(app: Record<string, unknown>): Promise<"sent" | "demo" | `fail_${string}`> {
  const base = process.env["EHARARI_BASE_URL"];
  const secret = process.env["EHARARI_CLIENT_SECRET"];
  const clientId = process.env["EHARARI_CLIENT_ID"];
  if (!base) return "demo";
  if (!secret || !clientId) return "fail_not_configured";
  const body = JSON.stringify(app);
  const ts = String(Math.floor(Date.now() / 1000));
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${base}/portal/applications`, {
      method: "POST", redirect: "manual", signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-client-id": clientId, "x-timestamp": ts,
        "x-signature": sign(secret, ts, body), "x-request-id": crypto.randomUUID() },
      body,
    });
    return res.ok ? "sent" : `fail_${res.status}`;
  } catch { return "fail_network"; } finally { clearTimeout(t); }
}
