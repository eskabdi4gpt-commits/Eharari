import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileText, IdCard, Baby } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, ERROR_TEXT, PortalShell } from "@/components/portal/shell";
import { portalApplicationSave, portalCatalog } from "@/lib/portal.functions";
import { CARD_LABEL, CIVIL_LABEL } from "@/lib/portal-labels";
import { useUnwrap } from "@/lib/use-portal";

export const Route = createFileRoute("/apply/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "New application — Resident Portal" },
      { name: "description", content: "Apply for a service letter, complaint, ID card or civil registration." },
      { property: "og:title", content: "New application — Resident Portal" },
      { property: "og:description", content: "Apply for a service letter, complaint, ID card or civil registration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Apply,
});

function Apply() {
  const unwrap = useUnwrap();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cat = useQuery({ queryKey: ["portal", "catalog"], queryFn: async () => unwrap(await portalCatalog()), retry: false });

  async function start(kind: "service" | "id_card" | "civil", choice: string) {
    setBusy(true); setError("");
    const r = await portalApplicationSave({ data: { id: null, kind, choice, payload: {} } });
    setBusy(false);
    if (r.ok) navigate({ to: "/apply/$applicationId", params: { applicationId: r.data.id } });
    else if (r.error === "session_expired") navigate({ to: "/" });
    else setError(ERROR_TEXT[r.error] ?? ERROR_TEXT["error"]!);
  }

  const c = cat.data;
  return (
    <PortalShell signedIn>
      <div className="flex flex-col gap-4">
        <h1 className="text-lg font-bold text-foreground">New application</h1>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-foreground"><FileText className="size-4 text-primary-hover" aria-hidden />Service letter or complaint</h2>
          <ul className="flex flex-col gap-2">
            {c?.services.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-lg bg-muted p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{s.name_en}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="tabular-nums">{Number(s.fee_etb) > 0 ? `${Number(s.fee_etb).toFixed(2)} ETB` : "No fee"}</span>
                    {s.required_documents.length > 0 && ` · Bring: ${s.required_documents.join(", ")}`}
                  </p>
                </div>
                <Button size="sm" disabled={busy} onClick={() => start("service", s.id)}>Apply</Button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-foreground"><IdCard className="size-4 text-primary-hover" aria-hidden />ID card</h2>
          {c && c.id_card_options.length === 0 && <p className="text-muted-foreground">You already have an open ID card application.</p>}
          <div className="flex flex-wrap gap-2">
            {c?.id_card_options.map((o) => (
              <Button key={o} variant="outline" disabled={busy} onClick={() => start("id_card", o)}>{CARD_LABEL[o]}</Button>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-foreground"><Baby className="size-4 text-primary-hover" aria-hidden />Civil event registration</h2>
          <div className="flex flex-wrap gap-2">
            {c?.civil_event_types.map((t) => (
              <Button key={t} variant="outline" disabled={busy} onClick={() => start("civil", t)}>{CIVIL_LABEL[t]}</Button>
            ))}
          </div>
        </Card>
      </div>
    </PortalShell>
  );
}
