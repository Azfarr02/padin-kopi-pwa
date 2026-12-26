
begin;

create table public.categories (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    sort_order integer not null default 0
        check (sort_order >= 0),
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

create table public.products (
    id uuid primary key default gen_random_uuid(),

    category_id uuid not null
        references public.categories(id)
        on delete restrict,

    name text not null,

    slug text not null unique,

    description_en text,
    description_ms text,

    price_in_sen integer not null
        check (price_in_sen > 0),

    image_path text,

    is_available boolean not null default true,
    is_active boolean not null default true,

    sort_order integer not null default 0
        check (sort_order >= 0),

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index products_category_sort_idx
on public.products (category_id, sort_order, id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger products_set_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

alter table public.categories
enable row level security;

alter table public.products
enable row level security;

revoke all on table public.categories
from anon, authenticated;

revoke all on table public.products
from anon, authenticated;

grant select on table public.categories
to anon, authenticated;

grant select on table public.products
to anon, authenticated;

create policy "Read active categories"
on public.categories
for select
to anon, authenticated
using (is_active = true);

create policy "Read active products"
on public.products
for select
to anon, authenticated
using (
    is_active = true
    and exists (
        select 1
        from public.categories
        where categories.id = products.category_id
        and categories.is_active = true
    )
);

commit;
