ALTER TABLE public.vinted_items ADD COLUMN IF NOT EXISTS condition text;
ALTER TABLE public.vinted_items ADD COLUMN IF NOT EXISTS favourite_count integer NOT NULL DEFAULT 0;

CREATE TABLE public.trackers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'search',
  query text,
  seller_ids bigint[] NOT NULL DEFAULT '{}',
  tags text,
  active boolean NOT NULL DEFAULT true,
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trackers TO authenticated;
GRANT ALL ON public.trackers TO service_role;
ALTER TABLE public.trackers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own trackers" ON public.trackers FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.tracker_items (
  tracker_id uuid NOT NULL REFERENCES public.trackers(id) ON DELETE CASCADE,
  item_id bigint NOT NULL REFERENCES public.vinted_items(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tracker_id, item_id)
);
GRANT SELECT, DELETE ON public.tracker_items TO authenticated;
GRANT ALL ON public.tracker_items TO service_role;
ALTER TABLE public.tracker_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tracker items read" ON public.tracker_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.trackers t WHERE t.id = tracker_id AND t.user_id = auth.uid()));
CREATE POLICY "own tracker items delete" ON public.tracker_items FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.trackers t WHERE t.id = tracker_id AND t.user_id = auth.uid()));