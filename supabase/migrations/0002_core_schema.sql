-- Schéma initial d'eyebrow : profils, ventes thématiques, œuvres, enchères, RLS & RPC atomique.
-- Exécuter dans le SQL Editor de votre projet Supabase partagé (après 0001_init_notes.sql).

create extension if not exists pgcrypto;

-- 1. Profils des collectionneurs et curateurs
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'Collectionneur',
  bio text,
  location text,
  role text not null default 'collector' check (role in ('collector', 'curator', 'admin')),
  reputation_score integer not null default 0,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'Collectionneur'), '@', 1)),
    new.raw_user_meta_data ->> 'username'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Ventes thématiques (drops éditoriaux)
create table if not exists public.auctions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sale_number integer not null,
  title text not null,
  subtitle text not null,
  editorial_note text not null,
  theme_tag text not null,
  curator_id uuid references public.profiles(id) on delete set null,
  curator_name text not null,
  curator_role text not null default 'Curateur fondateur',
  curator_location text not null default 'Paris',
  cover_palette text not null default 'carpathian-ochre',
  status text not null default 'draft' check (status in ('draft', 'upcoming', 'live', 'ended')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- 3. Œuvres / Lots curatés
create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  lot_number integer not null default 1,
  auction_id uuid references public.auctions(id) on delete set null,
  seller_id uuid references public.profiles(id) on delete set null,
  seller_label text not null default 'Collection particulière',
  seller_location text not null default 'Europe',
  curated_by uuid references public.profiles(id) on delete set null,
  curator_name text not null default 'Comité curatorial eyebrow',
  title text not null,
  artist_name text not null,
  artist_dates text,
  origin_country text not null,
  school_movement text,
  year_created text not null,
  medium text not null,
  dimensions text not null,
  condition_report text not null,
  provenance text not null,
  curator_note text not null,
  visual_palette text not null default 'carpathian-ochre',
  image_urls text[] not null default '{}',
  estimate_low_eur integer not null check (estimate_low_eur > 0),
  estimate_high_eur integer not null check (estimate_high_eur >= estimate_low_eur),
  starting_price_eur integer not null check (starting_price_eur > 0),
  reserve_price_eur integer,
  current_bid_eur integer,
  bids_count integer not null default 0,
  status text not null default 'pending_curation' check (
    status in ('pending_curation', 'approved', 'rejected', 'active', 'sold', 'unsold')
  ),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_artworks_auction_lot on public.artworks (auction_id, lot_number);
create index if not exists idx_artworks_status on public.artworks (status);

-- 4. Enchères posées sur les lots
create table if not exists public.bids (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  bidder_id uuid references public.profiles(id) on delete set null,
  bidder_label text not null default 'Collectionneur',
  amount_eur integer not null check (amount_eur > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_bids_artwork_amount on public.bids (artwork_id, amount_eur desc);
create index if not exists idx_bids_artwork_created on public.bids (artwork_id, created_at desc);

-- 5. Fonction RPC atomique pour placer une enchère (anti-race condition + anti-sniping +2 min)
create or replace function public.place_bid(
  p_artwork_id uuid,
  p_amount_eur integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_min_bid integer;
  v_location text;
  v_bidder_label text;
  v_new_ends_at timestamptz;
  v_bid_id uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentification requise pour enchérir.';
  end if;

  select * into v_artwork
  from public.artworks
  where id = p_artwork_id
  for update;

  if not found then
    raise exception 'Lot introuvable.';
  end if;

  if v_artwork.status <> 'active' then
    raise exception 'Ce lot n''est pas ouvert aux enchères.';
  end if;

  if v_artwork.ends_at is not null and v_artwork.ends_at <= now() then
    raise exception 'Cette enchère est clôturée.';
  end if;

  if v_artwork.seller_id is not null and v_artwork.seller_id = v_uid then
    raise exception 'Vous ne pouvez pas enchérir sur votre propre œuvre.';
  end if;

  if v_artwork.current_bid_eur is null then
    v_min_bid := v_artwork.starting_price_eur;
  else
    v_min_bid := v_artwork.current_bid_eur + greatest(50, (v_artwork.current_bid_eur / 20));
  end if;

  if p_amount_eur < v_min_bid then
    raise exception 'Enchère insuffisante : le minimum requis est de % €.', v_min_bid;
  end if;

  select location into v_location
  from public.profiles
  where id = v_uid;

  v_bidder_label := 'Collectionneur · ' || coalesce(nullif(trim(v_location), ''), 'Europe');

  insert into public.bids (artwork_id, bidder_id, bidder_label, amount_eur)
  values (p_artwork_id, v_uid, v_bidder_label, p_amount_eur)
  returning id into v_bid_id;

  v_new_ends_at := v_artwork.ends_at;
  if v_artwork.ends_at is not null and (v_artwork.ends_at - now()) < interval '2 minutes' then
    v_new_ends_at := now() + interval '2 minutes';
  end if;

  update public.artworks
  set
    current_bid_eur = p_amount_eur,
    bids_count = bids_count + 1,
    ends_at = v_new_ends_at
  where id = p_artwork_id;

  return jsonb_build_object(
    'bid_id', v_bid_id,
    'artwork_id', p_artwork_id,
    'amount_eur', p_amount_eur,
    'bidder_label', v_bidder_label,
    'bids_count', v_artwork.bids_count + 1,
    'ends_at', v_new_ends_at
  );
end;
$$;

revoke all on function public.place_bid(uuid, integer) from public;
grant execute on function public.place_bid(uuid, integer) to authenticated;

-- 6. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.auctions enable row level security;
alter table public.artworks enable row level security;
alter table public.bids enable row level security;

drop policy if exists "Public profiles are viewable" on public.profiles;
create policy "Public profiles are viewable"
  on public.profiles for select
  using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Published auctions are viewable" on public.auctions;
create policy "Published auctions are viewable"
  on public.auctions for select
  using (status in ('upcoming', 'live', 'ended'));

drop policy if exists "Curated artworks are viewable" on public.artworks;
create policy "Curated artworks are viewable"
  on public.artworks for select
  using (
    status in ('approved', 'active', 'sold')
    or auth.uid() = seller_id
  );

drop policy if exists "Collectors can submit artworks for curation" on public.artworks;
create policy "Collectors can submit artworks for curation"
  on public.artworks for insert
  to authenticated
  with check (auth.uid() = seller_id and status = 'pending_curation');

drop policy if exists "Bids are publicly viewable" on public.bids;
create policy "Bids are publicly viewable"
  on public.bids for select
  using (true);

-- 7. Activer Supabase Realtime sur artworks et bids (sans erreur si déjà ajouté)
do $$
begin
  alter publication supabase_realtime add table public.artworks;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bids;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
