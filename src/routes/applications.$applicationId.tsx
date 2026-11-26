import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, ERROR_TEXT, PortalShell, StatusChip } from "@/components/portal/shell";
import { portalApplicationGet, portalApplicationWithdraw } from "@/lib/portal.functions";
import { applicationTitle, fieldsFor } from "@/lib/portal-labels";
import { useUnwrap } from "@/lib/use-portal";

export const Route = createFileRoute("/applications/$applicationId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Application status — Resident Portal" },
      { name: "description", content: "Follow the status of your application." },
      { property: "og:title", content: "Application status — Resident Portal" },
      { property: "og:description", content: "Follow the status of your application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ViewApplication,
});

const NEXT: Record<string, string> = {
  received: "Staff at your woreda office will review your application.",
  more_info_needed: "The office needs more information. Open the application to update it.",
  in_progress: "Your application was accepted and is being processed at the office.",
  ready_at_office: "Bring your original documents to the office to complete this.",
  rejected: "This application was not accepted. See the note from the office.",
  withdrawn: "You withdrew this application.",
};

function ViewApplication() {
  const { applicationId } = Route.useParams();
  const unwrap = useUnwrap();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const q = useQuery({ queryKey: ["portal", "app", applicationId], queryFn: async () => unwrap(await portalApplicationGet({ data: { id: applicationId } })), retry: false });

  if (q.isError) return <PortalShell signedIn><Card><p>{ERROR_TEXT["not_found"]}</p></Card></PortalShell>;
  const a = q.data;
  if (!a) return <PortalShell signedIn><div className="h-40 animate-pulse rounded-xl bg-card" /></PortalShell>;
  const fields = fieldsFor(a.kind, a.service_category);

  return (
    <PortalShell signedIn>
      <div className="flex flex-col gap-4">
        <Link to="/home" className="inline-flex items-center gap-1 text-link"><ArrowLeft className="size-4" aria-hidden />My applications</Link>
        <Card>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground tabular-nums">{a.number ?? "Draft"}</p>
          <div className="mt-1 flex items-start justify-between gap-2">
            <h1 className="text-lg font-bold text-foreground">{applicationTitle(a)}</h1>
            <StatusChip status={a.public_status} />
          </div>
          <p className="mt-2 text-secondary-foreground">{NEXT[a.public_status]}</p>
          {a.staff_note && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3"><span className="font-semibold">Note from the office: </span>{a.staff_note}</p>}
        </Card>
        <Card>
          <h2 className="mb-2 text-base font-bold text-foreground">What you asked</h2>
          <dl className="flex flex-col gap-3">
            {fields.map((f) => (
              <div key={f.key}>
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="whitespace-pre-wrap text-foreground">{a.payload[f.key] || "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {a.status === "submitted" && (
          <div>
            {err && <p role="alert" className="mb-2 text-sm text-destructive">{err}</p>}
            <Button variant="outline" className="text-destructive" onClick={async () => {
              const r = await portalApplicationWithdraw({ data: { id: applicationId } });
              await qc.invalidateQueries({ queryKey: ["portal"] });
              if (r.ok) navigate({ to: "/home" }); else setErr(ERROR_TEXT[r.error] ?? ERROR_TEXT["error"]!);
            }}>Withdraw application</Button>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
