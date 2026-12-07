-- Bootstrap administrateur fondateur, workflow de curation & réputation automatique vendeur (+10 pts)

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_admin boolean;
  v_assigned_role text;
  v_initial_reputation integer;
begin
  select exists (
    select 1 from public.profiles where role = 'admin'
  ) into v_has_admin;

  if (not v_has_admin) or lower(coalesce(new.email, '')) = 'aramanchauve@gmail.com' then
    v_assigned_role := 'admin';
    v_initial_reputation := 100;
  else
    v_assigned_role := 'collector';
    v_initial_reputation := 0;
  end if;

  insert into public.profiles (id, display_name, username, location, role, reputation_score)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'Collectionneur'), '@', 1)
    ),
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'location'), ''),
    v_assigned_role,
    v_initial_reputation
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

alter table public.artworks
  add column if not exists rejection_reason text;

drop policy if exists "Collectors can submit artworks for curation" on public.artworks;
create policy "Collectors can submit artworks for curation"
  on public.artworks for insert
  to authenticated
  with check (
    (select auth.uid()) = seller_id
    and status = 'pending_curation'
    and current_bid_eur is null
    and bids_count = 0
    and curated_by is null
  );

drop policy if exists "Curated artworks are viewable" on public.artworks;
create policy "Curated artworks are viewable"
  on public.artworks for select
  to anon, authenticated
  using (
    status in ('approved', 'active', 'sold')
    or (select auth.uid()) = seller_id
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('curator', 'admin')
    )
  );

grant update (
  status,
  auction_id,
  lot_number,
  curator_note,
  curator_name,
  curated_by,
  ends_at,
  rejection_reason
) on public.artworks to authenticated;

drop policy if exists "Curators and admins can review artworks" on public.artworks;
create policy "Curators and admins can review artworks"
  on public.artworks for update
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

create or replace function public.handle_artwork_curation_reputation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending_curation'
     and new.status in ('approved', 'active')
     and new.seller_id is not null then
    update public.profiles
    set reputation_score = reputation_score + 10
    where id = new.seller_id;
  end if;
  return new;
end;
$$;

revoke all on function public.handle_artwork_curation_reputation() from public, anon, authenticated;

drop trigger if exists on_artwork_curation_approved on public.artworks;
create trigger on_artwork_curation_approved
  after update of status on public.artworks
  for each row execute function public.handle_artwork_curation_reputation();
