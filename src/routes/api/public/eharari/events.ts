import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Event = z.object({
  event_id: z.string().min(1).max(100),
  application_number: z.string().max(40),
  status: z.enum(["needs_info", "accepted", "rejected"]),
  note: z.string().max(2000).optional(),
}).strict();

// Status updates pushed by eHarari. Signature is checked before anything else.
export const Route = createFileRoute("/api/public/eharari/events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["EHARARI_WEBHOOK_SECRET"];
        if (!secret) return new Response("unavailable", { status: 503 });
        const body = await request.text();
        if (body.length > 10_000) return new Response("too_large", { status: 413 });
        const { verifySignature } = await import("@/lib/eharari.server");
        if (!verifySignature(secret, request.headers.get("x-timestamp"), request.headers.get("x-signature"), body))
          return new Response("unauthorized", { status: 401 });
        let parsed;
        try { parsed = Event.parse(JSON.parse(body)); } catch { return new Response("invalid", { status: 400 }); }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await (supabaseAdmin.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: string; error: unknown }>)(
          "portal_eharari_status", { _event_id: parsed.event_id, _number: parsed.application_number, _status: parsed.status, _note: parsed.note ?? null });
        if (error) return new Response("error", { status: 500 });
        return Response.json({ result: data }, { status: data === "ok" || data === "duplicate" ? 200 : 422 });
      },
    },
  },
});
