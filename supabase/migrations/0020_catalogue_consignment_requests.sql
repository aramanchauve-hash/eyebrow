-- Once installed, this view is the public record of which requests are open.
create or replace view public.catalogue_consignment_requests
with (security_invoker = true)
as
select id, slug
from public.artworks
where status = 'approved'
  and seller_id is null
  and seller_label = 'Seeking consignment';

-- A hosted database may grant broad privileges on new views by default.
revoke all on public.catalogue_consignment_requests from public, anon, authenticated;
grant select on public.catalogue_consignment_requests to anon, authenticated;
