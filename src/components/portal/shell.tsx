import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, FileText, CircleCheck, CircleX, Clock, MessageCircleQuestion, PencilLine, Undo2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/woreda_logo.png.asset.json";
import { portalLogout } from "@/lib/portal.functions";

export function PortalShell({ children, signedIn = false }: { children: ReactNode; signedIn?: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-header-border bg-header text-header-foreground">
        <div className="mx-auto flex max-w-screen-md items-center gap-2 px-4 py-3">
          <Link to={signedIn ? "/home" : "/"} className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <img src={logo.url} alt="" className="size-8 rounded-full bg-card object-contain" />
            <span className="text-base font-bold">Resident Portal</span>
          </Link>
          {signedIn && (
            <Button variant="ghost" size="sm" className="ml-auto text-header-foreground hover:bg-header-sub hover:text-header-foreground"
              onClick={async () => { await portalLogout(); qc.clear(); navigate({ to: "/" }); }}>
              <LogOut aria-hidden /> Sign out
            </Button>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-md flex-1 px-4 py-6">{children}</main>
      <footer id="privacy" className="px-4 py-6 text-center text-xs text-muted-foreground">
        Privacy notice · Your details are used only to handle your applications at your woreda office.
      </footer>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-border bg-card p-4 shadow-xs ${className}`}>{children}</section>;
}

const STATUS: Record<string, { label: string; icon: typeof Clock; cls: string }> = {
  draft: { label: "Draft", icon: PencilLine, cls: "bg-secondary text-secondary-foreground" },
  received: { label: "Received", icon: Clock, cls: "bg-primary-soft text-primary-soft-foreground" },
  more_info_needed: { label: "More info needed", icon: MessageCircleQuestion, cls: "bg-primary-soft text-primary-soft-foreground" },
  in_progress: { label: "In progress", icon: FileText, cls: "bg-secondary text-foreground" },
  ready_at_office: { label: "Ready at office", icon: Building2, cls: "bg-secondary text-success" },
  completed: { label: "Completed", icon: CircleCheck, cls: "bg-secondary text-success" },
  rejected: { label: "Rejected", icon: CircleX, cls: "bg-secondary text-destructive" },
  withdrawn: { label: "Withdrawn", icon: Undo2, cls: "bg-secondary text-muted-foreground" },
};

export function StatusChip({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS["received"]!;
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${s.cls}`}>
      <Icon className="size-3" aria-hidden /> {s.label}
    </span>
  );
}

export const inputCls =
  "w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const ERROR_TEXT: Record<string, string> = {
  invalid_code: "That code didn't work. Check it or ask for a new one.",
  invalid_input: "Some details are not valid. Please check the form.",
  invalid_state: "This application can no longer be changed.",
  limit_reached: "You have reached the limit for now. Please try again later.",
  not_found: "Not found.",
  error: "Something went wrong. Please try again.",
};
