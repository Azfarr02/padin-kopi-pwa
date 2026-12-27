begin;

-- Only assign the approved normal-drink photos.
-- Existing variant-specific image paths are not changed.
update public.products
set image_path = '/products/' || drink_key || '-' || packaging || '.webp'
where variation = 'normal'
  and drink_key in ('kopi-ais', 'teh-ais', 'green-tea', 'coklat')
  and packaging in ('plastic', 'cup');

commit;
