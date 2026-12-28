begin;

alter table public.profiles
add column phone text
    check (phone is null or phone ~ '^\+?[0-9]{8,15}$');

-- Only these profile fields are customer-editable. Role and ID remain protected.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

create policy "Customers update own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()) and role = 'customer')
with check (id = (select auth.uid()) and role = 'customer');

-- The original auth.users trigger already invokes this function.
-- Never copy a role from user-controlled registration metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_phone text;
begin
    v_phone := new.raw_user_meta_data->>'contact_phone';

    insert into public.profiles (id, display_name, phone, role)
    values (
        new.id,
        nullif(left(trim(new.raw_user_meta_data->>'full_name'), 100), ''),
        case when v_phone ~ '^\+?[0-9]{8,15}$' then v_phone else null end,
        'customer'
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

revoke execute on function public.handle_new_user()
from public, anon, authenticated;

commit;
