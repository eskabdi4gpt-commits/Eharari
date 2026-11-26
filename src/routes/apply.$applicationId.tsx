import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, ERROR_TEXT, inputCls, PortalShell, StatusChip } from "@/components/portal/shell";
import { portalApplicationGet, portalApplicationSave, portalApplicationSubmit, portalApplicationWithdraw } from "@/lib/portal.functions";
import { applicationTitle, fieldsFor } from "@/lib/portal-labels";
import { useUnwrap } from "@/lib/use-portal";

export const Route = createFileRoute("/apply/$applicationId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Edit application — Resident Portal" },
      { name: "description", content: "Fill in and submit your application." },
      { property: "og:title", content: "Edit application — Resident Portal" },
      { property: "og:description", content: "Fill in and submit your application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditApplication,
});

function EditApplication() {
  const { applicationId } = Route.useParams();
  const unwrap = useUnwrap();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["portal", "app", applicationId], queryFn: async () => unwrap(await portalApplicationGet({ data: { id: applicationId } })), retry: false });
  const [values, setValues] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (q.data) setValues(q.data.payload ?? {}); }, [q.data]);
  useEffect(() => {
    if (q.data && q.data.status !== "draft" && q.data.status !== "needs_info")
      navigate({ to: "/applications/$applicationId", params: { applicationId }, replace: true });
  }, [q.data, applicationId, navigate]);

  if (q.isError) return <PortalShell signedIn><Card><p>{ERROR_TEXT["not_found"]}</p></Card></PortalShell>;
  const a = q.data;
  if (!a) return <PortalShell signedIn><div className="h-40 animate-pulse rounded-xl bg-card" /></PortalShell>;
  const fields = fieldsFor(a.kind, a.service_category);

  async function save(): Promise<boolean> {
    const r = await portalApplicationSave({ data: { id: applicationId, kind: a!.kind, choice: "", payload: values } });
    if (!r.ok) { setMsg({ kind: "err", text: ERROR_TEXT[r.error] ?? ERROR_TEXT["error"]! }); if (r.error === "session_expired") navigate({ to: "/" }); return false; }
    return true;
  }
  async function onSave() {
    setBusy(true); setMsg(null);
    if (await save()) { setMsg({ kind: "ok", text: "Draft saved." }); void qc.invalidateQueries({ queryKey: ["portal"] }); }
    setBusy(false);
  }
  async function onSubmit() {
    setBusy(true); setMsg(null);
    if (await save()) {
      const r = await portalApplicationSubmit({ data: { id: applicationId } });
      if (r.ok) { await qc.invalidateQueries({ queryKey: ["portal"] }); navigate({ to: "/applications/$applicationId", params: { applicationId } }); return; }
      setMsg({ kind: "err", text: ERROR_TEXT[r.error] ?? ERROR_TEXT["error"]! });
    }
    setBusy(false);
  }
  async function onWithdraw() {
    setBusy(true);
    const r = await portalApplicationWithdraw({ data: { id: applicationId } });
    await qc.invalidateQueries({ queryKey: ["portal"] });
    if (r.ok) navigate({ to: "/home" }); else { setMsg({ kind: "err", text: ERROR_TEXT[r.error] ?? ERROR_TEXT["error"]! }); setBusy(false); }
  }

  return (
    <PortalShell signedIn>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-lg font-bold text-foreground">{applicationTitle(a)}</h1>
          <StatusChip status={a.public_status} />
        </div>
        {a.status === "needs_info" && a.staff_note && (
          <div className="flex gap-3 rounded-xl bg-primary-soft p-3 text-primary-soft-foreground">
            <MessageCircleQuestion className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div><p className="font-semibold">The office asked for more information</p><p className="whitespace-pre-wrap">{a.staff_note}</p></div>
          </div>
        )}
        <Card>
          <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
            {fields.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="font-semibold text-foreground">{f.label}</span>
                {f.type === "textarea" ? (
                  <textarea className={`${inputCls} min-h-24`} maxLength={f.max} value={values[f.key] ?? ""}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
                ) : (
                  <input className={inputCls} type={f.type} maxLength={f.max} value={values[f.key] ?? ""}
                    max={f.type === "date" ? new Date().toISOString().slice(0, 10) : undefined}
                    onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
                )}
                {f.type !== "date" && <span className="text-xs text-muted-foreground tabular-nums">{(values[f.key] ?? "").length} / {f.max}</span>}
              </label>
            ))}
            {msg && <p role={msg.kind === "err" ? "alert" : "status"} className={msg.kind === "err" ? "text-sm text-destructive" : "text-sm text-success"}>{msg.text}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={onSave}>Save draft</Button>
              <AlertDialog>
                <AlertDialogTrigger asChild><Button type="button" disabled={busy}>Submit</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Submit this application?</AlertDialogTitle>
                    <AlertDialogDescription>Staff at your woreda office will review it. You cannot edit it after submitting unless they ask for more information.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onSubmit}>Submit</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button type="button" variant="ghost" className="ml-auto text-destructive" disabled={busy} onClick={onWithdraw}>Withdraw</Button>
            </div>
          </form>
        </Card>
      </div>
    </PortalShell>
  );
}
