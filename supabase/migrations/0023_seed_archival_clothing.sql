-- Publish each V&A reference design as its own call for a consignment.
-- The receipt transfers editorial control of this batch to the database.
do $import$
begin
  perform pg_advisory_xact_lock(hashtextextended('public.catalogue_imports', 0));
  if to_regclass('public.catalogue_imports') is null then
    create table public.catalogue_imports (batch text primary key);
    alter table public.catalogue_imports enable row level security;
    revoke all on public.catalogue_imports from public, anon, authenticated;
    grant select on public.catalogue_imports to anon, authenticated;
    create policy catalogue_imports_public_read on public.catalogue_imports
      for select to anon, authenticated using (true);
  end if;

  insert into public.catalogue_imports (batch) values ('archival-clothing-01')
    on conflict (batch) do nothing;
  if not found then
    -- Re-running the import also respects an editor's later removal of all six.
    return;
  end if;

  -- A pre-existing slug aborts the entire import, including its receipt.
  with designs (display_order, slug, title, designer, country, period, materials, note) as (
    values
      -- https://collections.vam.ac.uk/item/O1242728/
      (1, 'dries-van-noten-beaded-sleeve-linen-jacket', 'Beaded-sleeve linen jacket',
       'Dries Van Noten', 'Belgium', 'Spring/summer 2002',
       'Grey linen with beadwork and embroidery',
       'Van Noten concentrated the beadwork and embroidery on the sleeves of this grey linen jacket. A close-up of one sleeve alongside a full view would help identify the spring/summer 2002 design.'),
      -- https://collections.vam.ac.uk/item/O1460136/
      (2, 'mary-quant-the-guards-pinafore', 'The Guards pinafore dress',
       'Mary Quant', 'United Kingdom', 'Circa 1963',
       'Red wool with acetate lining',
       'A V-neck and black buttons at the hip give Quant’s red wool pinafore its spare outline. Please photograph the button placement and the label inside the dress.'),
      -- https://collections.vam.ac.uk/item/O1819292/
      (3, 'martin-margiela-wool-wrap-skirt', 'Black wool wrap skirt',
       'Martin Margiela', 'Italy', 'Autumn/winter 1997',
       'Fine woven wool',
       'Designed in Paris and woven and sewn in Italy, this ankle-length skirt leaves its overlapping front panels free of the waistband. Please show the lettering woven into the fabric edge and the fastening at the left hip.'),
      -- https://collections.vam.ac.uk/item/O17496/
      (4, 'pierre-cardin-cosmos-tunic', 'Cosmos men’s tunic',
       'Pierre Cardin', 'France', '1967',
       'White wool jersey with metal zips',
       'Cardin layered this sleeveless white tunic over a black roll-neck in the Cosmos ensemble. We are seeking the tunic on its own. Include a detail of its metal zips.'),
      -- https://collections.vam.ac.uk/item/O133606/
      (5, 'elsa-schiaparelli-circus-evening-jacket', 'Circus evening jacket',
       'Elsa Schiaparelli', 'France', 'February 1938',
       'Black wool marocain with mirrored paillettes',
       'Mirrored paillettes catch the light against the black wool of this jacket from Schiaparelli’s Circus collection. Please include a close-up showing how the paillettes are attached.'),
      -- https://collections.vam.ac.uk/item/O366018/
      (6, 'andre-courreges-hyperbole-trouser-suit', 'Hyperbole trouser suit',
       'André Courrèges', 'France', '1967–68',
       'Navy jersey with a white zip',
       'A white zip stands out against the navy jersey of the Hyperbole suit. We are seeking the matching jacket and trousers together. Please photograph both garments and any surviving labels.')
  )
  insert into public.artworks (
    slug, category, school_movement, title, artist_name, origin_country, year_created,
    medium, dimensions, curator_note, image_urls, curator_name,
    seller_label, seller_location, condition_report, provenance,
    status, seller_id, owner_id, auction_id, open_to_offers, ends_at, bids_count,
    estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur
  )
  select d.slug, 'clothing', 'Collector fashion', d.title, d.designer, d.country, d.period,
    d.materials, 'Measurements requested from the owner', d.note, array[]::text[], 'eyebrow editorial team',
    'Seeking consignment', 'Awaiting a seller', 'Condition will be recorded when a piece is submitted.',
    'Ownership history will be documented during consignment.',
    'approved', null, null, null, false, null, 0,
    -- Required monetary fields stay hidden until a seller consigns an actual garment.
    1, 1, 1, null, null
  from designs d
  order by d.display_order;
end
$import$;
