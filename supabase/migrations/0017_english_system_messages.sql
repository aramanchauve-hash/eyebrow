-- English defaults and generated aliases. Keep profile names, submitted descriptions
-- and all transaction identifiers, amounts, timestamps and status codes intact.
alter table public.profiles alter column display_name set default 'Collector';
alter table public.artworks alter column seller_label set default 'Private collection';
alter table public.artworks alter column curator_name set default 'eyebrow curatorial committee';
alter table public.bids alter column bidder_label set default 'Collector';
alter table public.auctions alter column curator_role set default 'Founding curator';

-- The signup trigger only fell back to this literal for users with neither a name nor an email.
update public.profiles p
set display_name = 'Collector'
from auth.users u
where u.id = p.id and p.display_name = 'Collectionneur'
  and u.email is null and nullif(trim(u.raw_user_meta_data ->> 'display_name'), '') is null;

update public.artworks set seller_label = 'Private collection'
where auction_round = 1 and seller_label = 'Collection particulière';
update public.artworks set curator_name = 'eyebrow curatorial committee'
where curator_name = 'Comité curatorial eyebrow' and curated_by is null;
update public.auctions set curator_role = 'Founding curator'
where curator_role = 'Curateur fondateur' and curator_id is null;

-- Preserve the member's original display-name suffix, including accents and case.
update public.artworks
set seller_label = 'Private collection · ' || substr(seller_label, length('Collection particulière · ') + 1)
where auction_round = 1 and seller_id is not null and starts_with(seller_label, 'Collection particulière · ');

-- The original public demo bids have no account. Match the lot, amount and original
-- alias before translating their city, so an imported bid or a renamed bidder is unaffected.
with demo_bids(slug, amount, original, english) as (values
  ('nicolae-grigorescu-clairiere-campina', 3000, 'Collectionneur · Vienne', 'Collector · Vienna'),
  ('nicolae-grigorescu-clairiere-campina', 3250, 'Collectionneur · Paris', 'Collector · Paris'),
  ('nicolae-grigorescu-clairiere-campina', 3500, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('nicolae-grigorescu-clairiere-campina', 3700, 'Collectionneur · Paris', 'Collector · Paris'),
  ('nicolae-grigorescu-clairiere-campina', 3900, 'Collectionneur · Genève', 'Collector · Geneva'),
  ('nicolae-grigorescu-clairiere-campina', 4100, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('ion-andreescu-chemin-hiver-buzau', 4800, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('ion-andreescu-chemin-hiver-buzau', 5150, 'Collectionneur · Zurich', 'Collector · Zurich'),
  ('ion-andreescu-chemin-hiver-buzau', 5600, 'Collectionneur · Paris', 'Collector · Paris'),
  ('ion-andreescu-chemin-hiver-buzau', 6000, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('ion-andreescu-chemin-hiver-buzau', 6400, 'Collectionneur · Genève', 'Collector · Geneva'),
  ('stefan-luchian-anemones-pot-vernisse', 3600, 'Collectionneur · Paris', 'Collector · Paris'),
  ('stefan-luchian-anemones-pot-vernisse', 3950, 'Collectionneur · Londres', 'Collector · London'),
  ('stefan-luchian-anemones-pot-vernisse', 4400, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('stefan-luchian-anemones-pot-vernisse', 4900, 'Collectionneur · Paris', 'Collector · Paris'),
  ('theodor-aman-interieur-atelier-bucarest', 900, 'Collectionneur · Vienne', 'Collector · Vienna'),
  ('theodor-aman-interieur-atelier-bucarest', 1100, 'Collectionneur · Lyon', 'Collector · Lyon'),
  ('theodor-aman-interieur-atelier-bucarest', 1350, 'Collectionneur · Bucarest', 'Collector · Bucharest'),
  ('jozef-mehoffer-etude-vitrail-ailee', 2200, 'Collectionneur · Cracovie', 'Collector · Kraków'),
  ('jozef-mehoffer-etude-vitrail-ailee', 2650, 'Collectionneur · Varsovie', 'Collector · Warsaw'),
  ('jozef-mehoffer-etude-vitrail-ailee', 3100, 'Collectionneur · Vienne', 'Collector · Vienna'),
  ('jan-preisler-cavaliers-crepuscule', 1900, 'Collectionneur · Prague', 'Collector · Prague'),
  ('jan-preisler-cavaliers-crepuscule', 2200, 'Collectionneur · Munich', 'Collector · Munich'),
  ('jan-preisler-cavaliers-crepuscule', 2550, 'Collectionneur · Prague', 'Collector · Prague')
)
update public.bids b set bidder_label = d.english
from demo_bids d
join public.artworks a on a.slug = d.slug
where b.artwork_id = a.id and b.bidder_id is null
  and b.auction_round = 1 and b.amount_eur = d.amount and b.bidder_label = d.original;

-- The bidding RPC generates aliases for signed-in accounts. Its location suffix
-- comes from the user's profile and stays as entered at the time of the bid.
update public.bids
set bidder_label = 'Collector · ' || substr(bidder_label, length('Collectionneur · ') + 1)
where bidder_id is not null and starts_with(bidder_label, 'Collectionneur · ');
update public.bids set bidder_label = 'Collector' where bidder_label = 'Collectionneur';

-- Translate only exact notes produced by marketplace RPCs or the two original demo lots.
-- Buyer messages, counteroffer notes, profile handles and relationship IDs remain unchanged.
with messages(event_type, original, english) as (values
  ('auction_won', 'Acquise aux enchères sur eyebrow', 'Won at auction on eyebrow'),
  ('buyout_accepted', 'Rachat direct conclu entre collectionneurs', 'Buyout offer accepted'),
  ('buyout_accepted', 'Contre-offre acceptée entre collectionneurs', 'Counteroffer accepted'),
  ('relisted', 'Remise aux enchères depuis une collection membre', 'Relisted from a member’s collection')
)
update public.ownership_events e set note = m.english
from messages m where e.event_type = m.event_type and e.note = m.original;

with messages(event_type, original, english) as (values
  ('consigned', 'Sélectionnée et mise aux enchères sur eyebrow', 'Selected and listed for auction on eyebrow'),
  ('auction_won', 'Remportée aux enchères et ajoutée à une collection membre', 'Won at auction and added to a member’s collection')
)
update public.ownership_events e set note = m.english
from public.artworks a, messages m
where a.id = e.artwork_id and a.slug in (
  'nicolae-tonitza-portrait-fillette-balcic', 'jozef-pankiewicz-nature-morte-cracovie'
) and e.event_type = m.event_type and e.note = m.original;

-- CREATE OR REPLACE preserves the grants on the existing marketplace signatures.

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
    'collector'
  );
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
    split_part(COALESCE(new.email, 'Collector'), '@', 1)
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
    RAISE EXCEPTION 'Sign in to continue.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid AND role IN ('curator', 'admin')
  ) INTO v_is_curator;

  IF v_is_curator THEN
    RETURN new;
  END IF;

  IF old.owner_id IS DISTINCT FROM v_uid OR old.status <> 'sold' THEN
    RAISE EXCEPTION 'You cannot change this lot.';
  END IF;

  IF (to_jsonb(new) - 'open_to_offers') IS DISTINCT FROM (to_jsonb(old) - 'open_to_offers') THEN
    RAISE EXCEPTION 'Only the open-to-offers setting can be changed directly.';
  END IF;

  RETURN new;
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
    RAISE EXCEPTION 'Sign in to continue.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the current owner can change this setting.';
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
    RAISE EXCEPTION 'Sign in to make a buyout offer.';
  END IF;

  IF p_amount_eur IS NULL OR p_amount_eur < 100 THEN
    RAISE EXCEPTION 'The minimum offer is €100.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = p_artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
  END IF;

  IF v_artwork.status <> 'sold' OR v_artwork.owner_id IS NULL THEN
    RAISE EXCEPTION 'This lot is unavailable for buyout offers.';
  END IF;

  IF v_artwork.owner_id = v_uid THEN
    RAISE EXCEPTION 'You already own this lot.';
  END IF;

  IF NOT v_artwork.open_to_offers THEN
    RAISE EXCEPTION 'The owner is not accepting buyout offers.';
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
    RAISE EXCEPTION 'Sign in to continue.';
  END IF;

  SELECT * INTO v_offer
  FROM public.buyout_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Offer not found.';
  END IF;

  SELECT * INTO v_artwork
  FROM public.artworks
  WHERE id = v_offer.artwork_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lot not found.';
  END IF;

  v_clean_note := NULLIF(TRIM(COALESCE(p_note, '')), '');

  IF p_action = 'accept' THEN
    IF v_offer.seller_id <> v_uid THEN
      RAISE EXCEPTION 'Only the owner can accept this offer.';
    END IF;
    IF v_offer.status <> 'pending' THEN
      RAISE EXCEPTION 'This offer is no longer pending.';
    END IF;
    IF v_artwork.status <> 'sold' OR v_artwork.owner_id <> v_uid THEN
      RAISE EXCEPTION 'This lot is no longer available for transfer.';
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
      'Buyout offer accepted'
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
      RAISE EXCEPTION 'Only the buyer can accept this counteroffer.';
    END IF;
    IF v_offer.status <> 'countered' OR v_offer.counter_amount_eur IS NULL THEN
      RAISE EXCEPTION 'There is no active counteroffer to accept.';
    END IF;
    IF v_artwork.status <> 'sold' OR v_artwork.owner_id <> v_offer.seller_id THEN
      RAISE EXCEPTION 'This lot is no longer available for this buyout.';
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
      'Counteroffer accepted'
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
      RAISE EXCEPTION 'Only the owner can make a counteroffer.';
    END IF;
    IF v_offer.status <> 'pending' THEN
      RAISE EXCEPTION 'Only a pending offer can receive a counteroffer.';
    END IF;
    IF p_counter_amount_eur IS NULL OR p_counter_amount_eur < 100 THEN
      RAISE EXCEPTION 'The minimum counteroffer is €100.';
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
      RAISE EXCEPTION 'Only the owner can decline this offer.';
    END IF;
    IF v_offer.status NOT IN ('pending', 'countered') THEN
      RAISE EXCEPTION 'This offer has already closed.';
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
      RAISE EXCEPTION 'Only the buyer can withdraw this offer.';
    END IF;
    IF v_offer.status NOT IN ('pending', 'countered') THEN
      RAISE EXCEPTION 'This offer can no longer be withdrawn.';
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

  RAISE EXCEPTION 'Unknown offer action: %.', p_action;
END;
$$;

create or replace function public.close_auction_sale(
  p_auction_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_is_curator boolean;
  v_lot_id uuid;
  v_result jsonb;
  v_sold_count integer := 0;
  v_unsold_count integer := 0;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Sign in to continue.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_uid
      and role in ('curator', 'admin')
  ) into v_is_curator;

  if not v_is_curator then
    raise exception 'Only curators and administrators have access.';
  end if;

  update public.auctions
  set
    status = 'ended',
    ends_at = least(ends_at, now())
  where id = p_auction_id;

  if not found then
    raise exception 'Auction not found.';
  end if;

  for v_lot_id in
    select id from public.artworks
    where auction_id = p_auction_id
      and status = 'active'
  loop
    v_result := public.settle_artwork_lot(v_lot_id, true);
    if v_result ->> 'status' = 'sold' then
      v_sold_count := v_sold_count + 1;
    else
      v_unsold_count := v_unsold_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'auction_id', p_auction_id,
    'sold_count', v_sold_count,
    'unsold_count', v_unsold_count
  );
end;
$$;

create or replace function public.set_member_role(
  p_target_user_id uuid,
  p_new_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_is_admin boolean;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Sign in to continue.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = v_uid
      and role = 'admin'
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'Only an administrator can change member roles.';
  end if;

  if p_new_role not in ('collector', 'curator', 'admin') then
    raise exception 'Invalid role.';
  end if;

  if p_target_user_id = v_uid and p_new_role <> 'admin' then
    raise exception 'You cannot remove your own administrator role.';
  end if;

  update public.profiles
  set
    role = p_new_role,
    reputation_score = greatest(
      reputation_score,
      case when p_new_role in ('curator', 'admin') then 50 else reputation_score end
    )
  where id = p_target_user_id;

  if not found then
    raise exception 'Member not found.';
  end if;

  return jsonb_build_object(
    'user_id', p_target_user_id,
    'role', p_new_role
  );
end;
$$;
