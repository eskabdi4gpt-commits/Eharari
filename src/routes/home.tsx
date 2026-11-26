import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, IdCard, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, PortalShell, StatusChip } from "@/components/portal/shell";
import { portalApplications, portalMe } from "@/lib/portal.functions";
import { applicationTitle } from "@/lib/portal-labels";
import { useUnwrap } from "@/lib/use-portal";

export const Route = createFileRoute("/home")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My applications — Resident Portal" },
      { name: "description", content: "Your profile and the status of your online applications." },
      { property: "og:title", content: "My applications — Resident Portal" },
      { property: "og:description", content: "Your profile and the status of your online applications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Home,
});

function Home() {
  const unwrap = useUnwrap();
  const me = useQuery({ queryKey: ["portal", "me"], queryFn: async () => unwrap(await portalMe()), retry: false });
  const apps = useQuery({ queryKey: ["portal", "apps"], queryFn: async () => unwrap(await portalApplications()), retry: false });

  return (
    <PortalShell signedIn>
      <div className="flex flex-col gap-4">
        <Card>
          {me.data ? (
            <>
              <h1 className="text-lg font-bold text-foreground">Hello, {me.data.name_en}</h1>
              <p className="text-muted-foreground">{me.data.woreda}{me.data.kebele ? ` · ${me.data.kebele}` : ""} · <span className="tabular-nums">{me.data.phone_masked}</span></p>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted p-3">
                <IdCard className="size-5 text-primary-hover" aria-hidden />
                <span>
                  ID card: {me.data.id_card_status ? `${me.data.id_card_status}${me.data.id_card_expiry ? `, expires ${me.data.id_card_expiry}` : ""}` : "none on record"}
                </span>
              </div>
            </>
          ) : <div className="h-20 animate-pulse rounded-lg bg-muted" />}
        </Card>

        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">My applications</h2>
          <Button asChild><Link to="/apply"><Plus aria-hidden /> New application</Link></Button>
        </div>

        {apps.data && apps.data.length === 0 && (
          <Card><p className="text-muted-foreground">You have no applications yet.</p></Card>
        )}
        <ul className="flex flex-col gap-3">
          {apps.data?.map((a) => (
            <li key={a.id}>
              <Link
                to={a.status === "draft" || a.status === "needs_info" ? "/apply/$applicationId" : "/applications/$applicationId"}
                params={{ applicationId: a.id }}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{applicationTitle(a)}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{a.number ?? "Not submitted"} · {new Date(a.updated_at).toLocaleDateString()}</p>
                </div>
                <StatusChip status={a.public_status} />
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </PortalShell>
  );
}
