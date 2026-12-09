-- Allocate a single catalogue number across all lots, including independent submissions.
-- The counter row serializes lot creation. Bids and changes to other lot fields never touch it.
create schema if not exists eyebrow_private;
create table if not exists eyebrow_private.lot_number_counter (
  singleton boolean primary key check (singleton),
  last_number integer not null check (last_number >= 0)
);

create or replace function eyebrow_private.allocate_lot_number()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if new.lot_number = 0 and tg_op = 'INSERT' then
    update eyebrow_private.lot_number_counter
       set last_number = last_number + 1
     where singleton
     returning last_number into strict new.lot_number;
  else
    -- Imports may supply a number. Reserve it for subsequent automatic allocations.
    update eyebrow_private.lot_number_counter
       set last_number = new.lot_number
     where singleton and last_number < new.lot_number;
  end if;
  return new;
end;
$$;
revoke all on function eyebrow_private.allocate_lot_number() from public;

do $$
declare
  submission_columns text;
begin
  lock table public.artworks in access exclusive mode;

  -- Keep the oldest lot at each positive number. Bids continue to reference the same UUIDs.
  with ranked as (
    select id, created_at, lot_number,
           row_number() over (partition by lot_number order by created_at, id) as occurrence
    from public.artworks
  ), replacements as (
    select id, greatest(0, (select max(lot_number) from public.artworks))
               + row_number() over (order by created_at, id) as new_number
    from ranked
    where lot_number < 1 or occurrence > 1
  )
  update public.artworks a
     set lot_number = r.new_number
    from replacements r
   where a.id = r.id;

  insert into eyebrow_private.lot_number_counter (singleton, last_number)
  select true, coalesce(max(lot_number), 0) from public.artworks
  on conflict (singleton) do update
     set last_number = greatest(lot_number_counter.last_number, excluded.last_number);

  create unique index if not exists artworks_catalogue_lot_number_key
    on public.artworks (lot_number);
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.artworks'::regclass
      and conname = 'artworks_positive_lot_number'
  ) then
    alter table public.artworks add constraint artworks_positive_lot_number check (lot_number > 0);
  end if;

  -- Zero requests a new number at insert time. The check above applies after this trigger.
  alter table public.artworks alter column lot_number set default 0;
  create or replace trigger allocate_catalogue_lot_number
    before insert or update of lot_number on public.artworks
    for each row execute function eyebrow_private.allocate_lot_number();

  -- Convert the original table-wide grant once. Keep narrower existing grants
  -- intact on replay, especially server-managed columns added in later versions.
  if has_table_privilege('authenticated', 'public.artworks', 'INSERT') then
    revoke insert on public.artworks from authenticated;
    select string_agg(quote_ident(attname), ', ' order by attnum) into submission_columns
    from pg_attribute
    where attrelid = 'public.artworks'::regclass and attnum > 0
      and not attisdropped and attname not in ('lot_number', 'opened_at');
    execute format('grant insert (%s) on public.artworks to authenticated', submission_columns);
  end if;
  revoke insert (lot_number), update (lot_number) on public.artworks from authenticated, anon;
end;
$$;
