begin;

create table public.profiles (
    id uuid primary key references auth.users(id)
        on delete cascade,

    display_name text
        check (char_length(display_name) <= 100),

    role text not null default 'customer'
        check (role in ('customer', 'admin')),

    created_at timestamptz not null default now()
);

alter table public.profiles
    enable row level security;

revoke all on table public.profiles
    from anon, authenticated;

grant select on table public.profiles
    to authenticated;

create policy "Read own profile"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (
        id,
        display_name
    )
    values (
        new.id,
        nullif(
            left(trim(new.raw_user_meta_data->>'full_name'), 100),
            ''
        )
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

revoke execute on function public.handle_new_user()
    from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select
    id,
    nullif(left(trim(raw_user_meta_data->>'full_name'), 100), '')
from auth.users
on conflict (id) do nothing;

commit;