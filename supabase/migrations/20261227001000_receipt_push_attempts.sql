begin;

-- One dispatch attempt per receipt, even if the customer retries the upload.
-- No push endpoints, encryption credentials or customer details in this log.
create table public.receipt_push_attempts (
    receipt_id uuid primary key
        references public.payment_receipts(id) on delete cascade,
    state text not null default 'sending'
        check (state in ('sending', 'finished', 'no_devices', 'unconfigured', 'failed')),
    attempted_at timestamptz not null default now(),
    finished_at timestamptz,
    accepted_count integer not null default 0 check (accepted_count >= 0),
    failed_count integer not null default 0 check (failed_count >= 0)
);

alter table public.receipt_push_attempts enable row level security;
revoke all on table public.receipt_push_attempts from public, anon, authenticated;
grant select, insert, update on table public.receipt_push_attempts to service_role;

commit;
