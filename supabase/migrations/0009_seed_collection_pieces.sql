-- Migration 0009: Seed two collector-owned pieces open to post-sale buyout offers & provenance trajectory

DO $$
DECLARE
  v_araman uuid;
  v_thomas uuid;
  v_lot7 uuid;
  v_lot8 uuid;
BEGIN
  SELECT id INTO v_araman FROM public.profiles WHERE id = '5d38a8d6-a3f0-426d-8d2c-6ae11d6f4a31';
  SELECT id INTO v_thomas FROM public.profiles WHERE id = '4bf90172-6091-4363-a3ab-199379b5a671';

  IF v_araman IS NULL THEN
    SELECT id INTO v_araman FROM public.profiles ORDER BY created_at ASC LIMIT 1;
  END IF;

  IF v_thomas IS NULL THEN
    v_thomas := v_araman;
  END IF;

  INSERT INTO public.artworks (
    slug,
    lot_number,
    auction_id,
    seller_id,
    seller_label,
    seller_location,
    curated_by,
    curator_name,
    title,
    artist_name,
    artist_dates,
    origin_country,
    school_movement,
    year_created,
    medium,
    dimensions,
    condition_report,
    provenance,
    curator_note,
    visual_palette,
    image_urls,
    estimate_low_eur,
    estimate_high_eur,
    starting_price_eur,
    reserve_price_eur,
    current_bid_eur,
    bids_count,
    status,
    ends_at,
    winner_id,
    owner_id,
    winning_bid_eur,
    last_sale_price_eur,
    open_to_offers,
    auction_round,
    closed_at
  )
  VALUES (
    'nicolae-tonitza-portrait-fillette-balcic',
    7,
    'b8cb6340-52b2-4b10-9198-4ef3db7b545b',
    NULL,
    'Collection particulière · Bucarest',
    'Bucarest, Roumanie',
    v_araman,
    'Arama · Direction curatoriale',
    'Fillette au ruban d''ocre à Balcic',
    'Nicolae Tonitza',
    '1886–1940',
    'Roumanie',
    'École de Balcic',
    'c. 1933',
    'Huile sur carton',
    '38 × 31 cm',
    'Très bel état de conservation, couche picturale intacte, vernis léger et homogène.',
    'Ancienne collection privée, Bucarest ; acquise aux enchères sur eyebrow puis conservée dans la collection du membre.',
    'Tonitza capte sur le bord de la mer Noire une douceur sourde et terrienne. Conservée aujourd''hui dans une collection privée parisienne, la pièce reste ouverte aux propositions sérieuses.',
    'bucharest-anemone',
    '{}',
    6500,
    9000,
    5200,
    6000,
    7800,
    7,
    'sold',
    now() - interval '5 days',
    v_araman,
    v_araman,
    7800,
    7800,
    true,
    1,
    now() - interval '5 days'
  )
  ON CONFLICT (slug) DO NOTHING;

  SELECT id INTO v_lot7
  FROM public.artworks
  WHERE slug = 'nicolae-tonitza-portrait-fillette-balcic';

  IF v_lot7 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.ownership_events WHERE artwork_id = v_lot7
  ) THEN
    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note, created_at)
    VALUES
      (
        v_lot7,
        'consigned',
        NULL,
        NULL,
        5200,
        'Sélectionnée et mise aux enchères sur eyebrow',
        now() - interval '12 days'
      ),
      (
        v_lot7,
        'auction_won',
        NULL,
        v_araman,
        7800,
        'Remportée aux enchères et ajoutée à une collection membre',
        now() - interval '5 days'
      );
  END IF;

  INSERT INTO public.artworks (
    slug,
    lot_number,
    auction_id,
    seller_id,
    seller_label,
    seller_location,
    curated_by,
    curator_name,
    title,
    artist_name,
    artist_dates,
    origin_country,
    school_movement,
    year_created,
    medium,
    dimensions,
    condition_report,
    provenance,
    curator_note,
    visual_palette,
    image_urls,
    estimate_low_eur,
    estimate_high_eur,
    starting_price_eur,
    reserve_price_eur,
    current_bid_eur,
    bids_count,
    status,
    ends_at,
    winner_id,
    owner_id,
    winning_bid_eur,
    last_sale_price_eur,
    open_to_offers,
    auction_round,
    closed_at
  )
  VALUES (
    'jozef-pankiewicz-nature-morte-cracovie',
    8,
    '38c48968-606e-4d81-a2f4-cb1552110052',
    NULL,
    'Atelier du Sud · Cracovie',
    'Cracovie, Pologne',
    v_araman,
    'Comité curatorial · Europe centrale',
    'Nature morte aux pêches et pichet gris, atelier de Cracovie',
    'Józef Pankiewicz',
    '1866–1940',
    'Pologne',
    'Jeune Pologne',
    'c. 1909',
    'Huile sur toile',
    '46 × 55 cm',
    'Toile d''origine sur châssis à clés, craquelures fines d''ancienneté, belle matière mate.',
    'Collection particulière, Cracovie ; adjugée sur eyebrow et conservée dans la collection actuelle du membre.',
    'Proche de Bonnard et des Nabis, Pankiewicz condense ici une retenue toute cracovienne : gris ardoise, touches dorées et velouté minéral.',
    'krakow-gold',
    '{}',
    4800,
    7200,
    3800,
    4500,
    5900,
    6,
    'sold',
    now() - interval '3 days',
    v_thomas,
    v_thomas,
    5900,
    5900,
    true,
    1,
    now() - interval '3 days'
  )
  ON CONFLICT (slug) DO NOTHING;

  SELECT id INTO v_lot8
  FROM public.artworks
  WHERE slug = 'jozef-pankiewicz-nature-morte-cracovie';

  IF v_lot8 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.ownership_events WHERE artwork_id = v_lot8
  ) THEN
    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note, created_at)
    VALUES
      (
        v_lot8,
        'consigned',
        NULL,
        NULL,
        3800,
        'Sélectionnée et mise aux enchères sur eyebrow',
        now() - interval '10 days'
      ),
      (
        v_lot8,
        'auction_won',
        NULL,
        v_thomas,
        5900,
        'Remportée aux enchères et ajoutée à une collection membre',
        now() - interval '3 days'
      );
  END IF;
END;
$$;
