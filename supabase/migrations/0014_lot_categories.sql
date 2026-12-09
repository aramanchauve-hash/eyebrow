alter table public.artworks
  add column if not exists category text
    check (category in ('furniture', 'objects', 'curiosities', 'memorabilia', 'art', 'other'));

-- An existing seller may already occupy a sample slug. Identify the published
-- samples with their creator or reference image before classifying them.
update public.artworks a set category = 'furniture'
from (values
  ('guimard-chaise-poirier', '/furniture/guimard-chair.jpg'),
  ('bugatti-table-a-the', '/furniture/bugatti-tea-table.jpg'),
  ('majorelle-cabinet-marqueterie', '/furniture/majorelle-cabinet.jpg'),
  ('banc-bois-dore-attribue-majorelle', '/furniture/majorelle-bench.jpg'),
  ('horta-chaise-acajou', '/furniture/horta-chair.jpg'),
  ('seymour-bureau-a-rideaux', '/furniture/seymour-tambour-desk.jpg'),
  ('boulle-cabinet-au-perroquet', '/furniture/boulle-cabinet.jpg'),
  ('dresser-fauteuil-elephant', '/furniture/dresser-elephant-armchair.jpg'),
  ('furness-pabst-cabinet-vitre', '/furniture/pabst-furness-cabinet.jpg'),
  ('godwin-table-appoint-noyer', '/furniture/godwin-side-table.jpg')
) as seed(slug, image)
where a.slug = seed.slug and seed.image = any(a.image_urls)
  and a.seller_id is null and a.owner_id is null and a.category is null;

update public.artworks a set category = 'art'
from (values
  ('nicolae-grigorescu-clairiere-campina', 'Nicolae Grigorescu'),
  ('ion-andreescu-chemin-hiver-buzau', 'Ion Andreescu'),
  ('stefan-luchian-anemones-pot-vernisse', 'Ștefan Luchian'),
  ('theodor-aman-interieur-atelier-bucarest', 'Theodor Aman'),
  ('jozef-mehoffer-etude-vitrail-ailee', 'Józef Mehoffer'),
  ('jan-preisler-cavaliers-crepuscule', 'Jan Preisler'),
  ('nicolae-tonitza-portrait-fillette-balcic', 'Nicolae Tonitza'),
  ('jozef-pankiewicz-nature-morte-cracovie', 'Józef Pankiewicz')
) as seed(slug, creator)
where a.slug = seed.slug and a.artist_name = seed.creator and a.category is null;

update public.artworks set category = 'other' where category is null;
alter table public.artworks
  alter column category set default 'other',
  alter column category set not null;

grant insert (category) on public.artworks to authenticated;
