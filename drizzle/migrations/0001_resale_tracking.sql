CREATE TABLE public.resales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'article',
  platform text,
  purchase_price numeric NOT NULL DEFAULT 0,
  purchase_fees numeric NOT NULL DEFAULT 0,
  estimated_price numeric,
  sale_price numeric,
  sale_fees numeric NOT NULL DEFAULT 0,
  shipping_fees numeric NOT NULL DEFAULT 0,
  sold_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resales TO authenticated;
GRANT ALL ON public.resales TO service_role;
ALTER TABLE public.resales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own resales" ON public.resales FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);