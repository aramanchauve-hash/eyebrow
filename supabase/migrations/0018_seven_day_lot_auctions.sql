-- Each new auction round has a server-assigned start and an exact 168-hour term.
-- NULL identifies a pre-existing or unopened auction round.
-- Do not infer an opening time for auctions already in progress or settled.
alter table public.artworks add column if not exists opened_at timestamptz;
revoke insert (opened_at), update (opened_at) on public.artworks from anon, authenticated;

create or replace function eyebrow_private.set_lot_auction_window()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'UPDATE' then
    if new.auction_round <> old.auction_round then
      -- The owner relisting RPC advances the round and clears the previous result atomically.
      if old.status <> 'sold' or new.status <> 'active'
         or new.auction_round <> old.auction_round + 1 then
        raise exception 'A new auction round can only start when a sold lot is relisted.';
      end if;
    else
      if old.status in ('sold', 'unsold') and new.status = 'active' then
        raise exception 'Relisting a closed lot requires a new auction round.';
      end if;
      new.opened_at := old.opened_at;
      if old.opened_at is not null then
        if old.status = 'active' and new.status <> 'active' and old.ends_at > clock_timestamp() then
          raise exception 'This lot has not reached its closing time.';
        end if;
        if old.status <> 'active' and new.status = 'active' then
          raise exception 'This auction round has already closed.';
        end if;
        new.ends_at := old.ends_at;
        return new;
      end if;
      if old.status = 'active' then
        -- Honor the original terms of a legacy auction until it closes.
        return new;
      end if;
    end if;
  end if;

  new.opened_at := null;
  if new.status = 'active' then
    new.opened_at := clock_timestamp();
    -- Hours measure elapsed time even across a daylight-saving transition.
    new.ends_at := new.opened_at + interval '168 hours';
  elsif new.status in ('pending_curation', 'approved', 'rejected') then
    new.ends_at := null;
  end if;
  return new;
end;
$$;
revoke all on function eyebrow_private.set_lot_auction_window() from public, anon, authenticated;

create or replace trigger set_lot_auction_window
  before insert or update of status, auction_round, opened_at, ends_at on public.artworks
  for each row execute function eyebrow_private.set_lot_auction_window();

CREATE OR REPLACE FUNCTION public.place_bid(p_artwork_id uuid, p_amount_eur integer, p_expected_round integer)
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
  v_now timestamptz;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to place a bid.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
  END IF;

  IF p_expected_round IS NOT NULL AND p_expected_round <> v_artwork.auction_round THEN
    RAISE EXCEPTION 'This lot has been relisted. Refresh the page before placing a bid.';
  END IF;

  IF v_artwork.status <> 'active' THEN
    RAISE EXCEPTION 'This lot is not open for bidding.';
  END IF;

  -- Read the clock after acquiring the lot lock, including any wait for another bid.
  v_now := clock_timestamp();
  IF v_artwork.ends_at IS NOT NULL AND v_artwork.ends_at <= v_now THEN
    RAISE EXCEPTION 'Bidding has closed.';
  END IF;

  IF (v_artwork.seller_id IS NOT NULL AND v_artwork.seller_id = v_uid)
     OR (v_artwork.owner_id IS NOT NULL AND v_artwork.owner_id = v_uid) THEN
    RAISE EXCEPTION 'You cannot bid on your own lot.';
  END IF;

  IF v_artwork.current_bid_eur IS NULL THEN
    v_min_bid := v_artwork.starting_price_eur;
  ELSE
    v_min_bid := v_artwork.current_bid_eur + GREATEST(50, (v_artwork.current_bid_eur / 20));
  END IF;

  IF p_amount_eur < v_min_bid THEN
    RAISE EXCEPTION 'The minimum bid is €%.', v_min_bid;
  END IF;

  SELECT location INTO v_location
  FROM public.profiles
  WHERE id = v_uid;

  v_bidder_label := 'Collector · ' || COALESCE(NULLIF(TRIM(v_location), ''), 'Europe');

  INSERT INTO public.bids (artwork_id, bidder_id, bidder_label, amount_eur, auction_round)
  VALUES (p_artwork_id, v_uid, v_bidder_label, p_amount_eur, v_artwork.auction_round)
  RETURNING id INTO v_bid_id;

  v_new_ends_at := v_artwork.ends_at;
  -- Only legacy rounds retain their two-minute anti-sniping extension.
  IF v_artwork.opened_at IS NULL AND v_artwork.ends_at - v_now < interval '2 minutes' THEN
    v_new_ends_at := v_now + interval '2 minutes';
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

REVOKE ALL ON FUNCTION public.place_bid(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(uuid, integer, integer) TO authenticated;

-- Existing clients that do not send a round still use the same guarded bid logic.
CREATE OR REPLACE FUNCTION public.place_bid(p_artwork_id uuid, p_amount_eur integer)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.place_bid(p_artwork_id, p_amount_eur, NULL::integer);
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
  v_now timestamptz;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to continue.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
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
    RAISE EXCEPTION 'Only an active lot can be closed.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid
      AND role IN ('curator', 'admin')
  ) INTO v_is_curator;

  v_now := clock_timestamp();
  IF (v_artwork.ends_at IS NULL OR v_artwork.ends_at > v_now)
     AND NOT (v_artwork.opened_at IS NULL AND coalesce(p_force_by_curator, false) AND v_is_curator) THEN
    RAISE EXCEPTION 'This lot has not reached its closing time.';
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
      closed_at = v_now,
      ends_at = least(COALESCE(ends_at, v_now), v_now)
    WHERE id = p_artwork_id;

    INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
    VALUES (
      p_artwork_id,
      'auction_won',
      v_artwork.seller_id,
      v_top_bid.bidder_id,
      v_top_bid.amount_eur,
      'Won at auction on eyebrow'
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
    closed_at = v_now,
    ends_at = least(COALESCE(ends_at, v_now), v_now)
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
    RAISE EXCEPTION 'Sign in to continue.';
  END IF;

  IF p_starting_price_eur IS NULL OR p_starting_price_eur < 100 THEN
    RAISE EXCEPTION 'The starting price must be at least €100.';
  END IF;

  IF p_reserve_price_eur IS NOT NULL AND p_reserve_price_eur < p_starting_price_eur THEN
    RAISE EXCEPTION 'The reserve must be at least the starting price.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the current owner can relist this lot.';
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

  -- Keep p_duration_days in the public API for old clients. Every new round now runs 168 hours.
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
    auction_round = v_artwork.auction_round + 1
  WHERE id = p_artwork_id
  RETURNING ends_at INTO v_new_ends_at;

  INSERT INTO public.ownership_events (artwork_id, event_type, from_user_id, to_user_id, price_eur, note)
  VALUES (
    p_artwork_id,
    'relisted',
    v_uid,
    NULL,
    p_starting_price_eur,
    'Relisted from a member’s collection'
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
