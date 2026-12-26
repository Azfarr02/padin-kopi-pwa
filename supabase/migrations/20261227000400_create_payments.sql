begin;

create table public.payment_receipts (
    id uuid primary key default gen_random_uuid(),
    order_id uuid not null
        references public.orders(id)
        on delete cascade,
    object_path text not null unique,
    content_hash text not null unique
        check (content_hash ~ '^[0-9a-f]{64}$'),
    mime_type text not null
        check (mime_type in ('image/jpeg', 'image/png')),
    size_bytes integer not null
        check (size_bytes between 1 and 3145728),
    status text not null default 'submitted'
        check (status in ('submitted', 'verified', 'rejected')),
    reviewed_by uuid
        references auth.users(id)
        on delete set null,
    reviewed_at timestamptz,
    rejection_reason text
        check (char_length(rejection_reason) <= 300),
    created_at timestamptz not null default now()
);

create index payment_receipts_order_idx
on public.payment_receipts (order_id, created_at desc);

create index payment_receipts_status_idx
on public.payment_receipts (status, created_at desc);

create unique index payment_receipts_pending_idx
on public.payment_receipts (order_id)
where status = 'submitted';

create unique index payment_receipts_verified_idx
on public.payment_receipts (order_id)
where status = 'verified';

alter table public.payment_receipts enable row level security;

revoke all on table public.payment_receipts from anon, authenticated;
grant select on table public.payment_receipts to authenticated;

create policy "Admins can read payment receipts"
on public.payment_receipts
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

commit;
