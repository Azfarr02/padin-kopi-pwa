begin;

alter table public.products
  add column drink_key text,
  add column packaging text,
  add column variation text;

alter table public.products
  add constraint products_valid_drink_variant check (
    (drink_key is null and packaging is null and variation is null)
    or (
      drink_key is not null and packaging is not null and variation is not null
      and drink_key in ('kopi-ais', 'teh-ais', 'green-tea', 'coklat')
      and packaging in ('plastic', 'cup')
      and variation in ('normal', 'chocolate-drizzle', 'caramel-drizzle', 'cheese-bakar')
      and (variation <> 'cheese-bakar' or packaging = 'cup')
    )
  );

create unique index products_drink_variant_idx
  on public.products (drink_key, packaging, variation)
  where drink_key is not null;

-- Hide the old development catalogue without deleting order history.
update public.products
set is_active = false
where drink_key is null and is_active = true;

insert into public.categories (name, slug, sort_order, is_active)
values ('Drinks', 'padin-drinks', 0, true)
on conflict (slug) do update set is_active = true;

with drinks(drink_key, drink_name, sort_order) as (
  values
    ('kopi-ais', 'Kopi Ais', 1),
    ('teh-ais', 'Teh Ais', 2),
    ('green-tea', 'Green Tea', 3),
    ('coklat', 'Coklat', 4)
), variants(variation, packaging, variation_label, packaging_label, price_in_sen, sort_order) as (
  values
    ('normal', 'plastic', 'Normal', 'Ikat Tepi', 600, 1),
    ('normal', 'cup', 'Normal', 'Cup', 700, 2),
    ('chocolate-drizzle', 'plastic', 'Chocolate Drizzle', 'Ikat Tepi', 700, 3),
    ('chocolate-drizzle', 'cup', 'Chocolate Drizzle', 'Cup', 800, 4),
    ('caramel-drizzle', 'plastic', 'Caramel Drizzle', 'Ikat Tepi', 700, 5),
    ('caramel-drizzle', 'cup', 'Caramel Drizzle', 'Cup', 800, 6),
    ('cheese-bakar', 'cup', 'Cheese Bakar', 'Cup', 900, 7)
)
insert into public.products (
  category_id, name, slug, price_in_sen,
  is_available, is_active, sort_order, drink_key, packaging, variation
)
select
  c.id,
  d.drink_name || ' (' || v.packaging_label || ', ' || v.variation_label || ')',
  'padin-' || d.drink_key || '-' || v.variation || '-' || v.packaging,
  v.price_in_sen,
  true, true, d.sort_order * 100 + v.sort_order,
  d.drink_key, v.packaging, v.variation
from drinks d
cross join variants v
join public.categories c on c.slug = 'padin-drinks';

commit;
