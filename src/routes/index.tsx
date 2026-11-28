import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { otpStart, otpVerify } from "@/lib/portal.functions";
import { ERROR_TEXT, PortalShell } from "@/components/portal/shell";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/woreda_logo.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — Resident Portal" },
      { name: "description", content: "Sign in with your resident number and a code sent by SMS." },
      { property: "og:title", content: "Sign in — Resident Portal" },
      { property: "og:description", content: "Sign in with your resident number and a code sent by SMS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignIn,
});

const inputCls =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function SignIn() {
  const [step, setStep] = useState<1 | 2>(1);
  const [residentNumber, setResidentNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(60);
  const [challengeId, setChallengeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function send() {
    setBusy(true); setError("");
    const r = await otpStart({ data: { residentNumber, phoneDigits: phone } });
    setBusy(false);
    if (r.ok) { setChallengeId(r.data.challengeId); setStep(2); setWait(60); setCode(""); }
    else setError(ERROR_TEXT["error"]!);
  }
  async function verify() {
    setBusy(true); setError("");
    const r = await otpVerify({ data: { challengeId, code } });
    setBusy(false);
    if (r.ok) navigate({ to: "/home" });
    else setError(ERROR_TEXT["invalid_code"]!);
  }

  useEffect(() => {
    if (step !== 2 || wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [step, wait]);

  const canSend = /^[0-9]{12}$/.test(residentNumber) && /^9[0-9]{8}$/.test(phone) && consent && !busy;

  return (
    <PortalShell>
      <div className="mx-auto max-w-md">
        <img src={logo.url} alt="Woreda emblem" className="mx-auto mb-4 size-24 object-contain" />
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          {step === 1 ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSend) void send();
              }}
            >
              <div>
                <h1 className="text-lg font-bold text-foreground">Sign in</h1>
                <p className="mt-1 text-muted-foreground">Use your resident number and registered phone.</p>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-foreground">Resident number</span>
                <input className={inputCls} value={residentNumber} maxLength={12} autoComplete="off" inputMode="numeric"
                  placeholder="e.g. 041126000001" onChange={(e) => setResidentNumber(e.target.value.replace(/\D/g, ""))} />
                <span className="text-xs text-muted-foreground">12 digits, as printed on your resident ID.</span>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-foreground">Phone number</span>
                <div className="flex">
                  <span className="flex h-11 items-center rounded-l-lg border border-r-0 border-input bg-muted px-3 text-secondary-foreground">+251</span>
                  <input className={`${inputCls} rounded-l-none`} inputMode="numeric" maxLength={9} placeholder="9XXXXXXXX"
                    value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} />
                </div>
              </label>
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-1 size-4 accent-primary" checked={consent}
                  onChange={(e) => setConsent(e.target.checked)} />
                <span className="text-secondary-foreground">
                  I agree to the <a href="#privacy" className="text-link underline">privacy notice</a>.
                </span>
              </label>
              <Button type="submit" size="lg" disabled={!canSend}>{busy ? "Sending…" : "Send code"}</Button>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </form>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (code.length === 6 && !busy) void verify(); }}>
              <div className="flex items-start gap-3 rounded-lg bg-primary-soft p-3 text-primary-soft-foreground">
                <MessageSquare className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>If these details match our records, a code was sent by SMS.</p>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-foreground">6-digit code</span>
                <input className={`${inputCls} text-center text-lg tracking-[0.5em] tabular-nums`} inputMode="numeric"
                  autoComplete="one-time-code" maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              </label>
              <Button type="submit" size="lg" disabled={code.length !== 6 || busy}>Verify</Button>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="button" variant="ghost" disabled={wait > 0} onClick={() => void send()}>
                {wait > 0 ? `Send again in ${wait}s` : "Send again"}
              </Button>
              <p className="text-xs text-muted-foreground">No code after two minutes? Visit your woreda office.</p>
            </form>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
