-- Three museum-reference examples for individual object, curiosity and memorabilia lots.
-- No consignments, ownership claims or bidding. Required monetary fields are
-- presentation placeholders, not market valuations or appraisals.
-- Requires 0011's automatic catalogue numbers and 0014's category column.
insert into public.artworks (
  slug, category, title, artist_name, origin_country, year_created, medium, dimensions,
  provenance, curator_note, image_urls, school_movement,
  seller_id, auction_id, seller_label, seller_location, curator_name, condition_report,
  estimate_low_eur, estimate_high_eur, starting_price_eur,
  reserve_price_eur, current_bid_eur, bids_count, status, ends_at
)
select
  m.slug, m.category, m.title, m.creator, m.country, m.object_date, m.materials, m.dimensions,
  m.reference, m.note, array[m.image], m.school,
  null, null, 'Fiche documentaire · Aucun dépôt',
  'Objet de référence conservé au Metropolitan Museum of Art', 'Rédaction eyebrow',
  'Aucun exemplaire déposé ni examiné. La photographie documente un objet de musée, pas un lot disponible à la vente.',
  100, 200, 50, null, null, 0, 'approved', null
from (values
  (
    17,
    'theiere-modele-musee',
    'objects',
    'Théière géométrique en métal argenté',
    'Christopher Dresser (dessin), James Dixon & Sons (fabrication)',
    'Royaume-Uni',
    'vers 1879',
    'Métal argenté et ébène',
    '12,7 × 22,9 × 13,3 cm ; 500 g (objet de référence)',
    'Objet de référence conservé au Metropolitan Museum of Art, inv. 2021.153.2. Photographie documentaire ; aucun exemplaire proposé à la vente.',
    'La notice du musée associe le dessin de Dresser à la manufacture James Dixon & Sons, à Sheffield. Le métal argenté et l’ébène composent cette théière.',
    '/objects/teapot.jpg',
    'Arts de la table · Design britannique'
  ),
  (
    18,
    'microscope-modele-musee',
    'curiosities',
    'Microscope à monture en bronze doré',
    'Éléments optiques par Claude-Siméon Passemant',
    'France',
    'vers 1750',
    'Bronze doré, galuchat, parchemin teinté et doré, acier, laiton, acajou, verre et miroir',
    'H. 61,6 × L. 27,3 × P. 27,3 cm (objet de référence)',
    'Objet de référence conservé au Metropolitan Museum of Art, inv. 1986.1a–d. Photographie documentaire ; aucun exemplaire proposé à la vente.',
    'Pour cet instrument parisien, la notice du musée crédite Passemant pour les éléments optiques, sans lui attribuer l’ensemble de la monture. L’instrument associe observation scientifique et arts décoratifs.',
    '/objects/microscope.jpg',
    'Instruments scientifiques · XVIIIe siècle'
  ),
  (
    19,
    'carte-keefe-baseball',
    'memorabilia',
    'Carte de baseball « Timothy Keefe »',
    'Allen & Ginter (éditeur), Lindner, Eddy & Claus (lithographe)',
    'États-Unis',
    '1887',
    'Lithographie commerciale en couleurs',
    '7 × 3,8 cm (feuille de référence)',
    'Objet de référence conservé au Metropolitan Museum of Art, inv. 63.350.201.28.5, collection Jefferson R. Burdick. Photographie documentaire ; aucun exemplaire proposé à la vente.',
    'Ce portrait de Timothy Keefe appartient à la série World’s Champions, série 1 (N28), publiée pour les cigarettes Allen & Ginter à Richmond en 1887.',
    '/objects/baseball-card.jpg',
    'Baseball · Imagerie publicitaire'
  )
) as m(display_order, slug, category, title, creator, country, object_date, materials, dimensions,
       reference, note, image, school)
where not exists (select 1 from public.artworks a where a.slug = m.slug)
order by m.display_order
on conflict (slug) do nothing;
