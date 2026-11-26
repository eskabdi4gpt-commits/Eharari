import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// Baseline isolation on every response: no MIME sniffing, no referrer leakage to third parties,
// and no device sensors for embedded frames. Framing policy (X-Frame-Options / CSP frame-ancestors)
// is deliberately NOT set here: the editor preview embeds this app, and SameSite=Strict on the
// session cookie already stops a cross-site frame from acting as a signed-in resident.
const SECURITY_HEADERS: Array<[string, string]> = [
  ["x-content-type-options", "nosniff"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["cross-origin-opener-policy", "same-origin"],
  ["permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()"],
];

// The SSR pipeline hands middleware either a Response or a wrapper that carries one, so both
// shapes are handled; headers are set on whichever Response is actually sent.
function responseToHarden(res: unknown): Response | null {
  if (res instanceof Response) return res;
  if (res && typeof res === "object" && "response" in res) {
    const inner = (res as { response: unknown }).response;
    if (inner instanceof Response) return inner;
  }
  return null;
}

const securityHeadersMiddleware = createMiddleware().server(async ({ next }) => {
  const res = await next();
  const target = responseToHarden(res);
  if (!target) return res;
  try {
    for (const [name, value] of SECURITY_HEADERS) target.headers.set(name, value);
  } catch {
    // An immutable header set means the platform already owns this response; leave it as-is.
  }
  return res;
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [securityHeadersMiddleware, errorMiddleware, csrfMiddleware],
}));
