-- Migration 0008: Elevated Vinted pivot — handles, public collections, buyout offers, ownership history & relisting

CREATE OR REPLACE FUNCTION public.slugify_handle(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    NULLIF(
      TRIM(BOTH '-' FROM
        regexp_replace(
          translate(
            lower(COALESCE(p_input, '')),
            'àáâãäåçèéêëìíîïñòóôõöùúûüýÿœæ',
            'aaaaaaceeeeiiiinooooouuuuyyoa'
          ),
          '[^a-z0-9]+',
          '-',
          'g'
        )
      ),
      ''
    ),
    'collectionneur'
  );
$$;

CREATE OR REPLACE FUNCTION public.generate_unique_username(
  p_seed text,
  p_exclude_id uuid DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_base text;
  v_candidate text;
  v_suffix integer := 1;
BEGIN
  v_base := public.slugify_handle(p_seed);
  v_candidate := v_base;

  WHILE EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE username = v_candidate
      AND (p_exclude_id IS NULL OR id <> p_exclude_id)
  ) LOOP
    v_suffix := v_suffix + 1;
    v_candidate := v_base || '-' || v_suffix::text;
  END LOOP;

  RETURN v_candidate;
END;
$$;

DO $$
DECLARE
  v_rec record;
  v_slug text;
BEGIN
  FOR v_rec IN
    SELECT id, display_name, username
    FROM public.profiles
    ORDER BY created_at ASC, id ASC
  LOOP
    IF v_rec.username IS NULL OR TRIM(v_rec.username) = '' THEN
      v_slug := public.generate_unique_username(v_rec.display_name, v_rec.id);
    ELSE
      v_slug := public.generate_unique_username(v_rec.username, v_rec.id);
    END IF;

    IF v_slug IS DISTINCT FROM v_rec.username THEN
      UPDATE public.profiles
      SET username = v_slug
      WHERE id = v_rec.id;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_admin boolean;
  v_assigned_role text;
  v_initial_reputation integer;
  v_display_name text;
  v_raw_username text;
  v_username text;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE role = 'admin'
  ) INTO v_has_admin;

  IF (NOT v_has_admin) OR lower(COALESCE(new.email, '')) = 'aramanchauve@gmail.com' THEN
    v_assigned_role := 'admin';
    v_initial_reputation := 100;
  ELSE
    v_assigned_role := 'collector';
    v_initial_reputation := 0;
  END IF;

  v_display_name := COALESCE(
    NULLIF(TRIM(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(COALESCE(new.email, 'Collectionneur'), '@', 1)
  );
  v_raw_username := NULLIF(TRIM(new.raw_user_meta_data ->> 'username'), '');
  v_username := public.generate_unique_username(COALESCE(v_raw_username, v_display_name), new.id);

  INSERT INTO public.profiles (id, display_name, username, location, role, reputation_score)
  VALUES (
    new.id,
    v_display_name,
    v_username,
    NULLIF(TRIM(new.raw_user_meta_data ->> 'location'), ''),
    v_assigned_role,
    v_initial_reputation
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

ALTER TABLE public.artworks
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS open_to_offers boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_sale_price_eur integer,
  ADD COLUMN IF NOT EXISTS auction_round integer NOT NULL DEFAULT 1;

ALTER TABLE public.bids
  ADD COLUMN IF NOT EXISTS auction_round integer NOT NULL DEFAULT 1;

UPDATE public.artworks
SET
  owner_id = COALESCE(owner_id, winner_id),
  last_sale_price_eur = COALESCE(last_sale_price_eur, winning_bid_eur)
WHERE status = 'sold'
  AND winner_id IS NOT NULL
  AND (owner_id IS NULL OR last_sale_price_eur IS NULL);

CREATE INDEX IF NOT EXISTS artworks_owner_status_idx
  ON public.artworks (owner_id, status);

CREATE INDEX IF NOT EXISTS artworks_open_offers_idx
  ON public.artworks (status, open_to_offers)
  WHERE status = 'sold';

CREATE INDEX IF NOT EXISTS bids_artwork_round_idx
  ON public.bids (artwork_id, auction_round, amount_eur DESC, created_at ASC);

CREATE TABLE IF NOT EXISTS public.ownership_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id uuid NOT NULL REFERENCES public.artworks(id),
  event_type text NOT NULL CHECK (event_type IN ('consigned', 'auction_won', 'buyout_accepted', 'relisted')),
  from_user_id uuid REFERENCES public.profiles(id),
  to_user_id uuid REFERENCES public.profiles(id),
  price_eur integer,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ownership_events_artwork_idx
  ON public.ownership_events (artwork_id, created_at DESC);

ALTER TABLE public.ownership_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ownership_events'
      AND policyname = 'Ownership history is publicly viewable'
  ) THEN
    CREATE POLICY "Ownership history is publicly viewable"
      ON public.ownership_events
      FOR SELECT
      USING (true);
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.buyout_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id uuid NOT NULL REFERENCES public.artworks(id),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id),
  seller_id uuid NOT NULL REFERENCES public.profiles(id),
  amount_eur integer NOT NULL CHECK (amount_eur > 0),
  counter_amount_eur integer CHECK (counter_amount_eur IS NULL OR counter_amount_eur > 0),
  message text,
  owner_note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'countered', 'accepted', 'declined', 'withdrawn', 'expired')),
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS buyout_offers_artwork_status_idx
  ON public.buyout_offers (artwork_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS buyout_offers_buyer_idx
  ON public.buyout_offers (buyer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS buyout_offers_seller_idx
  ON public.buyout_offers (seller_id, created_at DESC);

ALTER TABLE public.buyout_offers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'buyout_offers'
      AND policyname = 'Parties can view their buyout offers'
  ) THEN
    CREATE POLICY "Parties can view their buyout offers"
      ON public.buyout_offers
      FOR SELECT
      TO authenticated
      USING ((SELECT auth.uid()) = buyer_id OR (SELECT auth.uid()) = seller_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_owner_artwork_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_is_curator boolean;
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN new;
  END IF;

  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid AND role IN ('curator', 'admin')
  ) INTO v_is_curator;

  IF v_is_curator THEN
    RETURN new;
  END IF;

  IF old.owner_id IS DISTINCT FROM v_uid OR old.status <> 'sold' THEN
    RAISE EXCEPTION 'Modification non autorisée sur cette œuvre.';
  END IF;

  IF (to_jsonb(new) - 'open_to_offers') IS DISTINCT FROM (to_jsonb(old) - 'open_to_offers') THEN
    RAISE EXCEPTION 'Seul le statut ouvert aux offres peut être modifié directement.';
  END IF;

  RETURN new;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'artworks_owner_guard_trg'
      AND tgrelid = 'public.artworks'::regclass
  ) THEN
    CREATE TRIGGER artworks_owner_guard_trg
      BEFORE UPDATE ON public.artworks
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_owner_artwork_update();
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'artworks'
      AND policyname = 'Owners can toggle open_to_offers on owned pieces'
  ) THEN
    CREATE POLICY "Owners can toggle open_to_offers on owned pieces"
      ON public.artworks
      FOR UPDATE
      TO authenticated
      USING ((SELECT auth.uid()) = owner_id AND status = 'sold')
      WITH CHECK ((SELECT auth.uid()) = owner_id AND status = 'sold');
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'ownership_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ownership_events;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'buyout_offers'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.buyout_offers;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.place_bid(p_artwork_id uuid, p_amount_eur integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_min_bid integer;
  v_location text;
  v_bidder_label text;
  v_new_ends_at timestamptz;
  v_bid_id uuid;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise pour enchérir.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot introuvable.';
  END IF;

  IF v_artwork.status <> 'active' THEN
    RAISE EXCEPTION 'Cette pièce n''est pas ouverte aux enchères.';
  END IF;

  IF v_artwork.ends_at IS NOT NULL AND v_artwork.ends_at <= now() THEN
    RAISE EXCEPTION 'Cette enchère est clôturée.';
  END IF;

  IF (v_artwork.seller_id IS NOT NULL AND v_artwork.seller_id = v_uid)
     OR (v_artwork.owner_id IS NOT NULL AND v_artwork.owner_id = v_uid) THEN
    RAISE EXCEPTION 'Vous ne pouvez pas enchérir sur votre propre œuvre.';
  END IF;

  IF v_artwork.current_bid_eur IS NULL THEN
    v_min_bid := v_artwork.starting_price_eur;
  ELSE
    v_min_bid := v_artwork.current_bid_eur + GREATEST(50, (v_artwork.current_bid_eur / 20));
  END IF;

  IF p_amount_eur < v_min_bid THEN
    RAISE EXCEPTION 'Enchère insuffisante : le minimum requis est de % €.', v_min_bid;
  END IF;

  SELECT location INTO v_location
  FROM public.profiles
  WHERE id = v_uid;

  v_bidder_label := 'Collectionneur · ' || COALESCE(NULLIF(TRIM(v_location), ''), 'Europe');

  INSERT INTO public.bids (artwork_id, bidder_id, bidder_label, amount_eur, auction_round)
  VALUES (p_artwork_id, v_uid, v_bidder_label, p_amount_eur, v_artwork.auction_round)
  RETURNING id INTO v_bid_id;

  v_new_ends_at := v_artwork.ends_at;
  IF v_artwork.ends_at IS NOT NULL AND (v_artwork.ends_at - now()) < interval '2 minutes' THEN
    v_new_ends_at := now() + interval '2 minutes';
  END IF;

  UPDATE public.artworks
  SET
    current_bid_eur = p_amount_eur,
    bids_count = bids_count + 1,
    ends_at = v_new_ends_at
  WHERE id = p_artwork_id;

  RETURN jsonb_build_object(
    'bid_id', v_bid_id,
    'artwork_id', p_artwork_id,
    'amount_eur', p_amount_eur,
    'bidder_label', v_bidder_label,
    'bids_count', v_artwork.bids_count + 1,
    'ends_at', v_new_ends_at,
    'auction_round', v_artwork.auction_round
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.settle_artwork_lot(p_artwork_id uuid, p_force_by_curator boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_is_curator boolean;
  v_top_bid public.bids%rowtype;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pièce introuvable.';
  END IF;

  IF v_artwork.status IN ('sold', 'unsold') THEN
    RETURN jsonb_build_object(
      'status', v_artwork.status,
      'winner_id', v_artwork.winner_id,
      'owner_id', v_artwork.owner_id,
      'winning_bid_eur', v_artwork.winning_bid_eur,
      'already_closed', true
    );
  END IF;

  IF v_artwork.status <> 'active' THEN
    RAISE EXCEPTION 'Seule une enchère active peut être clôturée.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid
      AND role IN ('curator', 'admin')
  ) INTO v_is_curator;

  IF (v_artwork.ends_at IS NULL OR v_artwork.ends_at > now())
     AND NOT (p_force_by_curator AND v_is_curator) THEN
    RAISE EXCEPTION 'Cette enchère n''a pas encore atteint son heure de clôture.';
  END IF;

  SELECT * INTO v_top_bid
  FROM public.bids
  WHERE artwork_id = p_artwork_id
    AND auction_round = v_artwork.auction_round
  ORDER BY amount_eur DESC, created_at ASC
  LIMIT 1;

  IF FOUND
     AND (v_artwork.reserve_price_eur IS NULL OR v_top_bid.amount_eur >= v_artwork.reserve_price_eur) THEN
    UPDATE public.artworks
    SET
      status = 'sold',
      winner_id = v_top_bid.bidder_id,
      owner_id = v_top_bid.bidder_id,
      winning_bid_eur = v_top_bid.amount_eur,
      last_sale_price_eur = v_top_bid.amount_eur,
      open_to_offers = true,
      current_bid_eur = v_top_bid.amount_eur,
      closed_at = now(),
      ends_at = least(COALESCE(ends_at, now()), now())
    WHERE id = p_artwork_id;

    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
    VALUES (
      p_artwork_id,
      'auction_won',
      v_artwork.seller_id,
      v_top_bid.bidder_id,
      v_top_bid.amount_eur,
      'Acquise aux enchères sur eyebrow'
    );

    IF v_top_bid.bidder_id IS NOT NULL THEN
      UPDATE public.profiles
      SET reputation_score = reputation_score + 5
      WHERE id = v_top_bid.bidder_id;
    END IF;

    IF v_artwork.seller_id IS NOT NULL THEN
      UPDATE public.profiles
      SET reputation_score = reputation_score + 5
      WHERE id = v_artwork.seller_id;
    END IF;

    RETURN jsonb_build_object(
      'status', 'sold',
      'winner_id', v_top_bid.bidder_id,
      'owner_id', v_top_bid.bidder_id,
      'winning_bid_eur', v_top_bid.amount_eur,
      'already_closed', false
    );
  END IF;

  UPDATE public.artworks
  SET
    status = 'unsold',
    winner_id = NULL,
    winning_bid_eur = NULL,
    closed_at = now(),
    ends_at = least(COALESCE(ends_at, now()), now())
  WHERE id = p_artwork_id;

  RETURN jsonb_build_object(
    'status', 'unsold',
    'winner_id', NULL,
    'owner_id', v_artwork.owner_id,
    'winning_bid_eur', NULL,
    'already_closed', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_artwork_open_to_offers(p_artwork_id uuid, p_open boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_artwork public.artworks%rowtype;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pièce introuvable.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Seul le propriétaire actuel de cette pièce peut modifier ce réglage.';
  END IF;

  UPDATE public.artworks
  SET open_to_offers = COALESCE(p_open, false)
  WHERE id = p_artwork_id;

  RETURN jsonb_build_object(
    'artwork_id', p_artwork_id,
    'open_to_offers', COALESCE(p_open, false)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_buyout_offer(
  p_artwork_id uuid,
  p_amount_eur integer,
  p_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_offer_id uuid;
  v_clean_msg text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise pour proposer un rachat.';
  END IF;

  IF p_amount_eur IS NULL OR p_amount_eur < 100 THEN
    RAISE EXCEPTION 'Le montant proposé doit être d''au moins 100 €.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pièce introuvable.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS NULL THEN
    RAISE EXCEPTION 'Cette pièce n''est pas disponible pour une offre de rachat.';
  END IF;

  IF v_artwork.owner_id = v_uid THEN
    RAISE EXCEPTION 'Vous êtes déjà propriétaire de cette pièce.';
  END IF;

  IF NOT v_artwork.open_to_offers THEN
    RAISE EXCEPTION 'Le propriétaire ne souhaite pas recevoir d''offres de rachat pour le moment.';
  END IF;

  UPDATE public.buyout_offers
  SET
    status = 'withdrawn',
    responded_at = now()
  WHERE artwork_id = p_artwork_id
    AND buyer_id = v_uid
    AND status IN ('pending', 'countered');

  v_clean_msg := NULLIF(TRIM(COALESCE(p_message, '')), '');

  INSERT INTO public.buyout_offers (artwork_id, buyer_id, seller_id, amount_eur, message, status)
  VALUES (p_artwork_id, v_uid, v_artwork.owner_id, p_amount_eur, v_clean_msg, 'pending')
  RETURNING id INTO v_offer_id;

  RETURN jsonb_build_object(
    'offer_id', v_offer_id,
    'artwork_id', p_artwork_id,
    'buyer_id', v_uid,
    'seller_id', v_artwork.owner_id,
    'amount_eur', p_amount_eur,
    'status', 'pending'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_buyout_offer(
  p_offer_id uuid,
  p_action text,
  p_counter_amount_eur integer DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_offer public.buyout_offers%rowtype;
  v_artwork public.artworks%rowtype;
  v_final_price integer;
  v_clean_note text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.';
  END IF;

  SELECT * INTO v_offer
  FROM public.buyout_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Offre introuvable.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = v_offer.artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pièce introuvable.';
  END IF;

  v_clean_note := NULLIF(TRIM(COALESCE(p_note, '')), '');

  IF p_action = 'accept' THEN
    IF v_offer.seller_id <> v_uid THEN
      RAISE EXCEPTION 'Seul le propriétaire peut accepter cette offre.';
    END IF;
    IF v_offer.status <> 'pending' THEN
      RAISE EXCEPTION 'Cette offre n''est plus en attente.';
    END IF;
    IF v_artwork.status <> 'sold' OR v_artwork.owner_id <> v_uid THEN
      RAISE EXCEPTION 'La pièce n''est plus disponible pour un transfert.';
    END IF;

    v_final_price := v_offer.amount_eur;

    UPDATE public.buyout_offers
    SET
      status = 'accepted',
      owner_note = COALESCE(v_clean_note, owner_note),
      responded_at = now()
    WHERE id = v_offer.id;

    UPDATE public.buyout_offers
    SET
      status = 'expired',
      responded_at = now()
    WHERE artwork_id = v_offer.artwork_id
      AND id <> v_offer.id
      AND status IN ('pending', 'countered');

    UPDATE public.artworks
    SET
      owner_id = v_offer.buyer_id,
      winner_id = v_offer.buyer_id,
      winning_bid_eur = v_final_price,
      last_sale_price_eur = v_final_price,
      open_to_offers = false,
      closed_at = now()
    WHERE id = v_offer.artwork_id;

    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
    VALUES (
      v_offer.artwork_id,
      'buyout_accepted',
      v_offer.seller_id,
      v_offer.buyer_id,
      v_final_price,
      'Rachat direct conclu entre collectionneurs'
    );

    UPDATE public.profiles SET reputation_score = reputation_score + 5 WHERE id = v_offer.buyer_id;
    UPDATE public.profiles SET reputation_score = reputation_score + 5 WHERE id = v_offer.seller_id;

    RETURN jsonb_build_object(
      'offer_id', v_offer.id,
      'status', 'accepted',
      'price_eur', v_final_price,
      'new_owner_id', v_offer.buyer_id
    );

  ELSIF p_action = 'accept_counter' THEN
    IF v_offer.buyer_id <> v_uid THEN
      RAISE EXCEPTION 'Seul l''acheteur peut accepter cette contre-offre.';
    END IF;
    IF v_offer.status <> 'countered' OR v_offer.counter_amount_eur IS NULL THEN
      RAISE EXCEPTION 'Aucune contre-offre active à accepter.';
    END IF;
    IF v_artwork.status <> 'sold' OR v_artwork.owner_id <> v_offer.seller_id THEN
      RAISE EXCEPTION 'La pièce n''est plus disponible pour ce rachat.';
    END IF;

    v_final_price := v_offer.counter_amount_eur;

    UPDATE public.buyout_offers
    SET
      status = 'accepted',
      responded_at = now()
    WHERE id = v_offer.id;

    UPDATE public.buyout_offers
    SET
      status = 'expired',
      responded_at = now()
    WHERE artwork_id = v_offer.artwork_id
      AND id <> v_offer.id
      AND status IN ('pending', 'countered');

    UPDATE public.artworks
    SET
      owner_id = v_offer.buyer_id,
      winner_id = v_offer.buyer_id,
      winning_bid_eur = v_final_price,
      last_sale_price_eur = v_final_price,
      open_to_offers = false,
      closed_at = now()
    WHERE id = v_offer.artwork_id;

    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
    VALUES (
      v_offer.artwork_id,
      'buyout_accepted',
      v_offer.seller_id,
      v_offer.buyer_id,
      v_final_price,
      'Contre-offre acceptée entre collectionneurs'
    );

    UPDATE public.profiles SET reputation_score = reputation_score + 5 WHERE id = v_offer.buyer_id;
    UPDATE public.profiles SET reputation_score = reputation_score + 5 WHERE id = v_offer.seller_id;

    RETURN jsonb_build_object(
      'offer_id', v_offer.id,
      'status', 'accepted',
      'price_eur', v_final_price,
      'new_owner_id', v_offer.buyer_id
    );

  ELSIF p_action = 'counter' THEN
    IF v_offer.seller_id <> v_uid THEN
      RAISE EXCEPTION 'Seul le propriétaire peut faire une contre-offre.';
    END IF;
    IF v_offer.status <> 'pending' THEN
      RAISE EXCEPTION 'Seule une offre en attente peut recevoir une contre-offre.';
    END IF;
    IF p_counter_amount_eur IS NULL OR p_counter_amount_eur < 100 THEN
      RAISE EXCEPTION 'La contre-offre doit être d''au moins 100 €.';
    END IF;

    UPDATE public.buyout_offers
    SET
      status = 'countered',
      counter_amount_eur = p_counter_amount_eur,
      owner_note = COALESCE(v_clean_note, owner_note),
      responded_at = now()
    WHERE id = v_offer.id;

    RETURN jsonb_build_object(
      'offer_id', v_offer.id,
      'status', 'countered',
      'counter_amount_eur', p_counter_amount_eur
    );

  ELSIF p_action = 'decline' THEN
    IF v_offer.seller_id <> v_uid THEN
      RAISE EXCEPTION 'Seul le propriétaire peut décliner cette offre.';
    END IF;
    IF v_offer.status NOT IN ('pending', 'countered') THEN
      RAISE EXCEPTION 'Cette offre est déjà clôturée.';
    END IF;

    UPDATE public.buyout_offers
    SET
      status = 'declined',
      owner_note = COALESCE(v_clean_note, owner_note),
      responded_at = now()
    WHERE id = v_offer.id;

    RETURN jsonb_build_object(
      'offer_id', v_offer.id,
      'status', 'declined'
    );

  ELSIF p_action = 'withdraw' THEN
    IF v_offer.buyer_id <> v_uid THEN
      RAISE EXCEPTION 'Seul l''acheteur peut retirer cette offre.';
    END IF;
    IF v_offer.status NOT IN ('pending', 'countered') THEN
      RAISE EXCEPTION 'Cette offre ne peut plus être retirée.';
    END IF;

    UPDATE public.buyout_offers
    SET
      status = 'withdrawn',
      responded_at = now()
    WHERE id = v_offer.id;

    RETURN jsonb_build_object(
      'offer_id', v_offer.id,
      'status', 'withdrawn'
    );
  END IF;

  RAISE EXCEPTION 'Action non reconnue : %.', p_action;
END;
$$;

CREATE OR REPLACE FUNCTION public.relist_owned_artwork(
  p_artwork_id uuid,
  p_starting_price_eur integer,
  p_reserve_price_eur integer DEFAULT NULL,
  p_duration_days integer DEFAULT 7
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_artwork public.artworks%rowtype;
  v_owner_name text;
  v_owner_location text;
  v_new_ends_at timestamptz;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise.';
  END IF;

  IF p_starting_price_eur IS NULL OR p_starting_price_eur < 100 THEN
    RAISE EXCEPTION 'Le prix de départ doit être d''au moins 100 €.';
  END IF;

  IF p_reserve_price_eur IS NOT NULL AND p_reserve_price_eur < p_starting_price_eur THEN
    RAISE EXCEPTION 'Le prix de réserve doit être supérieur ou égal au prix de départ.';
  END IF;

  IF p_duration_days IS NULL OR p_duration_days < 1 OR p_duration_days > 30 THEN
    RAISE EXCEPTION 'La durée doit être comprise entre 1 et 30 jours.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pièce introuvable.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Seul le propriétaire actuel peut remettre cette pièce aux enchères.';
  END IF;

  SELECT display_name, location
  INTO v_owner_name, v_owner_location
  FROM public.profiles
  WHERE id = v_uid;

  UPDATE public.buyout_offers
  SET
    status = 'expired',
    responded_at = now()
  WHERE artwork_id = p_artwork_id
    AND status IN ('pending', 'countered');

  v_new_ends_at := now() + make_interval(days => p_duration_days);

  UPDATE public.artworks
  SET
    status = 'active',
    seller_id = v_uid,
    seller_label = COALESCE(NULLIF(TRIM(v_owner_name), ''), seller_label),
    seller_location = COALESCE(NULLIF(TRIM(v_owner_location), ''), seller_location),
    starting_price_eur = p_starting_price_eur,
    reserve_price_eur = p_reserve_price_eur,
    current_bid_eur = NULL,
    bids_count = 0,
    winner_id = NULL,
    winning_bid_eur = NULL,
    closed_at = NULL,
    open_to_offers = false,
    auction_round = v_artwork.auction_round + 1,
    ends_at = v_new_ends_at
  WHERE id = p_artwork_id;

  INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
  VALUES (
    p_artwork_id,
    'relisted',
    v_uid,
    NULL,
    p_starting_price_eur,
    'Remise aux enchères depuis une collection membre'
  );

  RETURN jsonb_build_object(
    'artwork_id', p_artwork_id,
    'status', 'active',
    'auction_round', v_artwork.auction_round + 1,
    'starting_price_eur', p_starting_price_eur,
    'ends_at', v_new_ends_at
  );
END;
$$;

GRANT SELECT ON public.ownership_events TO anon, authenticated;
GRANT SELECT ON public.buyout_offers TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_artwork_open_to_offers(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_buyout_offer(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_buyout_offer(uuid, text, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relist_owned_artwork(uuid, integer, integer, integer) TO authenticated;
