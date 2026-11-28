CREATE TYPE public.app_role AS ENUM ('super_admin');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.portal_setting (
  key text PRIMARY KEY CHECK (key IN ('sms_smsethiopia_enabled','sms_afromessage_enabled')),
  value boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT ALL ON public.portal_setting TO service_role;
ALTER TABLE public.portal_setting ENABLE ROW LEVEL SECURITY;
INSERT INTO public.portal_setting(key, value) VALUES ('sms_smsethiopia_enabled', true), ('sms_afromessage_enabled', true);

CREATE TABLE public.admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor uuid NOT NULL,
  action text NOT NULL,
  target text NOT NULL,
  new_value boolean,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_audit TO service_role;
ALTER TABLE public.admin_audit ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.portal_sms_settings() RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb) FROM public.portal_setting
$$;

CREATE OR REPLACE FUNCTION public.admin_overview(_actor uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO '' AS $$
BEGIN
  IF NOT public.has_role(_actor, 'super_admin') THEN RAISE EXCEPTION 'not_found'; END IF;
  RETURN jsonb_build_object(
    'settings', public.portal_sms_settings(),
    'woredas', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', woreda_id, 'code', code, 'name_en', name_en, 'enabled', portal_enabled) ORDER BY code) FROM public.woreda), '[]'::jsonb),
    'services', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', s.service_type_id, 'name_en', s.name_en, 'category', s.category, 'fee_etb', s.fee_etb, 'woreda_code', w.code, 'active', s.is_active) ORDER BY w.code, s.name_en) FROM public.service_type s JOIN public.woreda w USING (woreda_id)), '[]'::jsonb),
    'outbox', jsonb_build_object(
      'waiting', (SELECT count(*) FROM public.portal_outbox WHERE sent_at IS NULL),
      'sent', (SELECT count(*) FROM public.portal_outbox WHERE sent_at IS NOT NULL)),
    'recent', COALESCE((SELECT jsonb_agg(r ORDER BY r.created_at DESC) FROM (SELECT action, target, new_value, created_at FROM public.admin_audit ORDER BY created_at DESC LIMIT 10) r), '[]'::jsonb)
  );
END $$;

CREATE OR REPLACE FUNCTION public.admin_toggle(_actor uuid, _kind text, _target text, _value boolean) RETURNS void LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE n int;
BEGIN
  IF NOT public.has_role(_actor, 'super_admin') THEN RAISE EXCEPTION 'not_found'; END IF;
  IF _kind = 'setting' THEN
    UPDATE public.portal_setting SET value=_value, updated_at=now(), updated_by=_actor WHERE key=_target;
  ELSIF _kind = 'woreda' AND _target ~ '^[0-9a-f-]{36}$' THEN
    UPDATE public.woreda SET portal_enabled=_value WHERE woreda_id=_target::uuid;
  ELSIF _kind = 'service' AND _target ~ '^[0-9a-f-]{36}$' THEN
    UPDATE public.service_type SET is_active=_value WHERE service_type_id=_target::uuid;
  ELSE RAISE EXCEPTION 'invalid_input'; END IF;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'not_found'; END IF;
  INSERT INTO public.admin_audit(actor, action, target, new_value) VALUES (_actor, _kind, _target, _value);
END $$;

REVOKE ALL ON FUNCTION public.portal_sms_settings() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_overview(uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_toggle(uuid, text, text, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_sms_settings() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_overview(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_toggle(uuid, text, text, boolean) TO service_role;