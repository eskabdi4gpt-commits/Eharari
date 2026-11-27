import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type PortalMe = {
  name_en: string; name_am: string | null; woreda: string; kebele: string | null;
  phone_masked: string; id_card_status: string | null; id_card_expiry: string | null;
};
export type PortalApplication = {
  id: string; number: string | null; kind: "service" | "id_card" | "civil";
  service_type_id: string | null; service_name: string | null; service_category: "letter" | "complaint" | null;
  id_card_request: string | null; civil_event_type: string | null; payload: Record<string, string>;
  status: string; public_status: string; staff_note: string | null;
  created_at: string; submitted_at: string | null; updated_at: string;
};
export type PortalCatalog = {
  services: { id: string; name_en: string; name_am: string | null; category: "letter" | "complaint"; fee_etb: number; required_documents: string[] }[];
  civil_event_types: string[];
  id_card_options: string[];
};

// Every result is { ok, data } or { ok: false, error: <generic code> }: no provider or database text reaches the browser.
type Result<T> = { ok: true; data: T } | { ok: false; error: string };
async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn() }; }
  catch (e) {
    const { PortalError } = await import("./portal.server");
    return { ok: false, error: e instanceof PortalError ? e.message : "error" };
  }
}

const minDelay = (start: number, ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms - (Date.now() - start))));

export const otpStart = createServerFn({ method: "POST" })
  .inputValidator(z.object({ residentNumber: z.string().trim().min(1).max(40), phoneDigits: z.string().regex(/^9\d{8}$/) }))
  .handler(async ({ data }) => {
    const start = Date.now();
    const s = await import("./portal.server");
    const res = await guard(async () => {
      const out = await s.rpc<{ challenge_id: string; msisdn: string | null; code: string | null }>("portal_otp_issue", {
        _resident_number: data.residentNumber, _phone_digits: data.phoneDigits, _ip: s.clientIp(),
      });
      if (out.msisdn && out.code) {
        const sent = await s.sendSms(out.msisdn, out.code);
        await s.rpc("portal_otp_mark", { _challenge_id: out.challenge_id, _provider: sent.provider, _message_id: sent.messageId ?? null, _result: sent.result });
      }
      return { challengeId: out.challenge_id };
    });
    await minDelay(start, 1200); // same timing floor whether or not details matched
    return res;
  });

export const otpVerify = createServerFn({ method: "POST" })
  .inputValidator(z.object({ challengeId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }))
  .handler(async ({ data }) => {
    const s = await import("./portal.server");
    return guard(async () => {
      const out = await s.rpc<{ session_token: string }>("portal_otp_verify", { _challenge_id: data.challengeId, _code: data.code, _ip: s.clientIp() });
      s.writeToken(out.session_token);
      return true;
    });
  });

export const portalLogout = createServerFn({ method: "POST" }).handler(async () => {
  const s = await import("./portal.server");
  try { await s.rpc("portal_logout", { _token: s.readToken() }); } catch { /* never errors */ }
  s.clearToken();
  return { ok: true as const };
});

export const portalMe = createServerFn({ method: "POST" }).handler(async () => {
  const s = await import("./portal.server");
  return guard(() => s.rpc<PortalMe>("portal_me", { _token: s.readToken() }));
});

export const portalCatalog = createServerFn({ method: "POST" }).handler(async () => {
  const s = await import("./portal.server");
  return guard(() => s.rpc<PortalCatalog>("portal_catalog", { _token: s.readToken() }));
});

export const portalApplications = createServerFn({ method: "POST" }).handler(async () => {
  const s = await import("./portal.server");
  return guard(() => s.rpc<PortalApplication[]>("portal_applications", { _token: s.readToken() }));
});

export const portalApplicationGet = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const s = await import("./portal.server");
    return guard(() => s.rpc<PortalApplication>("portal_application_get", { _token: s.readToken(), _id: data.id }));
  });

const payloadSchema = z.record(z.string(), z.string().max(2000)).refine((p) => Object.keys(p).length <= 6);

export const portalApplicationSave = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    id: z.string().uuid().nullable(),
    kind: z.enum(["service", "id_card", "civil"]),
    choice: z.string().max(40),
    payload: payloadSchema,
  }))
  .handler(async ({ data }) => {
    const s = await import("./portal.server");
    return guard(() => s.rpc<PortalApplication>("portal_application_save", {
      _token: s.readToken(), _id: data.id, _kind: data.kind, _choice: data.choice, _payload: data.payload,
    }));
  });

export const portalApplicationSubmit = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const s = await import("./portal.server");
    return guard(async () => {
      const app = await s.rpc<PortalApplication>("portal_application_submit", { _token: s.readToken(), _id: data.id });
      await s.rpc("portal_outbox_enqueue", { _id: app.id }); // queued for eHarari; sent by the outbox worker
      return app;
    });
  });

export const portalApplicationWithdraw = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const s = await import("./portal.server");
    return guard(() => s.rpc<PortalApplication>("portal_application_withdraw", { _token: s.readToken(), _id: data.id }));
  });
