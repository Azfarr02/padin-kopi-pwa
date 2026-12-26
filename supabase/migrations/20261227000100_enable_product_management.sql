begin;

grant update (is_available)
on public.products
to authenticated;

create policy "Admins can update product availability"
on public.products
for update
to authenticated
using (
    is_active = true
    and exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
)
with check (
    is_active = true
    and exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
        and role = 'admin'
    )
);

commit;