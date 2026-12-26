begin;

create table public.orders (
    id uuid primary key default gen_random_uuid(),

    customer_id uuid
        references auth.users(id)
        on delete set null,

    customer_name text not null
        check (char_length(trim(customer_name)) between 2 and 100),

    customer_phone text not null
        check (customer_phone ~ '^\+?[0-9]{8,15}$'),

    order_date date not null
        default ((now() at time zone 'Asia/Kuala_Lumpur')::date),

    queue_number integer not null
        check (queue_number > 0),

    pickup_mode text not null
        check (pickup_mode in ('asap', 'scheduled')),

    pickup_at timestamptz,

    total_in_sen bigint not null
        check (total_in_sen > 0),

    status text not null default 'awaiting_payment'
        check (
            status in (
                'awaiting_payment',
                'payment_submitted',
                'payment_rejected',
                'confirmed',
                'preparing',
                'ready',
                'completed',
                'cancelled'
            )
        ),

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint orders_daily_queue_unique
        unique (order_date, queue_number),

    constraint orders_pickup_time_check
        check (
            (
                pickup_mode = 'asap'
                and pickup_at is null
            )
            or
            (
                pickup_mode = 'scheduled'
                and pickup_at is not null
                and (
                    pickup_at at time zone 'Asia/Kuala_Lumpur'
                )::date = order_date
            )
        )
);

create table public.order_items (
    id uuid primary key default gen_random_uuid(),

    order_id uuid not null
        references public.orders(id)
        on delete cascade,

    product_id uuid
        references public.products(id)
        on delete set null,

    product_name text not null,

    unit_price_in_sen integer not null
        check (unit_price_in_sen > 0),

    quantity integer not null
        check (quantity between 1 and 50),

    less_ice boolean not null default false,

    less_sweet boolean not null default false,

    line_total_in_sen bigint generated always as (
        unit_price_in_sen::bigint * quantity
    ) stored,

    created_at timestamptz not null default now()
);

create table public.order_counters (
    order_date date primary key,

    last_number integer not null default 0
        check (last_number >= 0)
);

create index orders_customer_idx
on public.orders (customer_id, created_at desc)
where customer_id is not null;

create index orders_date_status_idx
on public.orders (order_date, status, created_at desc);

create index order_items_order_idx
on public.order_items (order_id);

create index order_items_product_idx
on public.order_items (product_id);

create trigger orders_set_updated_at
before update on public.orders
for each row
execute function public.set_updated_at();

alter table public.orders
enable row level security;

alter table public.order_items
enable row level security;

alter table public.order_counters
enable row level security;

revoke all on table public.orders
from anon, authenticated;

revoke all on table public.order_items
from anon, authenticated;

revoke all on table public.order_counters
from anon, authenticated;

grant select on table public.orders
to authenticated;

grant select on table public.order_items
to authenticated;

create policy "Customers can read own orders"
on public.orders
for select
to authenticated
using (
    customer_id = (select auth.uid())
);

create policy "Admins can read all orders"
on public.orders
for select
to authenticated
using (
    exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
);

create policy "Read authorized order items"
on public.order_items
for select
to authenticated
using (
    exists (
        select 1
        from public.orders
        where orders.id = order_items.order_id
    )
);

commit;