import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { LogOut, MessageSquare, Link2, MapPin, ListChecks, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/portal/shell";
import { adminOverview, adminToggle } from "@/lib/admin.functions";
import logo from "@/assets/woreda_logo.png.asset.json";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({ meta: [{ title: "Settings — Resident Portal" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

const inputCls = "h-11 w-full rounded-lg border border-input bg-card px-3 text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    void supabase.auth.getSession().then(({ data: d }) => setSession(d.session));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-header-border bg-header text-header-foreground">
        <div className="mx-auto flex max-w-screen-lg items-center gap-2 px-4 py-3">
          <img src={logo.url} alt="" className="size-8 rounded-full bg-card object-contain" />
          <span className="text-base font-bold">Portal settings</span>
          {session && (
            <Button variant="ghost" size="sm" className="ml-auto text-header-foreground hover:bg-header-sub hover:text-header-foreground"
              onClick={() => void supabase.auth.signOut()}>
              <LogOut aria-hidden /> Sign out
            </Button>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-lg flex-1 px-4 py-6">
        {session === undefined ? <div className="h-40 animate-pulse rounded-xl bg-muted" />
          : session ? <Settings userId={session.user.id} /> : <StaffSignIn />}
      </main>
    </div>
  );
}

function StaffSignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true); setMsg(null);
    const { error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/admin` } });
    setBusy(false);
    if (error) setMsg(mode === "in" ? "Email or password is not correct." : "Could not create the account. Use a password of at least 8 characters.");
    else if (mode === "up") setMsg("Check your email to confirm the account, then sign in. Access is given by a super-admin.");
  }
  return (
    <Card className="mx-auto max-w-md">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void submit(); }}>
        <div>
          <h1 className="text-lg font-bold text-foreground">{mode === "in" ? "Staff sign in" : "Create staff account"}</h1>
          <p className="mt-1 text-muted-foreground">For portal super-admins only.</p>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-foreground">Email</span>
          <input className={inputCls} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-foreground">Password</span>
          <input className={inputCls} type="password" minLength={8} required autoComplete={mode === "in" ? "current-password" : "new-password"}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <Button type="submit" size="lg" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</Button>
        {msg && <p role="alert" className="text-sm text-secondary-foreground">{msg}</p>}
        <button type="button" className="text-sm text-link underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
          {mode === "in" ? "No account yet? Create one" : "Already have an account? Sign in"}
        </button>
      </form>
    </Card>
  );
}

function Row({ title, detail, checked, onChange, disabled }: { title: string; detail?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{title}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
      <Switch className="shrink-0" checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={title} />
    </li>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof MapPin; children: string }) {
  return <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-foreground"><Icon className="size-4 text-primary-hover" aria-hidden />{children}</h2>;
}

function Settings({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const load = useServerFn(adminOverview);
  const toggle = useServerFn(adminToggle);
  const q = useQuery({ queryKey: ["admin", userId], queryFn: () => load(), retry: false });
  const m = useMutation({
    mutationFn: (v: { kind: "setting" | "woreda" | "service"; target: string; value: boolean }) => toggle({ data: v }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", userId] }),
  });

  if (q.isPending) return <div className="h-40 animate-pulse rounded-xl bg-muted" />;
  if (q.isError || !q.data.ok) {
    const forbidden = q.data && !q.data.ok && q.data.error === "forbidden";
    return <Card className="mx-auto max-w-md"><p className="text-foreground">{forbidden ? "This account does not have super-admin access." : "Settings could not be loaded. Try again."}</p></Card>;
  }
  const d = q.data.data;
  const set = (kind: "setting" | "woreda" | "service", target: string) => (value: boolean) => m.mutate({ kind, target, value });

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <SectionTitle icon={MessageSquare}>SMS providers</SectionTitle>
        <ul className="divide-y divide-border">
          <Row title="SMSEthiopia (main)" detail={d.sms_keys.smsethiopia ? "Key added" : "Key missing"}
            checked={d.settings.sms_smsethiopia_enabled !== false} onChange={set("setting", "sms_smsethiopia_enabled")} disabled={m.isPending} />
          <Row title="AfroMessage (backup)" detail={d.sms_keys.afromessage ? "Keys added" : "Keys missing — backup will not send"}
            checked={d.settings.sms_afromessage_enabled !== false} onChange={set("setting", "sms_afromessage_enabled")} disabled={m.isPending} />
        </ul>
        {d.settings.sms_smsethiopia_enabled === false && d.settings.sms_afromessage_enabled === false && (
          <p role="alert" className="mt-2 text-sm text-destructive">Both providers are off: residents cannot receive sign-in codes.</p>
        )}
      </Card>

      <Card>
        <SectionTitle icon={Link2}>eHarari link</SectionTitle>
        <p className="text-foreground">Mode: <span className="font-semibold">{d.eharari_mode === "live" ? "Live" : "Demo"}</span></p>
        <p className="text-sm text-muted-foreground">{d.eharari_mode === "live" ? "Connected to eHarari." : "Using the portal's own demo records until eHarari's address and keys are added."}</p>
        <p className="mt-2 tabular-nums text-foreground">Waiting to send: {d.outbox.waiting} · Sent: {d.outbox.sent}</p>
      </Card>

      <Card>
        <SectionTitle icon={MapPin}>Woredas open for online use</SectionTitle>
        <ul className="divide-y divide-border">
          {d.woredas.map((w) => <Row key={w.id} title={w.name_en} detail={w.code} checked={w.enabled} onChange={set("woreda", w.id)} disabled={m.isPending} />)}
        </ul>
      </Card>

      <Card>
        <SectionTitle icon={ListChecks}>Services offered online</SectionTitle>
        <ul className="divide-y divide-border">
          {d.services.map((s) => <Row key={s.id} title={s.name_en} detail={`${s.woreda_code} · ${s.category === "letter" ? "Letter" : "Complaint"} · ${Number(s.fee_etb)} ETB`}
            checked={s.active} onChange={set("service", s.id)} disabled={m.isPending} />)}
        </ul>
      </Card>

      <Card className="md:col-span-2">
        <SectionTitle icon={History}>Recent changes</SectionTitle>
        {d.recent.length === 0 ? <p className="text-muted-foreground">No changes yet.</p> : (
          <ul className="text-sm text-secondary-foreground">
            {d.recent.map((r, i) => <li key={i} className="tabular-nums">{new Date(r.created_at).toLocaleString()} · {r.action} {r.target.slice(0, 24)} → {r.new_value ? "on" : "off"}</li>)}
          </ul>
        )}
        {m.data && !m.data.ok && <p role="alert" className="mt-2 text-sm text-destructive">That change was not saved.</p>}
      </Card>
    </div>
  );
}
