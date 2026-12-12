-- Enable Accessories and give each handbag request its own catalogue number.
do $import$
begin
  insert into public.catalogue_imports (batch) values ('designer-bags-01')
    on conflict (batch) do nothing;
  if not found then
    -- Preserve subsequent edits and withdrawals when this import is replayed.
    return;
  end if;

  -- Retain the constraint name checked by migration 0022 and legacy category values.
  alter table public.artworks
    drop constraint artworks_category_with_clothing_check,
    add constraint artworks_category_with_clothing_check
      check (category in ('furniture', 'objects', 'curiosities', 'memorabilia',
                          'art', 'other', 'clothing', 'accessories'));

  with designs (display_order, slug, title, designer, country, materials, note) as (
    values
      (1, 'hermes-birkin-30', 'Birkin 30',
       'Hermès', 'France', 'Leather with metal hardware',
       'Two short handles frame the Birkin’s wide opening. Please photograph the handles, base corners and front straps, and note the leather and colour if known.'),
      (2, 'hermes-kelly-28', 'Kelly 28',
       'Hermès', 'France', 'Leather with metal turn-lock clasp',
       'The Kelly has a single top handle and a pair of straps that meet at the clasp. We welcome both Sellier and Retourné versions. Please show the side seams and any accompanying shoulder strap.'),
      (3, 'louis-vuitton-speedy-30-monogram', 'Speedy 30 in Monogram canvas',
       'Louis Vuitton', 'France', 'Coated canvas with natural cowhide trim',
       'Rolled leather handles sit above the Speedy’s rounded sides. Please show the canvas along the folds and the patina on the handles, and mention any padlock or keys that come with the bag.'),
      (4, 'louis-vuitton-alma-bb-monogram', 'Alma BB in Monogram canvas',
       'Louis Vuitton', 'France', 'Coated canvas with natural cowhide trim',
       'The Alma BB pairs a domed top with a broad leather base. Please include a view of the underside and photographs of the zip, key bell and detachable strap if present.'),
      (5, 'celine-classique-triomphe', 'Classique Triomphe shoulder bag',
       'Celine', 'France', 'Shiny calfskin with gold-finish hardware',
       'The two halves of the Triomphe clasp meet at the centre of the flap. Please show the clasp open and closed, along with the edges of the flap and the three interior compartments.'),
      (6, 'celine-luggage-grained-calfskin', 'Luggage tote in grained calfskin',
       'Celine', 'France', 'Grained calfskin with suede calfskin lining',
       'The Luggage tote has two handles and a zip pocket on the front. Please measure the base width and show the side panels, handle attachments and lining.'),
      (7, 'gucci-jackie-1961', 'Jackie 1961 shoulder bag',
       'Gucci', 'Italy', 'Leather with metal piston clasp',
       'A narrow strap runs down the curved body of the Jackie 1961 to a piston clasp. We’re seeking a leather version. Please include close-ups of the clasp and the underside of the shoulder strap.'),
      (8, 'gucci-bamboo-1947', 'Bamboo 1947 top-handle bag',
       'Gucci', 'Italy', 'Leather with a curved bamboo handle',
       'Gucci artisans heat and bend the bamboo handle by hand. Please photograph its curve and both attachment points, and note any cracks or repairs to the bamboo.')
  )
  insert into public.artworks (
    slug, category, school_movement, title, artist_name, origin_country, year_created,
    medium, dimensions, curator_note, image_urls, curator_name,
    seller_label, seller_location, condition_report, provenance,
    status, seller_id, owner_id, auction_id, open_to_offers, ends_at, bids_count,
    estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur
  )
  select d.slug, 'accessories', 'Designer handbags', d.title, d.designer, d.country,
    'Edition to be confirmed', d.materials, 'Measurements requested from the owner',
    d.note, array[]::text[], 'eyebrow editorial team',
    'Seeking consignment', 'Awaiting a seller', 'Condition will be recorded when a piece is submitted.',
    'Ownership history will be documented during consignment.',
    'approved', null, null, null, false, null, 0,
    -- Required price fields are hidden for consignment requests.
    1, 1, 1, null, null
  from designs d
  order by d.display_order;
end
$import$;

select lot_number, artist_name, title, category, seller_label
from public.artworks
where slug in (
  'hermes-birkin-30',
  'hermes-kelly-28',
  'louis-vuitton-speedy-30-monogram',
  'louis-vuitton-alma-bb-monogram',
  'celine-classique-triomphe',
  'celine-luggage-grained-calfskin',
  'gucci-jackie-1961',
  'gucci-bamboo-1947'
)
order by lot_number;
