begin;

-- Only verified administrator sessions can listen to the private admin topic.
create policy "Padin admins receive order broadcasts"
on realtime.messages
for select
to authenticated
using (
    extension = 'broadcast'
    and realtime.topic() = 'padin:admin:orders'
    and exists (
        select 1 from public.profiles
        where id = (select auth.uid())
          and role = 'admin'
    )
);

-- Each signed-in customer can listen only to their own private topic.
create policy "Padin customers receive own broadcasts"
on realtime.messages
for select
to authenticated
using (
    extension = 'broadcast'
    and realtime.topic() = ('padin:customer:' || (select auth.uid())::text)
);

-- No client INSERT policy is granted on these private channels.
-- Only minimal change signals are broadcast, never personal/order details.
create function public.broadcast_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' then
        if new.status is not distinct from old.status then
            return new;
        end if;
    end if;

    begin
        perform realtime.send(
            jsonb_build_object(
                'newPayment', new.status = 'payment_submitted',
                'isTest', new.is_test
            ),
            'order_changed',
            'padin:admin:orders',
            true
        );

        if new.customer_id is not null then
            perform realtime.send(
                '{}'::jsonb,
                'order_changed',
                'padin:customer:' || new.customer_id::text,
                true
            );
        end if;
    exception when others then
        -- A notification problem must not prevent the original order update.
        raise warning 'Padin order broadcast failed';
    end;

    return new;
end;
$$;

revoke execute on function public.broadcast_order_status()
from public, anon, authenticated;

create trigger orders_broadcast_status
after insert or update of status
on public.orders
for each row
execute function public.broadcast_order_status();

commit;
