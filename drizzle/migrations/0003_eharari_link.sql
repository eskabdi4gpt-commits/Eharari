CREATE TABLE public.portal_outbox (
  application_id uuid PRIMARY KEY REFERENCES public.portal_application(application_id) ON DELETE CASCADE,
  attempts int NOT NULL DEFAULT 0,
  next_try_at timestamptz NOT NULL DEFAULT now(),
  last_result text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.portal_outbox TO service_role;
ALTER TABLE public.portal_outbox ENABLE ROW LEVEL SECURITY;
CREATE INDEX portal_outbox_due_idx ON public.portal_outbox (next_try_at) WHERE sent_at IS NULL;

CREATE TABLE public.portal_eharari_event (
  event_id text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.portal_eharari_event TO service_role;
ALTER TABLE public.portal_eharari_event ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.portal_outbox_enqueue(_id uuid) RETURNS void LANGUAGE sql SET search_path TO '' AS $$
  INSERT INTO public.portal_outbox(application_id) SELECT application_id FROM public.portal_application
  WHERE application_id=_id AND status='submitted' ON CONFLICT (application_id) DO UPDATE SET sent_at=NULL, next_try_at=now();
$$;

CREATE OR REPLACE FUNCTION public.portal_eharari_status(_event_id text, _number text, _status text, _note text) RETURNS text
LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE a public.portal_application;
BEGIN
  IF _status NOT IN ('needs_info','accepted','rejected') OR char_length(coalesce(_event_id,'')) NOT BETWEEN 1 AND 100 THEN RETURN 'invalid'; END IF;
  INSERT INTO public.portal_eharari_event(event_id) VALUES (_event_id) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 'duplicate'; END IF;
  UPDATE public.portal_application SET status=_status, staff_note=left(_note,2000), updated_at=now()
    WHERE application_number=_number AND status IN ('submitted','needs_info','accepted') RETURNING * INTO a;
  IF a.application_id IS NULL THEN RETURN 'not_found'; END IF;
  INSERT INTO public.audit_log(action, entity, entity_id, woreda_id) VALUES ('EHARARI_STATUS_'||upper(_status),'portal_application',a.application_id,a.woreda_id);
  RETURN 'ok';
END $$;

REVOKE ALL ON FUNCTION public.portal_outbox_enqueue(uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.portal_eharari_status(text,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_outbox_enqueue(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.portal_eharari_status(text,text,text,text) TO service_role;