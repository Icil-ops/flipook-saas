
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text not null default 'free',
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (auth.uid() = id);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.vinted_sellers (
  id bigint primary key,
  username text not null,
  country text,
  avatar_url text,
  feedback_count int not null default 0,
  rating numeric,
  active_count int not null default 0,
  last_synced_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table public.vinted_items (
  id bigint primary key,
  seller_id bigint not null references public.vinted_sellers(id) on delete cascade,
  title text not null,
  brand text,
  category text,
  size text,
  price numeric not null default 0,
  currency text not null default 'EUR',
  photo_url text,
  url text,
  status text not null default 'active',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  sold_at timestamptz
);
create index on public.vinted_items(seller_id);
create index on public.vinted_items(status, sold_at desc);

create table public.favorites (
  user_id uuid not null,
  seller_id bigint not null references public.vinted_sellers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, seller_id)
);
create table public.book_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  isbn text not null,
  title text,
  buyback_price numeric not null default 0,
  purchase_price numeric not null default 0,
  platform text,
  created_at timestamptz not null default now()
);

grant select on public.vinted_sellers, public.vinted_items to authenticated;
grant all on public.vinted_sellers, public.vinted_items, public.favorites, public.book_checks to service_role;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.book_checks to authenticated;
alter table public.vinted_sellers enable row level security;
alter table public.vinted_items enable row level security;
alter table public.favorites enable row level security;
alter table public.book_checks enable row level security;
create policy "auth read sellers" on public.vinted_sellers for select to authenticated using (true);
create policy "auth read items" on public.vinted_items for select to authenticated using (true);
create policy "own favs" on public.favorites for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own books" on public.book_checks for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Données de démonstration
insert into public.vinted_sellers (id, username, country, feedback_count, rating, active_count) values
 (1000001, 'Romy271423', 'FR', 128, 4.9, 34),
 (1000002, 'vintage_lucas', 'FR', 412, 4.8, 87),
 (1000003, 'y2k.closet', 'BE', 76, 5.0, 21);

insert into public.vinted_items (id, seller_id, title, brand, category, price, photo_url, url, status, first_seen_at, last_seen_at, sold_at)
select 2000000 + g,
  1000001 + (g % 3),
  (array['Sac cuir marron vintage','Veste samouraï zip','Jean baggy Levi''s 90s','Lunettes Harley-Davidson Y2K','Sweat Carhartt brodé','Sac baguette goth 2000s','Montre quartz dorée','Doudoune Nike TN','Maillot Brésil rétro','Bottes cowboy cuir','Polo Ralph Lauren','Casquette New Era'])[1 + (g % 12)],
  (array['Vintage','Sans marque','Levi''s','Harley-Davidson','Carhartt','Sans marque','Casio','Nike','Nike','Vintage','Ralph Lauren','New Era'])[1 + (g % 12)],
  (array['Sacs','Vestes','Jeans','Accessoires','Sweats','Sacs','Montres','Vestes','T-shirts','Chaussures','Polos','Accessoires'])[1 + (g % 12)],
  round((15 + (g * 7.3) % 95)::numeric, 2),
  'https://picsum.photos/seed/flipook' || g || '/400/500',
  'https://www.vinted.fr/items/' || (2000000 + g),
  case when g % 3 = 0 then 'active' else 'sold' end,
  now() - ((g % 40) + 5) * interval '1 day',
  now() - (g % 4) * interval '1 day',
  case when g % 3 = 0 then null else now() - (g % 30) * interval '1 day' end
from generate_series(1, 60) g;
