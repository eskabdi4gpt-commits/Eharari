export const CIVIL_LABEL: Record<string, string> = {
  birth: "Birth", death: "Death", marriage: "Marriage", divorce: "Divorce", adoption: "Adoption",
};
export const CARD_LABEL: Record<string, string> = { new: "New ID card", renewal: "Renewal", replacement: "Replacement" };

export type Field = { key: string; label: string; type: "text" | "textarea" | "date"; max: number };
export function fieldsFor(kind: string, category: string | null): Field[] {
  if (kind === "service" && category === "letter") return [
    { key: "purpose", label: "Purpose", type: "textarea", max: 500 },
    { key: "addressed_to", label: "Addressed to", type: "text", max: 200 },
    { key: "details", label: "Details", type: "textarea", max: 2000 },
  ];
  if (kind === "service") return [
    { key: "subject", label: "Subject", type: "text", max: 200 },
    { key: "respondent_name", label: "Who is the complaint about", type: "text", max: 200 },
    { key: "incident_date", label: "Date of incident", type: "date", max: 10 },
    { key: "incident_place", label: "Place of incident", type: "text", max: 200 },
    { key: "details", label: "Details", type: "textarea", max: 2000 },
  ];
  if (kind === "id_card") return [{ key: "reason", label: "Reason", type: "textarea", max: 500 }];
  return [
    { key: "event_date", label: "Date of event", type: "date", max: 10 },
    { key: "subject_name", label: "Name of the person", type: "text", max: 200 },
    { key: "notes", label: "Notes", type: "textarea", max: 2000 },
  ];
}

export function applicationTitle(a: { kind: string; service_name: string | null; id_card_request: string | null; civil_event_type: string | null }) {
  if (a.kind === "service") return a.service_name ?? "Service";
  if (a.kind === "id_card") return `ID card — ${CARD_LABEL[a.id_card_request ?? ""] ?? ""}`;
  return `Civil registration — ${CIVIL_LABEL[a.civil_event_type ?? ""] ?? ""}`;
}
