CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE public.woreda (
  woreda_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_am text,
  portal_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.service_type (
  service_type_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  woreda_id uuid NOT NULL REFERENCES public.woreda,
  name_en text NOT NULL,
  name_am text,
  category text NOT NULL CHECK (category IN ('letter','complaint')),
  fee_etb numeric(10,2) NOT NULL DEFAULT 0,
  required_documents text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.resident (
  resident_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  woreda_id uuid NOT NULL REFERENCES public.woreda,
  resident_number text NOT NULL UNIQUE,
  full_name_en text NOT NULL,
  full_name_am text,
  kebele text,
  date_of_birth date NOT NULL,
  residency_status text NOT NULL DEFAULT 'active' CHECK (residency_status IN ('active','moved','deceased','suspended')),
  phone_hash text,
  phone_last2 text,
  id_card_status text,
  id_card_expiry date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.portal_otp_challenge (
  challenge_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid REFERENCES public.resident,
  woreda_id uuid,
  code_hash text NOT NULL,
  attempts smallint NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  provider text, provider_message_id text, send_result text
);
CREATE TABLE public.portal_session (
  session_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  resident_id uuid NOT NULL REFERENCES public.resident,
  woreda_id uuid NOT NULL REFERENCES public.woreda,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE TABLE public.portal_app_counter (
  woreda_id uuid NOT NULL, yy int NOT NULL, last_value int NOT NULL DEFAULT 0,
  PRIMARY KEY (woreda_id, yy)
);
CREATE TABLE public.portal_application (
  application_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_number text UNIQUE,
  woreda_id uuid NOT NULL REFERENCES public.woreda,
  resident_id uuid NOT NULL REFERENCES public.resident,
  kind text NOT NULL CHECK (kind IN ('service','id_card','civil')),
  service_type_id uuid REFERENCES public.service_type,
  id_card_request text CHECK (id_card_request IN ('new','renewal','replacement')),
  civil_event_type text CHECK (civil_event_type IN ('birth','death','marriage','divorce','adoption')),
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','needs_info','accepted','rejected','withdrawn')),
  staff_note text CHECK (char_length(staff_note) <= 500),
  reviewed_by uuid, reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (kind='service' AND service_type_id IS NOT NULL AND id_card_request IS NULL AND civil_event_type IS NULL) OR
    (kind='id_card' AND id_card_request IS NOT NULL AND service_type_id IS NULL AND civil_event_type IS NULL) OR
    (kind='civil' AND civil_event_type IS NOT NULL AND service_type_id IS NULL AND id_card_request IS NULL))
);
CREATE INDEX ON public.portal_application (resident_id);
CREATE TABLE public.rate_limit_event (
  id bigserial PRIMARY KEY, bucket text NOT NULL, hit_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.rate_limit_event (bucket, hit_at);
CREATE TABLE public.audit_log (
  id bigserial PRIMARY KEY, action text NOT NULL, entity text, entity_id uuid,
  woreda_id uuid, actor_resident_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);

-- Server-only access: no browser roles get any grant.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['woreda','service_type','resident','portal_otp_challenge','portal_session','portal_app_counter','portal_application','rate_limit_event','audit_log'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

CREATE OR REPLACE FUNCTION public.portal_sha256(_t text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$ SELECT encode(extensions.digest(_t, 'sha256'), 'hex') $$;

CREATE OR REPLACE FUNCTION public.portal_phone_hash(_woreda uuid, _digits text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$ SELECT public.portal_sha256(_woreda::text || ':+251' || _digits) $$;

CREATE OR REPLACE FUNCTION public.portal_rl_hit(_bucket text, _window interval) RETURNS int
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE n int; BEGIN
  INSERT INTO public.rate_limit_event(bucket) VALUES (_bucket);
  SELECT count(*) INTO n FROM public.rate_limit_event WHERE bucket=_bucket AND hit_at > now() - _window;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.portal_otp_issue(_resident_number text, _phone_digits text, _ip text) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE rn text := upper(btrim(coalesce(_resident_number,''))); r record; limited bool := false;
  code text; cid uuid := gen_random_uuid();
BEGIN
  IF char_length(rn) = 0 OR char_length(rn) > 40 OR coalesce(_phone_digits,'') !~ '^9[0-9]{8}$' THEN limited := true; END IF;
  IF NOT limited THEN
    IF public.portal_rl_hit('otp:rn:'||public.portal_sha256(rn), interval '15 minutes') > 3
      OR public.portal_rl_hit('otp:rnd:'||public.portal_sha256(rn), interval '1 day') > 6
      OR public.portal_rl_hit('otp:ph:'||public.portal_sha256(_phone_digits), interval '15 minutes') > 3
      OR public.portal_rl_hit('otp:ip:'||coalesce(_ip,'?'), interval '15 minutes') > 10
      OR public.portal_rl_hit('otp:day', interval '1 day') > 2000 THEN limited := true; END IF;
  END IF;
  IF NOT limited THEN
    SELECT re.resident_id, re.woreda_id INTO r FROM public.resident re JOIN public.woreda w USING (woreda_id)
    WHERE re.resident_number = rn AND re.residency_status='active'
      AND re.date_of_birth <= (current_date - interval '18 years')
      AND re.phone_hash = public.portal_phone_hash(re.woreda_id, _phone_digits)
      AND w.portal_enabled;
  END IF;
  IF limited OR r.resident_id IS NULL THEN
    INSERT INTO public.portal_otp_challenge(challenge_id, code_hash, expires_at, send_result)
    VALUES (cid, encode(extensions.gen_random_bytes(32),'hex'), now()+interval '5 minutes', 'decoy');
    RETURN jsonb_build_object('challenge_id', cid, 'msisdn', null, 'code', null);
  END IF;
  UPDATE public.portal_otp_challenge SET consumed_at = now()
    WHERE resident_id = r.resident_id AND consumed_at IS NULL;
  code := lpad(((('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  INSERT INTO public.portal_otp_challenge(challenge_id, resident_id, woreda_id, code_hash, expires_at)
  VALUES (cid, r.resident_id, r.woreda_id, public.portal_sha256(cid::text||':'||code), now()+interval '5 minutes');
  RETURN jsonb_build_object('challenge_id', cid, 'msisdn', '251'||_phone_digits, 'code', code);
END $$;

CREATE OR REPLACE FUNCTION public.portal_otp_mark(_challenge_id uuid, _provider text, _message_id text, _result text) RETURNS void
LANGUAGE sql SET search_path = '' AS $$
  UPDATE public.portal_otp_challenge SET provider=left(_provider,40), provider_message_id=left(_message_id,100), send_result=left(_result,40)
  WHERE challenge_id=_challenge_id AND resident_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.portal_otp_verify(_challenge_id uuid, _code text, _ip text) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE c record; tok text;
BEGIN
  IF public.portal_rl_hit('otpv:ip:'||coalesce(_ip,'?'), interval '15 minutes') > 30 THEN RAISE EXCEPTION 'invalid_code' USING ERRCODE='P0001'; END IF;
  SELECT * INTO c FROM public.portal_otp_challenge WHERE challenge_id=_challenge_id FOR UPDATE;
  IF c.challenge_id IS NULL OR c.resident_id IS NULL OR c.consumed_at IS NOT NULL OR c.expires_at < now() OR c.attempts >= 5
     OR coalesce(_code,'') !~ '^[0-9]{6}$' THEN
    IF c.challenge_id IS NOT NULL THEN UPDATE public.portal_otp_challenge SET attempts=attempts+1 WHERE challenge_id=c.challenge_id; END IF;
    RAISE EXCEPTION 'invalid_code' USING ERRCODE='P0001';
  END IF;
  UPDATE public.portal_otp_challenge SET attempts=attempts+1 WHERE challenge_id=c.challenge_id;
  IF c.code_hash <> public.portal_sha256(c.challenge_id::text||':'||_code) THEN
    RAISE EXCEPTION 'invalid_code' USING ERRCODE='P0001';
  END IF;
  UPDATE public.portal_otp_challenge SET consumed_at=now() WHERE challenge_id=c.challenge_id;
  UPDATE public.portal_session SET revoked_at=now() WHERE resident_id=c.resident_id AND revoked_at IS NULL;
  tok := encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO public.portal_session(token_hash, resident_id, woreda_id) VALUES (public.portal_sha256(tok), c.resident_id, c.woreda_id);
  INSERT INTO public.audit_log(action, entity, entity_id, woreda_id, actor_resident_id) VALUES ('PORTAL_LOGIN','resident',c.resident_id,c.woreda_id,c.resident_id);
  RETURN jsonb_build_object('session_token', tok);
END $$;

-- Raises session_expired unless the token is a live session.
CREATE OR REPLACE FUNCTION public.portal_resident(_token text, OUT resident_id uuid, OUT woreda_id uuid)
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE s record;
BEGIN
  SELECT ps.* INTO s FROM public.portal_session ps
    JOIN public.resident r ON r.resident_id=ps.resident_id AND r.residency_status='active'
    JOIN public.woreda w ON w.woreda_id=ps.woreda_id AND w.portal_enabled
  WHERE ps.token_hash = public.portal_sha256(coalesce(_token,'')) AND ps.revoked_at IS NULL
    AND now()-ps.last_seen_at <= interval '15 minutes' AND now()-ps.created_at <= interval '2 hours';
  IF s.session_id IS NULL THEN RAISE EXCEPTION 'session_expired' USING ERRCODE='42501'; END IF;
  IF now()-s.last_seen_at > interval '60 seconds' THEN
    UPDATE public.portal_session SET last_seen_at=now() WHERE session_id=s.session_id;
  END IF;
  resident_id := s.resident_id; woreda_id := s.woreda_id;
END $$;

CREATE OR REPLACE FUNCTION public.portal_logout(_token text) RETURNS void
LANGUAGE sql SET search_path = '' AS $$
  UPDATE public.portal_session SET revoked_at=now() WHERE token_hash=public.portal_sha256(coalesce(_token,'')) AND revoked_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.portal_me(_token text) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; out jsonb;
BEGIN
  me := public.portal_resident(_token);
  SELECT jsonb_build_object('name_en', r.full_name_en, 'name_am', r.full_name_am, 'woreda', w.name_en, 'kebele', r.kebele,
    'phone_masked', '+251 ••• ••• •' || coalesce(r.phone_last2,'••'), 'id_card_status', r.id_card_status, 'id_card_expiry', r.id_card_expiry)
  INTO out FROM public.resident r JOIN public.woreda w USING (woreda_id) WHERE r.resident_id=me.resident_id;
  RETURN out;
END $$;

CREATE OR REPLACE FUNCTION public.portal_catalog(_token text) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; card text; open_card bool;
BEGIN
  me := public.portal_resident(_token);
  SELECT id_card_status INTO card FROM public.resident WHERE resident_id=me.resident_id;
  SELECT EXISTS(SELECT 1 FROM public.portal_application WHERE resident_id=me.resident_id AND kind='id_card' AND status IN ('draft','submitted','needs_info')) INTO open_card;
  RETURN jsonb_build_object(
    'services', coalesce((SELECT jsonb_agg(jsonb_build_object('id',service_type_id,'name_en',name_en,'name_am',name_am,'category',category,'fee_etb',fee_etb,'required_documents',required_documents) ORDER BY category, name_en)
      FROM public.service_type WHERE woreda_id=me.woreda_id AND is_active), '[]'::jsonb),
    'civil_event_types', '["birth","death","marriage","divorce","adoption"]'::jsonb,
    'id_card_options', CASE WHEN open_card THEN '[]'::jsonb WHEN card IS NULL THEN '["new"]'::jsonb ELSE '["renewal","replacement"]'::jsonb END);
END $$;

CREATE OR REPLACE FUNCTION public.portal_validate_payload(_kind text, _category text, _p jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE spec jsonb; k text; v text; lim int; out jsonb := '{}';
BEGIN
  IF jsonb_typeof(_p) <> 'object' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
  spec := CASE
    WHEN _kind='service' AND _category='letter' THEN '{"purpose":500,"addressed_to":200,"details":2000}'
    WHEN _kind='service' AND _category='complaint' THEN '{"subject":200,"respondent_name":200,"incident_date":-1,"incident_place":200,"details":2000}'
    WHEN _kind='id_card' THEN '{"reason":500}'
    WHEN _kind='civil' THEN '{"event_date":-1,"subject_name":200,"notes":2000}' END::jsonb;
  FOR k, v IN SELECT key, value FROM jsonb_each_text(_p) LOOP
    IF NOT spec ? k THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
    v := btrim(coalesce(v,'')); lim := (spec->>k)::int;
    IF v = '' THEN CONTINUE; END IF;
    IF lim = -1 THEN
      IF v !~ '^\d{4}-\d{2}-\d{2}$' OR v::date > current_date THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
    ELSIF char_length(v) > lim THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
    out := out || jsonb_build_object(k, v);
  END LOOP;
  RETURN out;
END $$;

CREATE OR REPLACE FUNCTION public.portal_public_status(_s text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE _s WHEN 'draft' THEN 'draft' WHEN 'submitted' THEN 'received' WHEN 'needs_info' THEN 'more_info_needed'
    WHEN 'accepted' THEN 'in_progress' WHEN 'rejected' THEN 'rejected' WHEN 'withdrawn' THEN 'withdrawn' END $$;

CREATE OR REPLACE FUNCTION public.portal_application_json(_a public.portal_application) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('id',_a.application_id,'number',_a.application_number,'kind',_a.kind,
    'service_type_id',_a.service_type_id,'service_name',(SELECT name_en FROM public.service_type WHERE service_type_id=_a.service_type_id),
    'service_category',(SELECT category FROM public.service_type WHERE service_type_id=_a.service_type_id),
    'id_card_request',_a.id_card_request,'civil_event_type',_a.civil_event_type,'payload',_a.payload,
    'status',_a.status,'public_status',public.portal_public_status(_a.status),'staff_note',_a.staff_note,
    'created_at',_a.created_at,'submitted_at',_a.submitted_at,'updated_at',_a.updated_at) $$;

CREATE OR REPLACE FUNCTION public.portal_applications(_token text) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; BEGIN
  me := public.portal_resident(_token);
  RETURN coalesce((SELECT jsonb_agg(public.portal_application_json(a) ORDER BY a.updated_at DESC)
    FROM public.portal_application a WHERE a.resident_id=me.resident_id), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.portal_application_get(_token text, _id uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; a public.portal_application; BEGIN
  me := public.portal_resident(_token);
  SELECT * INTO a FROM public.portal_application WHERE application_id=_id AND resident_id=me.resident_id;
  IF a.application_id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  RETURN public.portal_application_json(a);
END $$;

CREATE OR REPLACE FUNCTION public.portal_application_save(_token text, _id uuid, _kind text, _choice text, _payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; a public.portal_application; cat text; st uuid; clean jsonb; opts jsonb;
BEGIN
  me := public.portal_resident(_token);
  IF _id IS NOT NULL THEN
    SELECT * INTO a FROM public.portal_application WHERE application_id=_id AND resident_id=me.resident_id FOR UPDATE;
    IF a.application_id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
    IF a.status NOT IN ('draft','needs_info') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='P0001'; END IF;
    SELECT category INTO cat FROM public.service_type WHERE service_type_id=a.service_type_id;
    clean := public.portal_validate_payload(a.kind, cat, _payload);
    UPDATE public.portal_application SET payload=clean, updated_at=now() WHERE application_id=a.application_id RETURNING * INTO a;
    RETURN public.portal_application_json(a);
  END IF;
  IF (SELECT count(*) FROM public.portal_application WHERE resident_id=me.resident_id AND status='draft') >= 3
     OR (SELECT count(*) FROM public.portal_application WHERE resident_id=me.resident_id AND status IN ('draft','submitted','needs_info')) >= 5 THEN
    RAISE EXCEPTION 'limit_reached' USING ERRCODE='P0001'; END IF;
  IF _kind='service' THEN
    SELECT service_type_id, category INTO st, cat FROM public.service_type
      WHERE service_type_id = (CASE WHEN _choice ~ '^[0-9a-f-]{36}$' THEN _choice::uuid END) AND woreda_id=me.woreda_id AND is_active;
    IF st IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
  ELSIF _kind='id_card' THEN
    opts := public.portal_catalog(_token)->'id_card_options';
    IF NOT opts ? coalesce(_choice,'') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
  ELSIF _kind='civil' THEN
    IF coalesce(_choice,'') NOT IN ('birth','death','marriage','divorce','adoption') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;
  clean := public.portal_validate_payload(_kind, cat, coalesce(_payload,'{}'));
  INSERT INTO public.portal_application(woreda_id, resident_id, kind, service_type_id, id_card_request, civil_event_type, payload)
  VALUES (me.woreda_id, me.resident_id, _kind, st,
    CASE WHEN _kind='id_card' THEN _choice END, CASE WHEN _kind='civil' THEN _choice END, clean) RETURNING * INTO a;
  RETURN public.portal_application_json(a);
END $$;

CREATE OR REPLACE FUNCTION public.portal_application_submit(_token text, _id uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; a public.portal_application; yy int := extract(year FROM now())::int % 100; n int; wcode text;
BEGIN
  me := public.portal_resident(_token);
  SELECT * INTO a FROM public.portal_application WHERE application_id=_id AND resident_id=me.resident_id FOR UPDATE;
  IF a.application_id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  IF a.status NOT IN ('draft','needs_info') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='P0001'; END IF;
  IF public.portal_rl_hit('submit:'||me.resident_id, interval '1 day') > 5 THEN RAISE EXCEPTION 'limit_reached' USING ERRCODE='P0001'; END IF;
  IF a.application_number IS NULL THEN
    INSERT INTO public.portal_app_counter(woreda_id, yy, last_value) VALUES (a.woreda_id, yy, 1)
      ON CONFLICT (woreda_id, yy) DO UPDATE SET last_value = public.portal_app_counter.last_value + 1 RETURNING last_value INTO n;
    SELECT code INTO wcode FROM public.woreda WHERE woreda_id=a.woreda_id;
    a.application_number := wcode||'-ONL-'||lpad(yy::text,2,'0')||'-'||lpad(n::text,5,'0');
  END IF;
  UPDATE public.portal_application SET status='submitted', submitted_at=now(), updated_at=now(), application_number=a.application_number
    WHERE application_id=a.application_id RETURNING * INTO a;
  INSERT INTO public.audit_log(action, entity, entity_id, woreda_id, actor_resident_id) VALUES ('PORTAL_APPLICATION_SUBMITTED','portal_application',a.application_id,a.woreda_id,me.resident_id);
  RETURN public.portal_application_json(a);
END $$;

CREATE OR REPLACE FUNCTION public.portal_application_withdraw(_token text, _id uuid) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE me record; a public.portal_application; BEGIN
  me := public.portal_resident(_token);
  UPDATE public.portal_application SET status='withdrawn', updated_at=now()
    WHERE application_id=_id AND resident_id=me.resident_id AND status IN ('draft','submitted','needs_info') RETURNING * INTO a;
  IF a.application_id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  RETURN public.portal_application_json(a);
END $$;

DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname LIKE 'portal\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $$;

-- Demo data
INSERT INTO public.woreda(woreda_id, code, name_en, portal_enabled) VALUES ('11111111-1111-1111-1111-111111111111','JUG01','Jugol Woreda 01', true);
INSERT INTO public.service_type(woreda_id, name_en, category, fee_etb, required_documents) VALUES
 ('11111111-1111-1111-1111-111111111111','Residence confirmation letter','letter',50,ARRAY['Resident ID copy']),
 ('11111111-1111-1111-1111-111111111111','Letter of good conduct','letter',75,ARRAY['Resident ID copy','Passport photo']),
 ('11111111-1111-1111-1111-111111111111','Service complaint','complaint',0,ARRAY[]::text[]);
INSERT INTO public.resident(woreda_id, resident_number, full_name_en, kebele, date_of_birth, phone_hash, phone_last2, id_card_status, id_card_expiry) VALUES
 ('11111111-1111-1111-1111-111111111111','JUG01-000123','Abebe Kebede','Kebele 03','1988-04-12', public.portal_phone_hash('11111111-1111-1111-1111-111111111111','911000123'),'23','active','2027-08-30'),
 ('11111111-1111-1111-1111-111111111111','JUG01-000456','Hanna Tesfaye','Kebele 05','1995-09-02', public.portal_phone_hash('11111111-1111-1111-1111-111111111111','922000456'),'56',NULL,NULL);
