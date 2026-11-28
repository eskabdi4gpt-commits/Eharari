// Server-only helpers for the resident portal. Never import from browser code.
import { getCookie, setCookie, deleteCookie, getRequestIP, getRequest } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const SESSION_COOKIE = "rp_session";
const KNOWN = ["session_expired", "not_found", "invalid_input", "invalid_state", "limit_reached", "invalid_code"];

export class PortalError extends Error {}

/**
 * Address used for rate-limit buckets. `cf-connecting-ip` is written by the edge and cannot be
 * forged by the caller; the first `X-Forwarded-For` entry can be, so it is only a fallback.
 */
export function clientIp(): string {
  try {
    const edge = getRequest().headers.get("cf-connecting-ip");
    if (edge && /^[0-9a-fA-F:.]{1,45}$/.test(edge)) return edge;
    return getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch { return "unknown"; }
}

export function readToken(): string {
  return getCookie(SESSION_COOKIE) ?? "";
}

export function writeToken(token: string) {
  setCookie(SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 60 * 60 * 2 });
}

export function clearToken() {
  deleteCookie(SESSION_COOKIE, { path: "/" });
}

/** Calls a locked-down database function; maps any failure to a generic code. */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabaseAdmin.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: T; error: { message: string } | null }>)(fn, args);
  if (error) {
    const code = KNOWN.find((k) => error.message.includes(k)) ?? "error";
    if (code === "error") console.error("portal rpc failed", fn, crypto.randomUUID());
    if (code === "session_expired") clearToken();
    throw new PortalError(code);
  }
  return data;
}

type SendResult = { provider: string; result: string; messageId?: string };

async function withTimeout(url: string, init: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); } finally { clearTimeout(t); }
}

async function sendSmsEthiopia(msisdn: string, text: string): Promise<SendResult> {
  const key = process.env["SMSETHIOPIA_API_KEY"];
  if (!key) return { provider: "smsethiopia", result: "not_configured" };
  try {
    const res = await withTimeout("https://smsethiopia.com/api/v2/sms/send", {
      method: "POST", headers: { KEY: key, "content-type": "application/json" },
      body: JSON.stringify({ msisdn, text }),
    });
    const body = (await res.json().catch(() => ({}))) as { sent?: boolean; id?: string; error_message?: string };
    if (res.ok && body.sent) return { provider: "smsethiopia", result: "sent", ...(body.id ? { messageId: body.id } : {}) };
    const code = /(\d{5})\s*$/.exec(body.error_message ?? "")?.[1] ?? String(res.status);
    return { provider: "smsethiopia", result: `fail_${code}` };
  } catch { return { provider: "smsethiopia", result: "fail_network" }; }
}

async function sendAfroMessage(msisdn: string, text: string): Promise<SendResult> {
  const token = process.env["AFROMESSAGE_TOKEN"];
  const from = process.env["AFROMESSAGE_IDENTIFIER_ID"];
  const sender = process.env["AFROMESSAGE_SENDER"];
  if (!token || !from || !sender) return { provider: "afromessage", result: "not_configured" };
  try {
    const res = await withTimeout("https://api.afromessage.com/api/send", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ from, sender, to: `+${msisdn}`, message: text }),
    });
    const body = (await res.json().catch(() => ({}))) as { acknowledge?: string; response?: { message_id?: string } };
    if (body.acknowledge === "success") return { provider: "afromessage", result: "sent", ...(body.response?.message_id ? { messageId: body.response.message_id } : {}) };
    return { provider: "afromessage", result: `fail_${res.status}` };
  } catch { return { provider: "afromessage", result: "fail_network" }; }
}

/** Primary SMSEthiopia, fallback AfroMessage only when the primary fails. Never logs the code or number. */
export async function sendSms(msisdn: string, code: string): Promise<SendResult> {
  const text = `${code} is your Resident Portal code. It expires in 5 minutes. Do not share it.`;
  // Super-admin switches; if the settings cannot be read, both providers stay available.
  const on = await rpc<Record<string, boolean>>("portal_sms_settings", {}).catch(() => ({} as Record<string, boolean>));
  const primaryOn = on["sms_smsethiopia_enabled"] !== false;
  const fallbackOn = on["sms_afromessage_enabled"] !== false;
  const first: SendResult = primaryOn ? await sendSmsEthiopia(msisdn, text) : { provider: "smsethiopia", result: "disabled" };
  if (first.result === "sent" || !fallbackOn) return first;
  const second = await sendAfroMessage(msisdn, text);
  return second.result === "not_configured" ? first : second;
}
