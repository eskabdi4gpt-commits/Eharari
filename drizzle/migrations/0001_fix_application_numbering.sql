CREATE OR REPLACE FUNCTION public.portal_application_submit(_token text, _id uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; a public.portal_application; v_yy int := extract(year FROM now())::int % 100; n int; wcode text;
BEGIN
  me := public.portal_resident(_token);
  SELECT * INTO a FROM public.portal_application WHERE application_id=_id AND resident_id=me.resident_id FOR UPDATE;
  IF a.application_id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  IF a.status NOT IN ('draft','needs_info') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='P0001'; END IF;
  IF public.portal_rl_hit('submit:'||me.resident_id, interval '1 day') > 5 THEN RAISE EXCEPTION 'limit_reached' USING ERRCODE='P0001'; END IF;
  IF a.application_number IS NULL THEN
    INSERT INTO public.portal_app_counter AS c (woreda_id, yy, last_value) VALUES (a.woreda_id, v_yy, 1)
      ON CONFLICT ON CONSTRAINT portal_app_counter_pkey DO UPDATE SET last_value = c.last_value + 1 RETURNING c.last_value INTO n;
    SELECT code INTO wcode FROM public.woreda WHERE woreda_id=a.woreda_id;
    a.application_number := wcode||'-ONL-'||lpad(v_yy::text,2,'0')||'-'||lpad(n::text,5,'0');
  END IF;
  UPDATE public.portal_application SET status='submitted', submitted_at=now(), updated_at=now(), application_number=a.application_number
    WHERE application_id=a.application_id RETURNING * INTO a;
  INSERT INTO public.audit_log(action, entity, entity_id, woreda_id, actor_resident_id) VALUES ('PORTAL_APPLICATION_SUBMITTED','portal_application',a.application_id,a.woreda_id,me.resident_id);
  RETURN public.portal_application_json(a);
END $$;
REVOKE ALL ON FUNCTION public.portal_application_submit(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_application_submit(text, uuid) TO service_role;