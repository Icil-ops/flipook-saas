CREATE TABLE public.consent_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  consent boolean NOT NULL,
  source text NOT NULL DEFAULT 'preferences',
  brevo_synced boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.consent_events TO authenticated;
GRANT ALL ON public.consent_events TO service_role;
ALTER TABLE public.consent_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own consent history" ON public.consent_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX consent_events_user_idx ON public.consent_events(user_id, created_at DESC);