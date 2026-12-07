-- Migration 0007 : Création de ventes thématiques, adjudication / clôture des enchères
-- (lot individuel ou vente complète) et promotion des membres par l'administrateur.

-- 1. Colonnes de clôture & adjudication sur public.artworks
alter table public.artworks
  add column if not exists winner_id uuid references public.profiles(id) on delete set null,
  add column if not exists winning_bid_eur integer,
  add column if not exists closed_at timestamptz;

create index if not exists idx_artworks_winner_id on public.artworks (winner_id);

-- 2. Politiques de lecture mises à jour via ALTER POLICY (curateurs voient les brouillons,
-- le catalogue public inclut les lots clôturés non adjugés)
alter policy "Published auctions are viewable"
  on public.auctions
  using (
    status in ('upcoming', 'live', 'ended')
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  );

alter policy "Curated artworks are viewable"
  on public.artworks
  using (
    status in ('approved', 'active', 'sold', 'unsold')
    or (select auth.uid()) = seller_id
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  );

-- 3. Création et mise à jour des ventes thématiques par les curateurs & administrateurs
grant insert on public.auctions to authenticated;
grant update (
  title,
  subtitle,
  editorial_note,
  theme_tag,
  cover_palette,
  status,
  starts_at,
  ends_at
) on public.auctions to authenticated;

create policy "Curators and admins can create auctions"
  on public.auctions for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  );

create policy "Curators and admins can update auctions"
  on public.auctions for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  );

-- 4. RPC atomique d'adjudication d'un lot
create or replace function public.settle_artwork_lot(
  p_artwork_id uuid,
  p_force_by_curator boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_is_curator boolean;
  v_top_bid public.bids%rowtype;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentification requise.';
  end if;

  select * into v_artwork
  from public.artworks
  where id = p_artwork_id
  for update;

  if not found then
    raise exception 'Lot introuvable.';
  end if;

  if v_artwork.status in ('sold', 'unsold') then
    return jsonb_build_object(
      'status', v_artwork.status,
      'winner_id', v_artwork.winner_id,
      'winning_bid_eur', v_artwork.winning_bid_eur,
      'already_closed', true
    );
  end if;

  if v_artwork.status <> 'active' then
    raise exception 'Seul un lot actif peut être clôturé.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_uid
      and role in ('curator', 'admin')
  ) into v_is_curator;

  if (v_artwork.ends_at is null or v_artwork.ends_at > now())
     and not (p_force_by_curator and v_is_curator) then
    raise exception 'Ce lot n''a pas encore atteint son heure de clôture.';
  end if;

  select * into v_top_bid
  from public.bids
  where artwork_id = p_artwork_id
  order by amount_eur desc, created_at asc
  limit 1;

  if found
     and (v_artwork.reserve_price_eur is null or v_top_bid.amount_eur >= v_artwork.reserve_price_eur) then
    update public.artworks
    set
      status = 'sold',
      winner_id = v_top_bid.bidder_id,
      winning_bid_eur = v_top_bid.amount_eur,
      current_bid_eur = v_top_bid.amount_eur,
      closed_at = now(),
      ends_at = least(coalesce(ends_at, now()), now())
    where id = p_artwork_id;

    if v_top_bid.bidder_id is not null then
      update public.profiles
      set reputation_score = reputation_score + 5
      where id = v_top_bid.bidder_id;
    end if;

    if v_artwork.seller_id is not null then
      update public.profiles
      set reputation_score = reputation_score + 5
      where id = v_artwork.seller_id;
    end if;

    return jsonb_build_object(
      'status', 'sold',
      'winner_id', v_top_bid.bidder_id,
      'winning_bid_eur', v_top_bid.amount_eur,
      'already_closed', false
    );
  end if;

  update public.artworks
  set
    status = 'unsold',
    winner_id = null,
    winning_bid_eur = null,
    closed_at = now(),
    ends_at = least(coalesce(ends_at, now()), now())
  where id = p_artwork_id;

  return jsonb_build_object(
    'status', 'unsold',
    'winner_id', null,
    'winning_bid_eur', null,
    'already_closed', false
  );
end;
$$;

revoke all on function public.settle_artwork_lot(uuid, boolean) from public, anon;
grant execute on function public.settle_artwork_lot(uuid, boolean) to authenticated;

-- 5. RPC de clôture d'une vente thématique complète
create or replace function public.close_auction_sale(
  p_auction_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_is_curator boolean;
  v_lot_id uuid;
  v_result jsonb;
  v_sold_count integer := 0;
  v_unsold_count integer := 0;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentification requise.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_uid
      and role in ('curator', 'admin')
  ) into v_is_curator;

  if not v_is_curator then
    raise exception 'Accès réservé aux curateurs et administrateurs.';
  end if;

  update public.auctions
  set
    status = 'ended',
    ends_at = least(ends_at, now())
  where id = p_auction_id;

  if not found then
    raise exception 'Vente introuvable.';
  end if;

  for v_lot_id in
    select id from public.artworks
    where auction_id = p_auction_id
      and status = 'active'
  loop
    v_result := public.settle_artwork_lot(v_lot_id, true);
    if v_result ->> 'status' = 'sold' then
      v_sold_count := v_sold_count + 1;
    else
      v_unsold_count := v_unsold_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'auction_id', p_auction_id,
    'sold_count', v_sold_count,
    'unsold_count', v_unsold_count
  );
end;
$$;

revoke all on function public.close_auction_sale(uuid) from public, anon;
grant execute on function public.close_auction_sale(uuid) to authenticated;

-- 6. RPC administrateur de promotion / gestion des rôles des membres
create or replace function public.set_member_role(
  p_target_user_id uuid,
  p_new_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_is_admin boolean;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentification requise.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_uid
      and role = 'admin'
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'Seul un administrateur fondateur peut modifier les rôles.';
  end if;

  if p_new_role not in ('collector', 'curator', 'admin') then
    raise exception 'Rôle invalide.';
  end if;

  if p_target_user_id = v_uid and p_new_role <> 'admin' then
    raise exception 'Vous ne pouvez pas retirer votre propre rôle administrateur.';
  end if;

  update public.profiles
  set
    role = p_new_role,
    reputation_score = greatest(
      reputation_score,
      case when p_new_role in ('curator', 'admin') then 50 else reputation_score end
    )
  where id = p_target_user_id;

  if not found then
    raise exception 'Membre introuvable.';
  end if;

  return jsonb_build_object(
    'user_id', p_target_user_id,
    'role', p_new_role
  );
end;
$$;

revoke all on function public.set_member_role(uuid, text) from public, anon;
grant execute on function public.set_member_role(uuid, text) to authenticated;
