begin;

create table public.admin_push_subscriptions (
    endpoint text primary key
        check (char_length(endpoint) between 1 and 1800),
    admin_id uuid not null
        references public.profiles(id) on delete cascade,
    p256dh text not null
        check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
    auth_key text not null
        check (auth_key ~ '^[A-Za-z0-9_-]{22}$'),
    created_at timestamptz not null default now(),
    last_test_at timestamptz not null default 'epoch'::timestamptz
);

create index admin_push_subscriptions_admin_idx
on public.admin_push_subscriptions (admin_id);

alter table public.admin_push_subscriptions enable row level security;

-- Subscription endpoints and encryption credentials are private.
revoke all on table public.admin_push_subscriptions
from public, anon, authenticated;

grant select, insert, update, delete
on table public.admin_push_subscriptions to service_role;

commit;
