
-- Sample data for development

insert into public.categories (
    name,
    slug,
    sort_order
)
values (
    'Coffee',
    'coffee',
    1
)
on conflict (slug) do nothing;

insert into public.products (
    category_id,
    name,
    slug,
    description_en,
    description_ms,
    price_in_sen,
    is_available,
    sort_order
)
select
    categories.id,
    sample.name,
    sample.slug,
    sample.description_en,
    sample.description_ms,
    sample.price_in_sen,
    sample.is_available,
    sample.sort_order
from public.categories
cross join (
    values
        (
            'Kopi Ais',
            'kopi-ais',
            'Classic iced coffee.',
            'Kopi ais klasik.',
            500,
            true,
            1
        ),
        (
            'Kopi Susu',
            'kopi-susu',
            'Coffee with creamy milk.',
            'Kopi dengan susu berkrim.',
            600,
            true,
            2
        ),
        (
            'Kopi O Ais',
            'kopi-o',
            'Traditional iced black coffee.',
            'Kopi hitam ais tradisional.',
            400,
            false,
            3
        )
) as sample (
    name,
    slug,
    description_en,
    description_ms,
    price_in_sen,
    is_available,
    sort_order
)
where categories.slug = 'coffee'
on conflict (slug) do nothing;
