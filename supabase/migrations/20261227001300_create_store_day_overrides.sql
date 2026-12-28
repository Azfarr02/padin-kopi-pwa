begin;

create table public.store_day_overrides (
    operating_date date primary key,

    is_closed boolean not null default false,

    opening_minute integer,

    closing_minute integer,

    constraint valid_operating_hours check (
        (
            is_closed = true
            and opening_minute is null
            and closing_minute is null
        )
        or
        (
            is_closed = false
            and opening_minute is not null
            and closing_minute is not null
            and opening_minute between 0 and 1438
            and closing_minute between 1 and 1439
            and opening_minute < closing_minute
        )
    )
);

alter table public.store_day_overrides
enable row level security;

revoke all on public.store_day_overrides
from anon, authenticated;

grant select on public.store_day_overrides
to anon, authenticated;

grant insert, update, delete
on public.store_day_overrides
to authenticated;

grant select on public.store_day_overrides
to service_role;

create policy "Read today's operating hours"
on public.store_day_overrides
for select
to anon, authenticated
using (
    operating_date =
    (now() at time zone 'Asia/Kuala_Lumpur')::date
);

create policy "Admins manage today's operating hours"
on public.store_day_overrides
for all
to authenticated
using (
    operating_date =
    (now() at time zone 'Asia/Kuala_Lumpur')::date

    and exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
)
with check (
    operating_date =
    (now() at time zone 'Asia/Kuala_Lumpur')::date

    and exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
);

commit;