-- Fiches documentaires de mobilier. Une fiche par modèle, visible avant ouverture des enchères.
-- Les montants sont des repères éditoriaux indicatifs, sans transaction ni dépôt réel.
insert into public.artworks (
  slug, title, artist_name, origin_country, year_created, medium, dimensions,
  provenance, curator_note, image_urls, estimate_low_eur, estimate_high_eur, starting_price_eur,
  school_movement, seller_label, seller_location, curator_name, condition_report, status
)
select
  m.slug, m.title, m.designer, m.country, m.model_date, m.materials, m.dimensions,
  m.reference, m.note, array[m.image], m.low_eur, m.high_eur, m.start_eur,
  'Mobilier de design', 'Fiche documentaire · Aucun dépôt', 'Emplacement de l’exemplaire à confirmer',
  'Rédaction eyebrow', 'Aucun exemplaire examiné. Le rapport d’état sera établi lors du dépôt.', 'approved'
from (values
  (
    'guimard-chaise-poirier',
    7,
    'Chaise en poirier et cuir repoussé',
    'Hector Guimard',
    'France',
    'vers 1907',
    'Poirier et cuir travaillé, assise et dossier',
    '108 × 45,4 × 50,4 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1985.96. La provenance de l’exemplaire reste à établir.',
    'Le poirier dessine l’ossature de la chaise. Le cuir travaillé se retrouve sur le dossier comme sur l’assise.',
    '/furniture/guimard-chair.jpg',
    4000,
    6500,
    3000
  ),
  (
    'bugatti-table-a-the',
    8,
    'Table à thé aux arcatures',
    'Carlo Bugatti',
    'France',
    'vers 1907',
    'Bois incrusté, bronze doré, métal, nacre et inclusions d’ivoire ou d’os',
    '71,5 × 67,1 × 41,3 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1991.45. La provenance de l’exemplaire reste à établir.',
    'Bugatti reprend l’arc, motif récurrent de son mobilier, à l’échelle d’une table à thé. Des créatures imaginaires se glissent dans le décor incrusté.',
    '/furniture/bugatti-tea-table.jpg',
    6500,
    9000,
    4800
  ),
  (
    'majorelle-cabinet-marqueterie',
    9,
    'Cabinet à portes marquetées',
    'Louis Majorelle',
    'France',
    'vers 1910',
    'Marqueterie de bois et garnitures métalliques',
    '130,8 × 162,5 × 58,4 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1976.53. La provenance de l’exemplaire reste à établir.',
    'Sur les portes de ce meuble de rangement, le fil du bois et les courbes des placages composent un dessin abstrait caractéristique du mobilier Art nouveau de Nancy.',
    '/furniture/majorelle-cabinet.jpg',
    5500,
    8000,
    4000
  ),
  (
    'banc-bois-dore-attribue-majorelle',
    10,
    'Banc en bois doré',
    'Attribué à Louis Majorelle',
    'France',
    'vers 1900',
    'Bois doré ; brocart japonais sur le modèle de référence',
    '75 × 118,1 × 40,7 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1971.28. La provenance de l’exemplaire reste à établir.',
    'De légères courbes soulignent la longueur de l’assise. Le musée rapproche ce banc du mobilier de Majorelle et conserve une attribution prudente.',
    '/furniture/majorelle-bench.jpg',
    1800,
    2800,
    1200
  )
) as m(slug, display_order, title, designer, country, model_date, materials, dimensions,
       reference, note, image, low_eur, high_eur, start_eur)
where not exists (select 1 from public.artworks a where a.slug = m.slug)
order by m.display_order
on conflict (slug) do nothing;
