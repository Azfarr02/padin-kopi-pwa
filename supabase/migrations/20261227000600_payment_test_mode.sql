begin;

-- Development receipts must never be mistaken for real payments.
alter table public.orders
add column is_test boolean not null default false;

alter table public.payment_receipts
add column is_test boolean not null default false;

create or replace function public.get_payment_order(
    p_order_id uuid,
    p_request_hash text,
    p_customer_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_order record;
begin
    select id, queue_number, total_in_sen, status, order_date, is_test
    into v_order
    from public.orders
    where id = p_order_id
      and request_hash = p_request_hash
      and customer_id is not distinct from p_customer_id;

    if not found then
        raise exception 'ORDER_NOT_FOUND';
    end if;

    return jsonb_build_object(
        'orderId', v_order.id,
        'queueNumber', v_order.queue_number,
        'totalInSen', v_order.total_in_sen,
        'status', v_order.status,
        'orderDate', v_order.order_date,
        'isTest', v_order.is_test
    );
end;
$$;

-- Remove the previous signature so callers must explicitly supply the test flag.
drop function public.submit_payment_receipt(
    uuid, text, uuid, text, text, integer
);

create function public.submit_payment_receipt(
    p_order_id uuid,
    p_request_hash text,
    p_customer_id uuid,
    p_content_hash text,
    p_mime_type text,
    p_size_bytes integer,
    p_is_test boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_order record;
    v_existing record;
    v_receipt_id uuid;
    v_extension text;
    v_object_path text;
begin
    if p_content_hash is null
       or p_content_hash !~ '^[0-9a-f]{64}$'
       or p_size_bytes is null
       or p_size_bytes not between 1 and 3145728
       or p_is_test is null
    then
        raise exception 'INVALID_RECEIPT';
    end if;

    if p_mime_type = 'image/jpeg' then
        v_extension := 'jpg';
    elsif p_mime_type = 'image/png' then
        v_extension := 'png';
    else
        raise exception 'INVALID_FILE_TYPE';
    end if;

    select *
    into v_order
    from public.orders
    where id = p_order_id
      and request_hash = p_request_hash
      and customer_id is not distinct from p_customer_id
    for update;

    if not found then
        raise exception 'ORDER_NOT_FOUND';
    end if;

    if v_order.is_test and not p_is_test then
        raise exception 'TEST_ORDER';
    end if;

    select *
    into v_existing
    from public.payment_receipts
    where content_hash = p_content_hash;

    if found then
        if v_existing.order_id <> p_order_id then
            raise exception 'RECEIPT_ALREADY_USED';
        end if;

        if v_existing.is_test is distinct from p_is_test then
            raise exception 'TEST_MODE_CONFLICT';
        end if;

        return jsonb_build_object(
            'receiptId', v_existing.id,
            'receiptStatus', v_existing.status,
            'orderStatus', v_order.status,
            'isTest', v_existing.is_test
        );
    end if;

    if v_order.status not in ('awaiting_payment', 'payment_rejected') then
        raise exception 'PAYMENT_SUBMISSION_NOT_ALLOWED';
    end if;

    v_object_path :=
        p_order_id::text || '/' || p_content_hash || '.' || v_extension;

    if not exists (
        select 1
        from storage.objects
        where bucket_id = 'payment-receipts'
          and name = v_object_path
    ) then
        raise exception 'RECEIPT_FILE_NOT_FOUND';
    end if;

    insert into public.payment_receipts (
        order_id,
        object_path,
        content_hash,
        mime_type,
        size_bytes,
        status,
        is_test
    )
    values (
        p_order_id,
        v_object_path,
        p_content_hash,
        p_mime_type,
        p_size_bytes,
        'submitted',
        p_is_test
    )
    returning id into v_receipt_id;

    update public.orders
    set status = 'payment_submitted',
        is_test = p_is_test
    where id = p_order_id;

    return jsonb_build_object(
        'receiptId', v_receipt_id,
        'receiptStatus', 'submitted',
        'orderStatus', 'payment_submitted',
        'isTest', p_is_test
    );
end;
$$;

revoke execute on function public.get_payment_order(uuid, text, uuid)
from public, anon, authenticated;

grant execute on function public.get_payment_order(uuid, text, uuid)
to service_role;

revoke execute on function public.submit_payment_receipt(
    uuid, text, uuid, text, text, integer, boolean
)
from public, anon, authenticated;

grant execute on function public.submit_payment_receipt(
    uuid, text, uuid, text, text, integer, boolean
)
to service_role;

commit;
