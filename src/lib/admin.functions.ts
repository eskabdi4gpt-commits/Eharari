import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminOverview = {
  settings: { sms_smsethiopia_enabled?: boolean; sms_afromessage_enabled?: boolean };
  woredas: { id: string; code: string; name_en: string; enabled: boolean }[];
  services: { id: string; name_en: string; category: string; fee_etb: number; woreda_code: string; active: boolean }[];
  outbox: { waiting: number; sent: number };
  recent: { action: string; target: string; new_value: boolean; created_at: string }[];
  eharari_mode: "demo" | "live";
  sms_keys: { smsethiopia: boolean; afromessage: boolean };
};
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

// The database re-checks the super_admin role on every call; errors leave only as generic codes.
async function adminRpc<T>(fn: string, args: Record<string, unknown>): Promise<Result<T>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: T; error: { message: string } | null }>)(fn, args);
  if (error) {
    const code = ["not_found", "invalid_input"].find((k) => error.message.includes(k)) ?? "error";
    if (code === "error") console.error("admin rpc failed", fn);
    return { ok: false, error: code === "not_found" ? "forbidden" : code };
  }
  return { ok: true, data };
}

export const adminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const r = await adminRpc<Omit<AdminOverview, "eharari_mode" | "sms_keys">>("admin_overview", { _actor: context.userId });
    if (!r.ok) return r;
    const { eharariMode } = await import("./eharari.server");
    const env = process.env;
    return { ok: true as const, data: { ...r.data, eharari_mode: eharariMode(),
      sms_keys: { smsethiopia: !!env["SMSETHIOPIA_API_KEY"], afromessage: !!(env["AFROMESSAGE_TOKEN"] && env["AFROMESSAGE_IDENTIFIER_ID"] && env["AFROMESSAGE_SENDER"]) } } satisfies AdminOverview };
  });

export const adminToggle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    kind: z.enum(["setting", "woreda", "service"]),
    target: z.string().max(40),
    value: z.boolean(),
  }))
  .handler(async ({ context, data }) =>
    adminRpc<null>("admin_toggle", { _actor: context.userId, _kind: data.kind, _target: data.target, _value: data.value }));
