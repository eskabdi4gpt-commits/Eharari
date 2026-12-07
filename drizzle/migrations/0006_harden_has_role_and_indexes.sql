DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE concat(qual,' ',with_check) ~ 'has_role\(') THEN
    RAISE EXCEPTION 'a policy calls has_role';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;
CREATE INDEX IF NOT EXISTS portal_application_service_type_idx ON public.portal_application(service_type_id);
CREATE INDEX IF NOT EXISTS portal_application_woreda_idx ON public.portal_application(woreda_id);
CREATE INDEX IF NOT EXISTS portal_otp_challenge_resident_idx ON public.portal_otp_challenge(resident_id);
CREATE INDEX IF NOT EXISTS portal_session_resident_idx ON public.portal_session(resident_id);
CREATE INDEX IF NOT EXISTS portal_session_woreda_idx ON public.portal_session(woreda_id);
CREATE INDEX IF NOT EXISTS resident_woreda_idx ON public.resident(woreda_id);
CREATE INDEX IF NOT EXISTS service_type_woreda_idx ON public.service_type(woreda_id);