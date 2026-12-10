-- Extend the category list and classify the original fashion requests once.
do $$
begin
  lock table public.artworks in access exclusive mode;
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.artworks'::regclass
      and conname = 'artworks_category_with_clothing_check'
  ) then
    -- Keep editorial reclassifications, including a deliberate return to Objects.
    return;
  end if;

  alter table public.artworks
    drop constraint artworks_category_check,
    add constraint artworks_category_with_clothing_check
      check (category in ('furniture', 'objects', 'curiosities', 'memorabilia', 'art', 'other', 'clothing'));

  update public.artworks a set category = 'clothing'
  from (values
    ('hermes-brides-de-gala-carre', 'Hermès'),
    ('saint-laurent-mondrian-dress', 'Yves Saint Laurent'),
    ('issey-miyake-flying-saucer-dress', 'Issey Miyake'),
    ('vivienne-westwood-mini-crini-skirt', 'Vivienne Westwood')
  ) as original(slug, maker)
  where a.slug = original.slug and a.artist_name = original.maker
    and a.category = 'objects' and a.school_movement = 'Collector fashion'
    and a.status = 'approved' and a.seller_label = 'Seeking consignment'
    and a.seller_id is null and a.owner_id is null and a.auction_id is null;
end
$$;
