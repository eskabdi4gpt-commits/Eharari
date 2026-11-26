import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

type R<T> = { ok: true; data: T } | { ok: false; error: string };

/** Unwraps a portal result; on an expired session it sends the resident back to sign-in. */
export function useUnwrap() {
  const navigate = useNavigate();
  return useCallback(<T,>(r: R<T>): T => {
    if (r.ok) return r.data;
    if (r.error === "session_expired") navigate({ to: "/" });
    throw new Error(r.error);
  }, [navigate]);
}
