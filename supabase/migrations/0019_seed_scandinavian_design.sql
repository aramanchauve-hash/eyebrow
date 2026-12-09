-- One open call for a consignment per design. Locations, condition and ownership
-- of an individual piece remain unverified until the seller submits it.
with designs(display_order, slug, title, designer, country, design_year, materials, dimensions, note, images) as (
  values
  (
    1, 'arne-jacobsen-series-7-3107', 'Series 7 Dining Chair, Model 3107',
    'Arne Jacobsen', 'Denmark', '1955',
    'Pressure-moulded veneer shell on tubular steel legs', '82 cm high × 50 cm wide × 52 cm deep (standard 46 cm seat)',
    'Nine layers of veneer curve into a single seat and back. The narrow waist and four slender legs give this stackable chair its familiar silhouette.',
    array['/furniture/arne-jacobsen-series-7-3107.jpg']::text[]
  ),
  (
    2, 'poul-kjaerholm-pk61', 'PK61 Glass Coffee Table',
    'Poul Kjærholm', 'Denmark', '1956',
    'Glass top and four brushed stainless-steel base sections', '32 cm high × 80 cm wide × 80 cm deep (glass model)',
    'The square glass top reveals how the four steel sections meet beneath it. Kjærholm designed the low table as a companion to his PK22 lounge chair.',
    array[]::text[]
  ),
  (
    3, 'kajsa-nisse-strinning-string-shelving', 'String Wall Shelving System',
    'Kajsa and Nisse Strinning', 'Sweden', '1949',
    'Wire side panels with adjustable wood or metal shelves', 'Width and height depend on the number of bays and the panel sizes',
    'The wire sides double as a ladder of supports. Shelves can move up or down a rung, and an extra panel adds another bay. We’re seeking a wall-mounted configuration with wire sides.',
    array['/furniture/kajsa-nisse-strinning-string-shelving.jpg']::text[]
  ),
  (
    4, 'josef-frank-cabinet-2192', 'Cabinet 2192',
    'Josef Frank', 'Sweden', '1954',
    'Lacquered exterior, mahogany interior and brass hinges', '125 cm high × 80 cm wide × 38 cm deep',
    'Frank designed this cabinet for Svenskt Tenn. Its unevenly ribbed doors earned it the nickname “Corrugated Paper Cabinet”. Look closely at the brass hinges and you’ll see small acorn finials.',
    array[]::text[]
  ),
  (
    5, 'terje-ekstrom-ekstrem', 'Ekstrem Lounge Chair',
    'Terje Ekstrøm', 'Norway', '1984',
    'Steel frame wrapped in polyurethane foam and upholstered in fabric', '79 cm high × 72 cm wide × 70 cm deep (seat height 43 cm)',
    'Padded tubes form the seat, arms and back around open spaces. Ekstrøm’s unconventional frame lets the sitter face forward or turn sideways.',
    array['/furniture/terje-ekstrom-ekstrem.jpg']::text[]
  )
)
insert into public.artworks (
  slug, category, title, artist_name, origin_country, year_created, medium, dimensions,
  curator_note, image_urls, school_movement, visual_palette,
  seller_label, seller_location, curator_name, condition_report, provenance,
  status, seller_id, auction_id, owner_id, open_to_offers, ends_at, bids_count,
  estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur
)
select
  d.slug, 'furniture', d.title, d.designer, d.country, 'Model year ' || d.design_year, d.materials, d.dimensions,
  d.note, d.images, 'Scandinavian design', 'carpathian-ochre',
  'Seeking consignment', 'Awaiting a seller', 'eyebrow editorial team',
  'Condition will be recorded when a piece is submitted.',
  'The ownership history of the submitted piece will be documented during consignment.',
  'approved', null, null, null, false, null, 0,
  -- The schema requires positive monetary fields. These placeholders are hidden
  -- for a consignment request and must be replaced before an actual auction opens.
  1, 1, 1, null, null
from designs d
where not exists (select 1 from public.artworks a where a.slug = d.slug)
order by d.display_order
on conflict (slug) do nothing;
