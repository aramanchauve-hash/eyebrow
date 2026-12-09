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
    11,
    'horta-chaise-acajou',
    'Chaise en acajou',
    'Victor Horta',
    'Belgique',
    'vers 1900',
    'Acajou',
    '95,6 × 48 × 52,1 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1984.160. La provenance de l’exemplaire reste à établir.',
    'Les lignes du dossier se prolongent dans les pieds arrière. Sur ce siège de Victor Horta, le dessin de la structure donne au bois son mouvement.',
    '/furniture/horta-chair.jpg',
    2600,
    4500,
    2000
  ),
  (
    12,
    'seymour-bureau-a-rideaux',
    'Bureau à rideaux coulissants',
    'John et Thomas Seymour',
    'États-Unis',
    'vers 1800',
    'Acajou, poignées en laiton et émail',
    '105,4 × 96 × 49,9 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1987.11. La provenance de l’exemplaire reste à établir.',
    'Dans ce petit bureau de Boston, deux rideaux de fines lattes coulissent devant les rangements. Leur mouvement contraste avec la géométrie rectiligne du meuble.',
    '/furniture/seymour-tambour-desk.jpg',
    3500,
    5500,
    2500
  ),
  (
    13,
    'boulle-cabinet-au-perroquet',
    'Cabinet à décor de perroquet',
    'André-Charles Boulle',
    'France',
    'vers 1690',
    'Ébène, marqueterie de métal et d’écaille de tortue',
    '101,3 × 117,6 × 50 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Cleveland Museum of Art, inv. 1949.539. La provenance de l’exemplaire reste à établir.',
    'Un perroquet se détache sur le panneau central. Les motifs de métal incrustés dans l’écaille animent la façade sombre du cabinet.',
    '/furniture/boulle-cabinet.jpg',
    18000,
    30000,
    14000
  ),
  (
    14,
    'dresser-fauteuil-elephant',
    'Fauteuil « Elephant »',
    'Christopher Dresser',
    'Royaume-Uni',
    'vers 1880',
    'Acajou noirci, décor incisé et peint',
    '75 × 64,8 × 43,2 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Metropolitan Museum of Art, inv. 2024.167. La provenance de l’exemplaire reste à établir.',
    'Dresser a dessiné ce fauteuil pour l’Art Furnishers’ Alliance. Le musée attribue avec réserve sa fabrication à William Booty.',
    '/furniture/dresser-elephant-armchair.jpg',
    3200,
    4800,
    2400
  ),
  (
    15,
    'furness-pabst-cabinet-vitre',
    'Cabinet vitré en noyer et érable',
    'Attribué à Frank Furness (dessin) et à Daniel Pabst (réalisation)',
    'États-Unis',
    'vers 1873–1876',
    'Noyer, érable, pin blanc et verre',
    '243,8 × 106,7 × 50,8 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Metropolitan Museum of Art, inv. 1985.116. La provenance de l’exemplaire reste à établir.',
    'Haut de plus de deux mètres, ce cabinet associe plusieurs essences de bois au verre. Le musée distingue le dessin, attribué à Furness, de l’exécution, attribuée à Pabst.',
    '/furniture/pabst-furness-cabinet.jpg',
    6000,
    9500,
    4500
  ),
  (
    16,
    'godwin-table-appoint-noyer',
    'Table d’appoint en noyer',
    'Edward William Godwin',
    'Royaume-Uni',
    'vers 1872',
    'Noyer et laiton doré',
    '74,8 × 40,6 × 81,6 cm (exemplaire de référence)',
    'Modèle de référence documenté par le Metropolitan Museum of Art, inv. 1991.87. La provenance de l’exemplaire reste à établir.',
    'Godwin associe le noyer au laiton doré dans cette table d’appoint. Son format étroit permet de lire la construction du piètement de profil.',
    '/furniture/godwin-side-table.jpg',
    1300,
    2200,
    950
  )
) as m(display_order, slug, title, designer, country, model_date, materials, dimensions,
       reference, note, image, low_eur, high_eur, start_eur)
where not exists (select 1 from public.artworks a where a.slug = m.slug)
order by m.display_order
on conflict (slug) do nothing;
