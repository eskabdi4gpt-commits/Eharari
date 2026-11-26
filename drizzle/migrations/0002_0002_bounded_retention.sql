-- 0002: bounded retention so rate-limit, OTP and session rows cannot grow forever.
CREATE OR REPLACE FUNCTION public.portal_purge() RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  DELETE FROM public.rate_limit_event WHERE hit_at < now() - interval '2 days';
  DELETE FROM public.portal_otp_challenge WHERE created_at < now() - interval '30 days';
  DELETE FROM public.portal_session
    WHERE created_at < now() - interval '30 days'
       OR (revoked_at IS NOT NULL AND revoked_at < now() - interval '30 days');
END $$;

CREATE OR REPLACE FUNCTION public.portal_rl_hit(_bucket text, _window interval)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $$
DECLARE n int;
BEGIN
  INSERT INTO public.rate_limit_event(bucket) VALUES (_bucket);
  SELECT count(*) INTO n FROM public.rate_limit_event WHERE bucket=_bucket AND hit_at > now() - _window;
  IF random() < 0.05 THEN PERFORM public.portal_purge(); END IF;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.portal_purge() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_purge() TO service_role;
REVOKE ALL ON FUNCTION public.portal_rl_hit(text, interval) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_rl_hit(text, interval) TO service_role;