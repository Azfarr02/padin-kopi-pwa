begin;

-- Prevent duplicate order submissions.

alter table public.orders
add column request_hash text unique
    check (request_hash ~ '^[0-9a-f]{64}$'),
add column request_fingerprint text
    check (request_fingerprint ~ '^[0-9a-f]{64}$');

create function public.create_order(
    p_customer_id uuid,
    p_customer_name text,
    p_customer_phone text,
    p_order_date date,
    p_pickup_mode text,
    p_pickup_time text,
    p_items jsonb,
    p_request_hash text,
    p_request_fingerprint text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamp;
    v_today date;
    v_accepting_orders boolean;
    v_pickup_time time;
    v_pickup_at timestamptz;
    v_queue_number integer;
    v_order_id uuid;
    v_total bigint := 0;
    v_quantity integer := 0;
    v_count integer := 0;
    v_lines jsonb := '[]'::jsonb;
    v_item record;
    v_existing record;
begin

    -- Validate request identifiers.

    if p_request_hash is null
       or p_request_hash !~ '^[0-9a-f]{64}$'
       or p_request_fingerprint is null
       or p_request_fingerprint !~ '^[0-9a-f]{64}$'
    then
        raise exception 'INVALID_REQUEST';
    end if;

    -- Serialize requests using the same idempotency key.

    perform pg_advisory_xact_lock(
        hashtextextended(p_request_hash, 0)
    );

    -- Return an existing order if this is a valid retry.

    select *
    into v_existing
    from public.orders
    where request_hash = p_request_hash;

    if found then
        if v_existing.customer_id is distinct from p_customer_id
           or v_existing.request_fingerprint
              is distinct from p_request_fingerprint
        then
            raise exception 'REQUEST_CONFLICT';
        end if;

        return jsonb_build_object(
            'orderId', v_existing.id,
            'queueNumber', v_existing.queue_number,
            'totalInSen', v_existing.total_in_sen,
            'status', v_existing.status,
            'orderDate', v_existing.order_date
        );
    end if;

    -- Validate customer details.

    if p_customer_name is null
       or char_length(trim(p_customer_name))
          not between 2 and 100
    then
        raise exception 'INVALID_CUSTOMER_NAME';
    end if;

    if p_customer_phone is null
       or p_customer_phone !~ '^\+?[0-9]{8,15}$'
    then
        raise exception 'INVALID_PHONE_NUMBER';
    end if;

    -- Lock store settings during order creation.

    select accepting_orders
    into v_accepting_orders
    from public.store_settings
    where id = 1
    for share;

    if v_accepting_orders is distinct from true then
        raise exception 'STORE_PAUSED';
    end if;

    -- Verify Malaysian operating hours.

    v_now := clock_timestamp()
        at time zone 'Asia/Kuala_Lumpur';

    v_today := v_now::date;

    if extract(isodow from v_now) = 5
       or v_now::time < time '11:30'
       or v_now::time >= time '17:30'
    then
        raise exception 'STORE_CLOSED';
    end if;

    if p_order_date is distinct from v_today then
        raise exception 'INVALID_ORDER_DATE';
    end if;

    -- Validate pickup mode.

    if p_pickup_mode = 'scheduled' then

        if p_pickup_time is null
           or p_pickup_time
              !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        then
            raise exception 'INVALID_PICKUP_TIME';
        end if;

        v_pickup_time := p_pickup_time::time;

        if v_pickup_time < time '11:30'
           or v_pickup_time > time '17:30'
           or v_pickup_time <= v_now::time
           or extract(minute from v_pickup_time)::integer % 15 <> 0
        then
            raise exception 'INVALID_PICKUP_TIME';
        end if;

        v_pickup_at :=
            (v_today + v_pickup_time)
            at time zone 'Asia/Kuala_Lumpur';

    elsif p_pickup_mode = 'asap' then

        if p_pickup_time is not null then
            raise exception 'INVALID_PICKUP_TIME';
        end if;

        v_pickup_at := null;

    else
        raise exception 'INVALID_PICKUP_MODE';
    end if;

    -- Validate cart structure.

    if p_items is null
       or jsonb_typeof(p_items) <> 'array'
    then
        raise exception 'INVALID_CART';
    end if;

    if jsonb_array_length(p_items) not between 1 and 20 then
        raise exception 'INVALID_CART_SIZE';
    end if;

    if exists (
        select 1
        from jsonb_array_elements(p_items) as x(item)
        where jsonb_typeof(x.item) is distinct from 'object'
           or jsonb_typeof(x.item->'slug')
              is distinct from 'string'
           or char_length(x.item->>'slug')
              not between 1 and 120
           or jsonb_typeof(x.item->'quantity')
              is distinct from 'number'
           or (x.item->>'quantity')
              !~ '^[1-9][0-9]?$'
           or jsonb_typeof(x.item->'less_ice')
              is distinct from 'boolean'
           or jsonb_typeof(x.item->'less_sweet')
              is distinct from 'boolean'
           or jsonb_typeof(x.item->'expected_price_in_sen')
              is distinct from 'number'
           or (x.item->>'expected_price_in_sen')
              !~ '^[1-9][0-9]{0,9}$'
    ) then
        raise exception 'INVALID_CART_ITEM';
    end if;

    -- Retrieve products and prices from the database.
    -- Lock selected products until the transaction finishes.

    for v_item in

        select
            p.id,
            p.name,
            p.price_in_sen,
            i.quantity,
            i.less_ice,
            i.less_sweet,
            i.expected_price_in_sen

        from jsonb_to_recordset(p_items) as i(
            slug text,
            quantity integer,
            less_ice boolean,
            less_sweet boolean,
            expected_price_in_sen bigint
        )

        join public.products p
            on p.slug = i.slug

        join public.categories c
            on c.id = p.category_id

        where p.is_active = true
          and p.is_available = true
          and c.is_active = true

        order by p.id
        for share of p, c

    loop

        if v_item.quantity not between 1 and 50 then
            raise exception 'INVALID_QUANTITY';
        end if;

        if v_item.expected_price_in_sen
           <> v_item.price_in_sen
        then
            raise exception 'PRICE_CHANGED';
        end if;

        v_count := v_count + 1;

        v_quantity := v_quantity + v_item.quantity;

        v_total := v_total +
            (
                v_item.price_in_sen::bigint
                * v_item.quantity
            );

        v_lines := v_lines || jsonb_build_array(
            jsonb_build_object(
                'product_id', v_item.id,
                'product_name', v_item.name,
                'unit_price_in_sen', v_item.price_in_sen,
                'quantity', v_item.quantity,
                'less_ice', v_item.less_ice,
                'less_sweet', v_item.less_sweet
            )
        );

    end loop;

    if v_count <> jsonb_array_length(p_items) then
        raise exception 'PRODUCT_UNAVAILABLE';
    end if;

    if v_quantity > 100 then
        raise exception 'ORDER_QUANTITY_LIMIT';
    end if;

    if v_total <= 0 then
        raise exception 'INVALID_ORDER_TOTAL';
    end if;

    -- Generate the next daily queue number atomically.

    insert into public.order_counters (
        order_date,
        last_number
    )
    values (v_today, 1)

    on conflict (order_date)
    do update set
        last_number =
            public.order_counters.last_number + 1

    returning last_number
    into v_queue_number;

    -- Recheck time before saving the order.

    v_now := clock_timestamp()
        at time zone 'Asia/Kuala_Lumpur';

    if v_now::date <> v_today
       or v_now::time < time '11:30'
       or v_now::time >= time '17:30'
    then
        raise exception 'STORE_CLOSED';
    end if;

    if p_pickup_mode = 'scheduled'
       and v_pickup_time <= v_now::time
    then
        raise exception 'INVALID_PICKUP_TIME';
    end if;

    -- Save the order.

    insert into public.orders (
        customer_id,
        customer_name,
        customer_phone,
        order_date,
        queue_number,
        pickup_mode,
        pickup_at,
        total_in_sen,
        status,
        request_hash,
        request_fingerprint
    )
    values (
        p_customer_id,
        trim(p_customer_name),
        p_customer_phone,
        v_today,
        v_queue_number,
        p_pickup_mode,
        v_pickup_at,
        v_total,
        'awaiting_payment',
        p_request_hash,
        p_request_fingerprint
    )

    returning id into v_order_id;

    -- Save all order items in one INSERT operation.

    insert into public.order_items (
        order_id,
        product_id,
        product_name,
        unit_price_in_sen,
        quantity,
        less_ice,
        less_sweet
    )

    select
        v_order_id,
        i.product_id,
        i.product_name,
        i.unit_price_in_sen,
        i.quantity,
        i.less_ice,
        i.less_sweet

    from jsonb_to_recordset(v_lines) as i(
        product_id uuid,
        product_name text,
        unit_price_in_sen integer,
        quantity integer,
        less_ice boolean,
        less_sweet boolean
    );

    return jsonb_build_object(
        'orderId', v_order_id,
        'queueNumber', v_queue_number,
        'totalInSen', v_total,
        'status', 'awaiting_payment',
        'orderDate', v_today
    );

end;
$$;

-- Prevent direct execution by customers.

revoke execute on function public.create_order(
    uuid, text, text, date, text, text, jsonb, text, text
)
from public, anon, authenticated;

grant execute on function public.create_order(
    uuid, text, text, date, text, text, jsonb, text, text
)
to service_role;

commit;