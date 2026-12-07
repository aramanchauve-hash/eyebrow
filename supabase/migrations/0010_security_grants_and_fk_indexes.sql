-- Migration 0010: Revoke anon/public execute on authenticated SECURITY DEFINER RPCs and add FK covering indexes

REVOKE EXECUTE ON FUNCTION public.set_artwork_open_to_offers(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_buyout_offer(uuid, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.respond_buyout_offer(uuid, text, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.relist_owned_artwork(uuid, integer, integer, integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.set_artwork_open_to_offers(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_buyout_offer(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_buyout_offer(uuid, text, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relist_owned_artwork(uuid, integer, integer, integer) TO authenticated;

CREATE INDEX IF NOT EXISTS ownership_events_from_user_idx
  ON public.ownership_events (from_user_id);

CREATE INDEX IF NOT EXISTS ownership_events_to_user_idx
  ON public.ownership_events (to_user_id);
