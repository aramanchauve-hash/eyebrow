-- Four calls for individual consignments. The dates describe reference designs.
-- The existing "Objects of interest" category includes wearable design.
with designs (display_order, slug, title, maker, country, period, materials, note) as (
  values
    -- Victoria and Albert Museum, T.633-2000: https://collections.vam.ac.uk/item/O48087/
    (1, 'hermes-brides-de-gala-carre', 'Brides de Gala silk carré', 'Hermès',
      'France', 'Edition to be confirmed', 'Printed silk twill',
      'The Brides de Gala pattern pairs two ceremonial bridles. Owners may propose any colourway. Please include a photograph of the full scarf, its edges and any surviving label.'),
    -- The Metropolitan Museum of Art, C.I.69.23: https://www.metmuseum.org/art/collection/search/83442
    (2, 'saint-laurent-mondrian-dress', 'Mondrian-inspired wool dress', 'Yves Saint Laurent',
      'France', 'Autumn/winter 1965–66 collection', 'Pieced wool jersey',
      'Geometric panels of wool jersey form the colour blocks in Saint Laurent’s Mondrian-inspired dress. We are seeking an example from the 1965–66 collection. Photographs of the interior seams and label will help identify it.'),
    -- The Metropolitan Museum of Art, 1994.603.1: https://www.metmuseum.org/art/collection/search/80661
    (3, 'issey-miyake-flying-saucer-dress', 'Flying Saucer pleated dress', 'Issey Miyake',
      'Japan', 'Spring/summer 1994 collection', 'Pleated polyester',
      'The Flying Saucer dress compresses along its circular pleats and expands when worn. We welcome photographs showing its shape laid flat and extended, together with the garment label.'),
    -- The Metropolitan Museum of Art, 2026.327: https://www.metmuseum.org/art/collection/search/936925
    (4, 'vivienne-westwood-mini-crini-skirt', 'Mini-Crini skirt', 'Vivienne Westwood',
      'United Kingdom', 'Autumn/winter 1987–88 reference example', 'Nylon and other synthetic materials in the reference example',
      'Westwood’s Mini-Crini brings the volume of a crinoline to a short skirt. The Costume Institute records an autumn/winter 1987–88 example. Please include the waistband, interior structure and label in a proposal.')
)
insert into public.artworks (
  slug, category, school_movement, title, artist_name, origin_country, year_created,
  medium, dimensions, curator_note, image_urls, curator_name,
  seller_label, seller_location, condition_report, provenance,
  status, seller_id, owner_id, auction_id, open_to_offers, ends_at, bids_count,
  estimate_low_eur, estimate_high_eur, starting_price_eur, reserve_price_eur, current_bid_eur
)
select d.slug, 'objects', 'Collector fashion', d.title, d.maker, d.country, d.period,
  d.materials, 'Measurements requested from the owner', d.note, array[]::text[], 'eyebrow editorial team',
  'Seeking consignment', 'Awaiting a seller', 'Condition will be recorded when a piece is submitted.',
  'Ownership history will be documented during consignment.',
  'approved', null, null, null, false, null, 0,
  -- The schema requires positive internal values. The catalogue hides prices on requests.
  1, 1, 1, null, null
from designs d
where not exists (select 1 from public.artworks a where a.slug = d.slug)
order by d.display_order
on conflict (slug) do nothing;
