begin;

create table public.store_settings (
    id smallint primary key default 1
        check (id = 1),

    accepting_orders boolean not null default true
);

insert into public.store_settings (id, accepting_orders)
values (1, true);

alter table public.store_settings
    enable row level security;

revoke all on table public.store_settings
from anon, authenticated;

grant select on table public.store_settings
to anon, authenticated;

grant update (accepting_orders)
on table public.store_settings
to authenticated;

create policy "Public can read store settings"
on public.store_settings
for select
to anon, authenticated
using (true);

create policy "Admins can update store settings"
on public.store_settings
for update
to authenticated
using (
    exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
)
with check (
    exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
);

commit;